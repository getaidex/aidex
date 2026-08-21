import type { AIControlState } from '../types/AIFeatureControl.js';

/**
 * A pluggable persistence backend for AI feature-control state. Aidex
 * ships only this interface plus InMemoryFeatureControlStore — a concrete
 * Firestore/Redis/Postgres-backed implementation is application code, per
 * the project's Firebase-agnostic boundary. Async throughout, since a real
 * backend is inherently async; InMemoryAIFeatureControl's own synchronous
 * API (unchanged, for backward compatibility) never blocks on these calls
 * implicitly — see InMemoryAIFeatureControl.load()/persist().
 */
export interface FeatureControlStore {
  load(): Promise<AIControlState>;
  save(state: AIControlState): Promise<void>;
}
