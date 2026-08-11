import type { AIControlState } from '@aidex/ai-control';
import type { Connection } from '@aidex/connections';
import type { ProviderCapabilities, RoutingMode } from '@aidex/providers';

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
 * One execution's requested-vs-actual routing and outcome, reduced from
 * every ObservabilityBus event sharing the same `metadata.executionId`
 * (populated by every @aidex/providers implementation on `trackProvider`/
 * `trackDuration`/`trackTokens`/`trackCost`/`trackError`). `timestamp` is
 * wall-clock time AdminController first observed this executionId — the
 * same accepted limitation as `ObservabilitySummary.lastEventAt` (events
 * carry no timestamp of their own), so executions already in the timeline
 * before this AdminController was constructed cannot be reconstructed.
 *
 * `errorCode` is deliberately not the raw error message — only
 * `error.code`/`error.name` (e.g. `ProviderAuthenticationError`), the same
 * "never echo the raw error value" discipline as `ObservabilitySummary`.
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
}
