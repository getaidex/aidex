import type { AIControlState, AIFeatureControl } from './types/AIFeatureControl.js';
import type { FeatureControlStore } from './store/FeatureControlStore.js';

export interface InMemoryAIFeatureControlConfig {
  /** Defaults to true — installing this package must never silently turn AI off for an existing application. */
  enabled?: boolean;
  /**
   * Optional persistence backend. Omitting it preserves exactly today's
   * in-memory-only behavior — every existing sync method is completely
   * unaffected by whether a store is configured. See load()/persist() for
   * the store-backed operations.
   */
  store?: FeatureControlStore;
}

/**
 * The default AIFeatureControl implementation: process-local mutable state,
 * no persistence, no network. Suitable as-is for a single-process
 * application, and as the reference shape a future persisted/admin-backed
 * implementation (same interface, different storage) would follow.
 */
export class InMemoryAIFeatureControl implements AIFeatureControl {
  #enabled: boolean;
  readonly #features = new Map<string, boolean>();
  private readonly store?: FeatureControlStore;

  constructor(config: InMemoryAIFeatureControlConfig = {}) {
    this.#enabled = config.enabled ?? true;
    this.store = config.store;
  }

  isEnabled(feature?: string): boolean {
    if (!this.#enabled) {
      return false;
    }
    if (feature !== undefined && this.#features.has(feature)) {
      return this.#features.get(feature) as boolean;
    }
    return true;
  }

  setEnabled(enabled: boolean): void {
    this.#enabled = enabled;
  }

  setFeatureEnabled(feature: string, enabled: boolean): void {
    this.#features.set(feature, enabled);
  }

  clearFeatureOverride(feature: string): void {
    this.#features.delete(feature);
  }

  getState(): AIControlState {
    return {
      enabled: this.#enabled,
      features: Object.fromEntries(this.#features),
    };
  }

  /**
   * Hydrates state from the configured store, overwriting current
   * in-memory state — including clearing any local feature override the
   * loaded state doesn't have. A no-op when no store was configured.
   */
  async load(): Promise<void> {
    if (!this.store) {
      return;
    }

    const state = await this.store.load();
    this.#enabled = state.enabled;
    this.#features.clear();
    for (const [feature, enabled] of Object.entries(state.features)) {
      this.#features.set(feature, enabled);
    }
  }

  /** Writes the current state to the configured store. A no-op when no store was configured. */
  async persist(): Promise<void> {
    if (!this.store) {
      return;
    }
    await this.store.save(this.getState());
  }
}
