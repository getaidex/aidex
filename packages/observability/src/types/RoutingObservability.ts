/**
 * A provider/model identity safe to record — structurally identical to
 * @aidex/gateway's RoutingCandidate (providerType + modelId only, never a
 * connection id, never config), but defined independently here rather than
 * imported: @aidex/observability stays provider/gateway-agnostic and must
 * not depend on @aidex/gateway (which may in turn depend on
 * @aidex/observability once a later milestone wires GatewayExecutor to
 * emit these events — importing the other way would risk a cycle).
 */
export interface RoutingCandidateInfo {
  readonly providerType: string;
  readonly modelId: string;
}

/**
 * Unifies "individual attempt," "retry," and "fallback" into one
 * discriminant, matching how @aidex/gateway's own AttemptRecord already
 * describes them as facets of one control loop: 'retry' means this same
 * candidate will be tried again, 'fallback' means execution is moving to
 * the next candidate, 'success'/'exhausted' are terminal.
 */
export type AttemptOutcome = 'success' | 'retry' | 'fallback' | 'exhausted';

/**
 * `executionId` is mandatory — unlike the generic ObservabilityEvent.metadata
 * bag every other track*() method accepts, an attempt with no correlation
 * id can't be tied back to the request it belongs to. `errorType` is a
 * class name only (e.g. "ProviderRateLimitError") — never the raw vendor
 * error/message body, and no field here ever carries a prompt, document
 * content, provider response payload, or connection config.
 */
export interface AttemptMetadata {
  readonly executionId: string;
  readonly candidate: RoutingCandidateInfo;
  readonly outcome: AttemptOutcome;
  readonly errorType?: string;
  readonly retryable?: boolean;
  readonly durationMs: number;
  readonly startedAt: string;
  /** Which attempt against this candidate (1 after the first try), when relevant. */
  readonly attempt?: number;
  /** Matches ObservabilityEvent.metadata's own index signature, so ObservabilityBus.emit() accepts this directly. */
  readonly [key: string]: unknown;
}

/** The initial ranked candidate set and (once execution finishes) which one was actually used. */
export interface RoutingDecisionMetadata {
  readonly executionId: string;
  readonly candidatesConsidered: readonly RoutingCandidateInfo[];
  /** Absent if every candidate was exhausted without success. */
  readonly selected?: RoutingCandidateInfo;
  readonly [key: string]: unknown;
}
