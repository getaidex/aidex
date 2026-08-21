import type { Metadata } from '@aidex/core';

/**
 * The at-rest shape of one connection — the store's own record type, not
 * `Connection` (which structurally has no `config` field). `config` may
 * hold secrets; a concrete store implementation owns how it's protected at
 * rest — this interface makes no claim about that, only that
 * ConnectionManager's own read APIs (get()/list()) never expose it.
 */
export interface StoredConnectionRecord {
  readonly id: string;
  readonly providerType: string;
  readonly config: Record<string, unknown>;
  readonly enabled: boolean;
  readonly metadata?: Metadata;
}

/**
 * A pluggable persistence backend for ConnectionManager. Aidex ships only
 * this interface plus InMemoryConnectionStore — concrete Firestore/Redis/
 * Postgres-backed implementations are application code, per the project's
 * Firebase-agnostic boundary. Async throughout: a real backend is
 * inherently async, and ConnectionManager's own synchronous API
 * (unchanged, for backward compatibility) never blocks on these calls
 * implicitly — see ConnectionManager.load()/persist()/persistRemoval().
 */
export interface ConnectionStore {
  get(id: string): Promise<StoredConnectionRecord | undefined>;
  list(): Promise<readonly StoredConnectionRecord[]>;
  save(record: StoredConnectionRecord): Promise<void>;
  remove(id: string): Promise<boolean>;
}
