import { DuplicateRegistrationError, type Metadata, type Provider } from '@aidex/core';
import type { Connection } from '../types/Connection.js';
import type { ProviderFactory } from '../types/ProviderFactory.js';
import type { RegisterConnectionInput } from '../types/RegisterConnectionInput.js';
import { ConnectionNotFoundError } from '../errors/ConnectionNotFoundError.js';
import { DisabledConnectionError } from '../errors/DisabledConnectionError.js';
import { InvalidConnectionConfigError } from '../errors/InvalidConnectionConfigError.js';
import { ProviderFactoryNotFoundError } from '../errors/ProviderFactoryNotFoundError.js';
import type { ConnectionStore } from '../store/ConnectionStore.js';
import { isHealthCheckableProvider, type ProviderHealth } from '@aidex/providers/contracts';

interface StoredConnection {
  connection: Connection;
  config: Record<string, unknown>;
}

export interface UpdateConnectionInput {
  config?: Record<string, unknown>;
  enabled?: boolean;
  metadata?: Metadata;
}

export interface ResolveOptions {
  executionId?: string;
}

export interface ConnectionHealthCheckOptions {
  executionId?: string;
  signal?: AbortSignal;
}

/**
 * The artifact specifies HealthCheckableProvider/ProviderHealth but never
 * a ConnectionManager-level return shape — this wrapper fills that gap.
 * `supported: false` is deliberately not a ProviderHealthState value: it
 * means "we never got to ask" (the provider has no checkHealth() at all),
 * which is a different question from `supported: true` wrapping a
 * ProviderHealth whose own state may still be 'unknown' (the provider DID
 * run a check but couldn't determine anything more specific).
 */
export type ConnectionHealthCheckResult =
  | { readonly supported: true; readonly health: ProviderHealth }
  | { readonly supported: false; readonly reason: string };

export interface ConnectionManagerConfig {
  /**
   * Optional persistence backend. Omitting it preserves exactly today's
   * in-memory-only behavior — every existing sync method is completely
   * unaffected by whether a store is configured. See load()/persist()/
   * persistRemoval() for the store-backed operations.
   */
  store?: ConnectionStore;
}

/**
 * Manages named AI-provider connection configurations. Deliberately outside
 * @aidex/core — see docs/roadmap/roadmap.md's "What deliberately stays out,
 * and why": a kernel-level provider registry is explicitly rejected, so
 * this lives at the application-composition layer instead, the same
 * relationship @aidex/engines has with the kernel.
 *
 * `config` (which may hold secrets) is stored internally only. get()/list()
 * return Connection, which has no config field at all — a structural
 * guarantee, not a redaction pass.
 */
export class ConnectionManager {
  // # (true private field, not TS "private") — connections' config values
  // may contain secrets, and TS "private" is compile-time-only: it would
  // still show up via console.log/util.inspect on the manager instance.
  readonly #connections = new Map<string, StoredConnection>();
  private readonly factories = new Map<string, ProviderFactory>();
  private readonly store?: ConnectionStore;

  constructor(config: ConnectionManagerConfig = {}) {
    this.store = config.store;
  }

  registerProviderFactory(providerType: string, factory: ProviderFactory): void {
    this.factories.set(providerType, factory);
  }

  register(input: RegisterConnectionInput): Connection {
    this.validateRegistration(input);

    if (this.#connections.has(input.id)) {
      throw new DuplicateRegistrationError('Connection', input.id);
    }

    const connection: Connection = {
      id: input.id,
      providerType: input.providerType,
      enabled: input.enabled ?? true,
      metadata: input.metadata,
    };
    this.#connections.set(input.id, { connection, config: input.config });
    return connection;
  }

  get(id: string): Connection | undefined {
    return this.#connections.get(id)?.connection;
  }

