import type { AttemptMetadata, RoutingCandidateInfo, RoutingDecisionMetadata } from '@aidex/observability';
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
 * Produced by GatewayExecutor for every execute()/executeWithGuardrails()
 * call (Row 12 follow-up) and translated below into @aidex/observability's
 * own AttemptMetadata/RoutingDecisionMetadata at the emission boundary —
 * never emitted directly, so @aidex/observability never needs to import
 * this package's types.
 */
export interface RoutingTrace {
  readonly schemaVersion: 1;
  readonly executionId: string;
  readonly candidatesConsidered: readonly RoutingCandidate[];
  readonly attempts: readonly AttemptRecord[];
  /** Absent if every candidate was exhausted without success. */
  readonly selected?: RoutingCandidate;
}

/**
 * Narrows a RoutingCandidate down to exactly the two fields
 * RoutingCandidateInfo allows — structural whitelist rather than a cast, so
 * this stays correct even if RoutingCandidate ever grows a field @aidex/
 * observability must never see.
 */
function toRoutingCandidateInfo(candidate: RoutingCandidate): RoutingCandidateInfo {
  return { providerType: candidate.providerType, modelId: candidate.modelId };
}

/** Translates one gateway-native AttemptRecord into the metadata shape ObservabilityBus.trackAttempt() accepts. */
export function toAttemptMetadata(record: AttemptRecord, executionId: string, attempt?: number): AttemptMetadata {
  return {
    executionId,
    candidate: toRoutingCandidateInfo(record.candidate),
    outcome: record.outcome,
    errorType: record.errorType,
    retryable: record.retryable,
    durationMs: record.durationMs,
    startedAt: record.startedAt,
    attempt,
  };
}

/** Translates a completed RoutingTrace into the metadata shape ObservabilityBus.trackRoutingDecision() accepts. */
export function toRoutingDecisionMetadata(trace: RoutingTrace): RoutingDecisionMetadata {
  return {
    executionId: trace.executionId,
    candidatesConsidered: trace.candidatesConsidered.map(toRoutingCandidateInfo),
    selected: trace.selected ? toRoutingCandidateInfo(trace.selected) : undefined,
  };
}
