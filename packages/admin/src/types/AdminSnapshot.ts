import type { AIControlState } from '@aidex/ai-control';
import type { Connection } from '@aidex/connections';
import type { ProviderCapabilities, RoutingMode } from '@aidex/providers';
import type { AttemptOutcome, GuardrailDenialStage, RoutingCandidateInfo } from '@aidex/observability';

/**
 * Aggregated, derived-only observability numbers — never the raw event
 * timeline itself (that stays behind ObservabilityBus.getTimeline(), one
 * hop away, for callers that genuinely need per-event detail). A pure
 * reduction over ObservabilityBus.getTimeline(); nothing here is tracked
 * separately from that timeline.
 *
 * `lastEventAt` is the one field that isn't a pure per-event reduction:
 * @aidex/observability's ObservabilityEvent carries no timestamp of its own
 * (Timeline never generates one — see its doc comment), so this instead
 * records the wall-clock time AdminController itself last observed an event
 * via ObservabilityBus.subscribe(). It answers "when did Admin last see
 * activity," not "when did the most recent event actually fire."
 */
export interface ObservabilitySummary {
  readonly totalTokens?: number;
  readonly totalCostUsd?: number;
  readonly errorCount: number;
  readonly lastEventAt?: string;
}

/**
 * A simple, derived-only current-state signal — not a monitoring platform.
 * `'ai-disabled'` wins over `'no-enabled-connections'` when both apply,
 * since a globally disabled AI control is the more fundamental blocker.
 */
export type AdminHealthStatus = 'ok' | 'ai-disabled' | 'no-enabled-connections';

/**
 * Capability discovery for one connection, derived by resolving its
 * Provider via `ConnectionManager.resolve()` and reading `getCapabilities()`
 * when the provider implements `CapableProvider` (@aidex/providers). Never
 * includes `config` — resolution reads the provider instance's public
 * capability surface only, never its stored secrets.
 *
 * `capabilities` is `undefined` when the provider doesn't implement
 * `CapableProvider`, not an error — most providers report capabilities;
 * a caller that needs to distinguish "unknown" from "no capabilities" can
 * check for the key's presence. `resolutionError` is set instead of thrown
 * when resolving the connection fails (disabled connection, unregistered
 * providerType, etc.) — a single connection's resolution failure must never
 * break the rest of the snapshot.
 */
export interface ProviderSummary {
  readonly connectionId: string;
  readonly providerType: string;
  readonly enabled: boolean;
  readonly capabilities?: ProviderCapabilities;
  readonly resolutionError?: string;
}

/**
 * One Gateway provider dispatch attempt, carried through unchanged from
 * @aidex/observability's own AttemptMetadata (candidate/outcome/timing/
 * safe error class name only — see that type's doc comment for the full
 * secret-safety guarantee, which this type does not relax in any way).
 * `attempt` is which try against `candidate` this was (1 after the first),
 * when the Gateway attached one.
 */
export interface AdminAttemptRecord {
  readonly candidate: RoutingCandidateInfo;
  readonly outcome: AttemptOutcome;
  readonly errorType?: string;
  readonly retryable?: boolean;
  readonly durationMs: number;
  readonly startedAt: string;
  readonly attempt?: number;
}

/**
 * One execution's Gateway routing decision plus the attempts that led to
 * it, reduced from that execution's `ObservabilityEventName.ROUTING`/
 * `.ATTEMPT` events (see @aidex/observability's RoutingDecisionMetadata/
 * AttemptMetadata — this type carries exactly those fields, nothing more).
 * `attempts` accumulates in arrival order, which is always Gateway's own
 * dispatch order (ObservabilityBus.emit() is synchronous) — never
 * re-sorted here. Present only on an execution that actually went through
 * `GatewayExecutor` with observability wired in; absent for any other
 * execution path (a direct Strategy/Engine call, or a Gateway execution
 * with no ObservabilityBus configured).
 */