  list(): Connection[] {
    return Array.from(this.#connections.values(), (stored) => stored.connection);
  }

  has(id: string): boolean {
    return this.#connections.has(id);
  }

  update(id: string, updates: UpdateConnectionInput): Connection {
    const stored = this.#connections.get(id);
    if (!stored) {
      throw new ConnectionNotFoundError(id);
    }

    if (updates.config !== undefined) {
      this.validateConfigShape(id, updates.config);
    }

    const nextConnection: Connection = {
      ...stored.connection,
      enabled: updates.enabled ?? stored.connection.enabled,
      metadata: updates.metadata ?? stored.connection.metadata,
    };
    const nextConfig = updates.config ?? stored.config;

    this.#connections.set(id, { connection: nextConnection, config: nextConfig });
    return nextConnection;
  }

  remove(id: string): boolean {
    return this.#connections.delete(id);
  }

  enable(id: string): Connection {
    return this.update(id, { enabled: true });
  }

  disable(id: string): Connection {
    return this.update(id, { enabled: false });
  }

  resolve(id: string, options: ResolveOptions = {}): Provider {
    const stored = this.#connections.get(id);
    if (!stored) {
      throw new ConnectionNotFoundError(id, options.executionId);
    }
    if (!stored.connection.enabled) {
      throw new DisabledConnectionError(id, options.executionId);
    }

    const factory = this.factories.get(stored.connection.providerType);
    if (!factory) {
      throw new ProviderFactoryNotFoundError(stored.connection.providerType, options.executionId);
    }

    return factory(stored.config);
  }

  /**
   * Tests a registered connection's underlying provider, without requiring
   * it to be enabled — checking a disabled or newly-registered connection
   * before flipping it enabled is exactly what "connection testing" is
   * for, so this deliberately does not enforce the enabled check resolve()
   * does. Never mutates connection state, never persists anything, and
   * never exposes config/secrets (the store's own structural guarantee
   * carries over unchanged). A rejection from the provider's own
   * checkHealth() (cancellation, or any error it didn't classify itself)
   * propagates as-is — never caught, never swallowed, never turned into a
   * fabricated "unhealthy" result.
   */
  async checkHealth(id: string, options: ConnectionHealthCheckOptions = {}): Promise<ConnectionHealthCheckResult> {
    const stored = this.#connections.get(id);
    if (!stored) {
      throw new ConnectionNotFoundError(id, options.executionId);
    }

    const factory = this.factories.get(stored.connection.providerType);
    if (!factory) {
      throw new ProviderFactoryNotFoundError(stored.connection.providerType, options.executionId);
    }

    const provider = factory(stored.config);
    if (!isHealthCheckableProvider(provider)) {
      return {
        supported: false,
        reason: `provider "${provider.name}" does not implement HealthCheckableProvider`,
      };
    }

    const health = await provider.checkHealth({ signal: options.signal });
    return { supported: true, health };
  }

  /**
   * Hydrates in-memory state from the configured store, overwriting any
   * existing entry with the same id — the store is authoritative for a
   * load(). A no-op (resolves immediately) when no store was configured.
   */
  async load(): Promise<void> {
    if (!this.store) {
      return;
    }

    const records = await this.store.list();
    for (const record of records) {
      this.#connections.set(record.id, {
        connection: {
          id: record.id,
          providerType: record.providerType,
          enabled: record.enabled,
          metadata: record.metadata,
        },
        config: record.config,
      });
    }
  }

  /**
   * Writes the current in-memory state for `id` to the configured store.
   * Always validates `id` is registered first (throws
   * ConnectionNotFoundError otherwise, regardless of whether a store
   * exists) — a no-op after that check when no store was configured.
   */
  async persist(id: string): Promise<void> {
    const stored = this.#connections.get(id);
    if (!stored) {
      throw new ConnectionNotFoundError(id);
    }

    if (!this.store) {
      return;
    }

    await this.store.save({
      id: stored.connection.id,
      providerType: stored.connection.providerType,
      config: stored.config,
      enabled: stored.connection.enabled,
      metadata: stored.connection.metadata,
    });
  }

  /**
   * Removes `id` from the configured store only — does not touch in-memory
   * state; pair with the existing sync remove() for that. Resolves to
   * false (nothing to remove) when no store was configured.
   */
  async persistRemoval(id: string): Promise<boolean> {
    if (!this.store) {
      return false;
    }
    return this.store.remove(id);
  }

  private validateRegistration(input: RegisterConnectionInput): void {
    if (typeof input.id !== 'string' || input.id.length === 0) {
      throw new InvalidConnectionConfigError(String(input.id), 'id must be a non-empty string');
    }
    if (typeof input.providerType !== 'string' || input.providerType.length === 0) {
      throw new InvalidConnectionConfigError(input.id, 'providerType must be a non-empty string');
    }
    this.validateConfigShape(input.id, input.config);
  }

  private validateConfigShape(id: string, config: unknown): void {
    if (typeof config !== 'object' || config === null || Array.isArray(config)) {
      throw new InvalidConnectionConfigError(id, 'config must be a non-null object');
    }
  }
}
