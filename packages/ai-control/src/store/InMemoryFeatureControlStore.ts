import type { AIControlState } from '../types/AIFeatureControl.js';
import type { FeatureControlStore } from './FeatureControlStore.js';

const DEFAULT_STATE: AIControlState = { enabled: true, features: {} };

/**
 * The reference FeatureControlStore implementation — process-local, no
 * real persistence. Exists so store injection is testable end-to-end
 * without a real backend, and as the shape a concrete Firestore/Redis/
 * Postgres adapter (application code, not shipped here) should match.
 * Defaults to the same {enabled: true, features: {}} state
 * InMemoryAIFeatureControl itself defaults to, before anything is saved.
 */
export class InMemoryFeatureControlStore implements FeatureControlStore {
  #state: AIControlState = DEFAULT_STATE;

  async load(): Promise<AIControlState> {
    return this.#state;
  }

  async save(state: AIControlState): Promise<void> {
    this.#state = state;
  }
}