export interface AdminRoutingRecord {
  readonly candidatesConsidered: readonly RoutingCandidateInfo[];
  /** Absent if every candidate was exhausted without success, or if the routing decision hasn't arrived yet. */
  readonly selected?: RoutingCandidateInfo;
  readonly attempts: readonly AdminAttemptRecord[];
}

/**
 * A guardrail denied this execution — carried through unchanged from
 * @aidex/observability's own GuardrailDenialMetadata (stage + a safe
 * classification `code` only; never the guardrail's free-form `reason`,
 * never the denied prompt/response — see that type's doc comment for the
 * full reasoning). An execution can have at most one: an input denial
 * happens before any provider dispatch and stops the call immediately; an
 * output denial only runs after a provider already succeeded — Gateway's
 * `executeWithGuardrails()` can never produce both for the same call.
 */
export interface AdminGuardrailDenial {
  readonly stage: GuardrailDenialStage;
  readonly code?: string;
}

/**
 * One execution's requested-vs-actual routing and outcome, reduced from
 * every ObservabilityBus event sharing the same `metadata.executionId`
 * (populated by every @aidex/providers implementation on `trackProvider`/
 * `trackDuration`/`trackTokens`/`trackCost`/`trackError`, and by
 * `GatewayExecutor` on `trackRoutingDecision`/`trackAttempt` when a
 * Gateway execution is observed). `timestamp` is wall-clock time
 * AdminController first observed this executionId — the same accepted
 * limitation as `ObservabilitySummary.lastEventAt` (events carry no
 * timestamp of their own), so executions already in the timeline before
 * this AdminController was constructed cannot be reconstructed.
 *
 * `errorCode` is deliberately not the raw error message — only
 * `error.code`/`error.name` (e.g. `ProviderAuthenticationError`), the same
 * "never echo the raw error value" discipline as `ObservabilitySummary`.
 * `routing` follows the identical discipline — see `AdminRoutingRecord`.
 */
export interface ExecutionRecord {
  readonly executionId: string;
  readonly timestamp?: string;
  readonly provider?: string;
  readonly requestedModel?: string;
  readonly actualModel?: string;
  readonly actualProvider?: string;
  readonly routingMode?: RoutingMode;
  readonly durationMs?: number;
  readonly tokens?: {
    readonly inputTokens?: number;
    readonly outputTokens?: number;
    readonly totalTokens?: number;
  };
  readonly totalCostUsd?: number;
  readonly success?: boolean;
  readonly errorCode?: string;
  /** Gateway routing/attempt detail for this execution, when present. See AdminRoutingRecord. */
  readonly routing?: AdminRoutingRecord;
  /** A guardrail denial for this execution, when one occurred. See AdminGuardrailDenial. */
  readonly guardrailDenial?: AdminGuardrailDenial;
}

/**
 * An immutable, point-in-time, structurally-safe-to-serialize read of
 * everything Admin composes. Every field is derived from an existing
 * package's own state at the moment `AdminController.getSnapshot()` is
 * called — nothing here is stored by Admin as a parallel copy.
 *
 * `connections` is exactly `ConnectionManager.list()`'s existing output —
 * `Connection` structurally has no `config` field, so no secret can reach
 * this snapshot through it. `aiControl` is exactly `AIFeatureControl.
 * getState()`'s output, which has no knowledge of providers/secrets at all.
 * `providers`/`executions` read only a resolved Provider's public
 * `getCapabilities()` and the ObservabilityBus's own event metadata —
 * neither path can reach a connection's stored `config`.
 */
export interface AdminSnapshot {
  readonly connections: readonly Connection[];
  readonly aiControl: AIControlState;
  readonly observability: ObservabilitySummary;
  readonly health: AdminHealthStatus;
  /** One entry per connection, in `connections` order. See `ProviderSummary`. */
  readonly providers: readonly ProviderSummary[];
  /** Most recent executions first, bounded to `AdminController`'s tracked window. See `ExecutionRecord`. */
  readonly executions: readonly ExecutionRecord[];
  readonly capabilities: readonly CapabilitySummary[];
}

export interface CapabilitySummary {
  readonly id: string;
  readonly version: string;
  readonly enabled: boolean;
  readonly available: boolean;
}
