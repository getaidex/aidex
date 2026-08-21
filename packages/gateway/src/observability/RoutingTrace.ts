import type { RoutingCandidate } from '../routing/types.js';

/**
 * One candidate's outcome. `outcome` unifies "individual attempt," "retry,"
 * and "fallback" into a single discriminant (matching how the approved
 * architecture already describes them as facets of one control loop, not
 * three separate concepts) — 'retry' means this candidate will be tried
 * again, 'fallback' means execution is moving to the next candidate,
 * 'exhausted' means no candidate remains. `errorType` is a class name only
 * (e.g. "ProviderRateLimitError") — never the raw vendor error/message
 * body, matching the same secret-safety discipline RoutingCandidate itself
 * already enforces (Milestone 4: providerType + modelId only, never a
 * connection id, never config).
 */
export interface AttemptRecord {
  readonly candidate: RoutingCandidate;
  readonly outcome: 'success' | 'retry' | 'fallback' | 'exhausted';
  readonly errorType?: string;
  readonly retryable?: boolean;
  readonly durationMs: number;
  readonly startedAt: string;
}

/**
 * Stable, versioned, public — per the approved architecture (§3.4): a
 * future Admin/AI Control Center is the intended consumer of routing
 * decisions, retry counts, fallback events, and outcomes, so this is
 * designed as public API from day one, not an internal debugging
 * structure. `schemaVersion` is fixed at 1; fields are additive-only
 * across the 1.x line. Never carries connection config, credentials,
 * prompts, or provider response payloads — only catalog identity
 * (RoutingCandidate) and structural outcome/timing data.
 *
 * Not yet produced by GatewayExecutor — that wiring is deliberately a
 * later milestone (this one only establishes the typed shape and the
 * provider-agnostic @aidex/observability emit helpers it corresponds to).
 */
export interface RoutingTrace {
  readonly schemaVersion: 1;
  readonly executionId: string;
  readonly candidatesConsidered: readonly RoutingCandidate[];
  readonly attempts: readonly AttemptRecord[];
  /** Absent if every candidate was exhausted without success. */
  readonly selected?: RoutingCandidate;
}
