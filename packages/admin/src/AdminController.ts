import type {
  Connection,
  ConnectionManager,
  RegisterConnectionInput,
  UpdateConnectionInput,
} from '@aidex/connections';
import type { AIControlState, AIFeatureControl } from '@aidex/ai-control';
import {
  ObservabilityEventName,
  type AttemptOutcome,
  type GuardrailDenialStage,
  type ObservabilityBus,
  type ObservabilityEvent,
  type RoutingCandidateInfo,
} from '@aidex/observability';
import type { CapableProvider, RoutingMode } from '@aidex/providers';
import { readSecurityCenter, type SecurityCenterSnapshot, type SecurityCenterSource } from './security/SecurityCenter.js';
import { AdminConfigurationError } from './errors/AdminConfigurationError.js';
import type {
  AdminAttemptRecord,
  AdminGuardrailDenial,
  AdminHealthStatus,
  AdminRoutingRecord,
  AdminSnapshot,
  ExecutionRecord,
  CapabilitySummary,
  ObservabilitySummary,
  ProviderSummary,
} from './types/AdminSnapshot.js';

export interface AdminControllerConfig {
  connectionManager: ConnectionManager;
  aiControl: AIFeatureControl;
  observability?: ObservabilityBus;
  capabilities?: readonly CapabilitySummary[];
  securityCenter?: SecurityCenterSource;
}

type AdminSnapshotListener = (snapshot: AdminSnapshot) => void;

/**
 * Bounds how many distinct executionIds `AdminController` tracks a
 * first-seen timestamp for (see `executionTimestamps`) and how many
 * `ExecutionRecord`s `getSnapshot()` returns. Unbounded tracking would leak
 * memory in a long-running process; a fixed window keeps Admin's own
 * footprint bounded without needing a real persistence layer for something
 * that is, by design, a live-state read (see `ProviderSummary`/
 * `ExecutionRecord` docs — Admin still owns no state of its own, this is
 * bookkeeping about observation, the same category as `lastEventAt`).
 */
const MAX_TRACKED_EXECUTIONS = 500;
const MAX_SNAPSHOT_EXECUTIONS = 50;

function readEventNumber(metadata: Record<string, unknown> | undefined, key: string): number | undefined {
  const value = metadata?.[key];
  return typeof value === 'number' ? value : undefined;
}

function readEventString(metadata: Record<string, unknown> | undefined, key: string): string | undefined {
  const value = metadata?.[key];
  return typeof value === 'string' ? value : undefined;
}

function readEventBoolean(metadata: Record<string, unknown> | undefined, key: string): boolean | undefined {
  const value = metadata?.[key];
  return typeof value === 'boolean' ? value : undefined;
}

/**
 * `errorCode` is deliberately `error.code`/`error.name` only — never
 * `error.message`, which can legitimately contain interpolated request
 * detail. Matches the "never echo the raw error value" discipline already
 * used by `ObservabilitySummary`'s reducer below.
 */
function deriveErrorCode(metadata: Record<string, unknown> | undefined): string | undefined {
  const error = metadata?.error;
  if (!error || typeof error !== 'object') {
    return undefined;
  }
  const code = (error as { code?: unknown }).code;
  if (typeof code === 'string') {
    return code;
  }
  const name = (error as { name?: unknown }).name;
  return typeof name === 'string' ? name : undefined;
}

const ATTEMPT_OUTCOMES: readonly AttemptOutcome[] = ['success', 'retry', 'fallback', 'exhausted'];

function isAttemptOutcome(value: unknown): value is AttemptOutcome {
  return typeof value === 'string' && (ATTEMPT_OUTCOMES as readonly string[]).includes(value);
}

const GUARDRAIL_DENIAL_STAGES: readonly GuardrailDenialStage[] = ['input', 'output'];

function isGuardrailDenialStage(value: unknown): value is GuardrailDenialStage {
  return typeof value === 'string' && (GUARDRAIL_DENIAL_STAGES as readonly string[]).includes(value);
}

function isRoutingCandidateInfo(value: unknown): value is RoutingCandidateInfo {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as Partial<RoutingCandidateInfo>).providerType === 'string' &&
    typeof (value as Partial<RoutingCandidateInfo>).modelId === 'string'
  );
}

/** Silently drops anything that isn't a well-formed candidate rather than throwing — same defensiveness as readEventString/readEventNumber. */
function readRoutingCandidates(value: unknown): readonly RoutingCandidateInfo[] {
  return Array.isArray(value) ? value.filter(isRoutingCandidateInfo) : [];
}

function readRoutingCandidate(value: unknown): RoutingCandidateInfo | undefined {
  return isRoutingCandidateInfo(value) ? value : undefined;
}

function isCapableProvider(provider: unknown): provider is CapableProvider {
  return (
    typeof provider === 'object' &&
    provider !== null &&
    typeof (provider as Partial<CapableProvider>).getCapabilities === 'function'
  );
}

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

/**
 * Folds one ObservabilityEvent into the ExecutionRecord accumulating for
 * its executionId. Each event category updates only the fields it owns —
 * an execution's record is built up from whichever subset of
 * PROVIDER/DURATION/TOKENS/COST/ERROR events that executionId's provider
 * emitted (see e.g. OpenRouterProvider.recordSuccess/recordFailure).
 */
function applyEventToExecutionRecord(record: Mutable<ExecutionRecord>, event: ObservabilityEvent): void {
  const metadata = event.metadata;
  switch (event.event) {
    case ObservabilityEventName.PROVIDER:
      record.provider = readEventString(metadata, 'provider') ?? record.provider;
      record.requestedModel = readEventString(metadata, 'requestedModel') ?? record.requestedModel;
      record.actualModel = readEventString(metadata, 'actualModel') ?? record.actualModel;
      record.actualProvider = readEventString(metadata, 'actualProvider') ?? record.actualProvider;
      record.routingMode = (readEventString(metadata, 'routingMode') as RoutingMode | undefined) ?? record.routingMode;
      record.success = readEventBoolean(metadata, 'success') ?? record.success;
      break;
    case ObservabilityEventName.DURATION:
      record.durationMs = readEventNumber(metadata, 'durationMs') ?? record.durationMs;
      break;
    case ObservabilityEventName.TOKENS:
      record.tokens = {
        inputTokens: readEventNumber(metadata, 'inputTokens'),
        outputTokens: readEventNumber(metadata, 'outputTokens'),
        totalTokens: readEventNumber(metadata, 'totalTokens'),
      };
      break;
    case ObservabilityEventName.COST:
      record.totalCostUsd = readEventNumber(metadata, 'totalCost') ?? record.totalCostUsd;
      break;
    case ObservabilityEventName.ERROR:
      record.success = false;
      record.errorCode = deriveErrorCode(metadata) ?? record.errorCode;
      break;
    case ObservabilityEventName.ROUTING: {
      // Candidates/selected are only ever set by this branch, so a
      // malformed/missing candidatesConsidered array degrades to "no
      // candidates known" rather than discarding attempts already
      // accumulated by an ATTEMPT event that arrived first.
      const candidatesConsidered = readRoutingCandidates(metadata?.candidatesConsidered);
      const selected = readRoutingCandidate(metadata?.selected);
      record.routing = {
        candidatesConsidered,
        selected,
        attempts: record.routing?.attempts ?? [],
      };
      break;
    }
    case ObservabilityEventName.ATTEMPT: {
      const candidate = readRoutingCandidate(metadata?.candidate);
      const outcome = metadata?.outcome;
      const durationMs = readEventNumber(metadata, 'durationMs');
      const startedAt = readEventString(metadata, 'startedAt');
      if (!candidate || !isAttemptOutcome(outcome) || durationMs === undefined || startedAt === undefined) {
        break;
      }
      const attempt: AdminAttemptRecord = {
        candidate,
        outcome,
        errorType: readEventString(metadata, 'errorType'),
        retryable: readEventBoolean(metadata, 'retryable'),
        durationMs,
        startedAt,
        attempt: readEventNumber(metadata, 'attempt'),
      };
      const routing: AdminRoutingRecord = record.routing ?? { candidatesConsidered: [], attempts: [] };
      record.routing = { ...routing, attempts: [...routing.attempts, attempt] };
      break;
    }
    case ObservabilityEventName.GUARDRAIL: {
      const stage = metadata?.stage;
      if (!isGuardrailDenialStage(stage)) {
        break;
      }
      const denial: AdminGuardrailDenial = { stage, code: readEventString(metadata, 'code') };
      record.guardrailDenial = denial;
      break;
    }
    default:
      break;
  }
}

/**
 * The framework-agnostic composition layer over @aidex/connections,
 * @aidex/ai-control, and @aidex/observability. Owns no state itself — every
 * read goes straight to the underlying manager/control/bus instance the
 * application already constructed and handed to Aidex; every command is a
 * thin, validated pass-through to the same instance. See ADR-003.
 */
export class AdminController {
  private readonly connectionManager: ConnectionManager;
  private readonly aiControl: AIFeatureControl;
  private readonly observability?: ObservabilityBus;
  private readonly securityCenter?: SecurityCenterSource;
  private readonly capabilities: readonly CapabilitySummary[];
  private readonly listeners = new Set<AdminSnapshotListener>();
  private lastEventAt?: string;
  // Insertion-ordered so the oldest entry is always `.keys().next()` —
  // bounded per MAX_TRACKED_EXECUTIONS, see its doc comment.
  private readonly executionTimestamps = new Map<string, string>();

  constructor(config: AdminControllerConfig) {
    if (!config?.connectionManager) {
      throw new AdminConfigurationError('AdminController requires a connectionManager.');
    }
    if (!config?.aiControl) {
      throw new AdminConfigurationError('AdminController requires an aiControl.');
    }

    this.connectionManager = config.connectionManager;
    this.aiControl = config.aiControl;
    this.observability = config.observability;
    this.securityCenter = config.securityCenter;
    this.capabilities = config.capabilities ?? [];

    // Reuses ObservabilityBus's existing subscribe() — no second event bus.
    // This is the one piece of state AdminController tracks itself (see
    // ObservabilitySummary.lastEventAt's doc comment for why), plus it's
    // what lets Admin's own subscribers react to observability activity.
    this.observability?.subscribe((event) => {
      this.lastEventAt = new Date().toISOString();
      this.trackExecutionTimestamp(event, this.lastEventAt);
      this.notify();
    });
  }

  /** Reads the host-authorized security view without exposing it through general Admin snapshots. */
  getSecurityCenterSnapshot(): Promise<SecurityCenterSnapshot> {
    return readSecurityCenter(this.securityCenter);
  }

  getSnapshot(): AdminSnapshot {
    const connections = this.connectionManager.list();
    const aiControlState = this.aiControl.getState();

    return {
      connections,
      aiControl: aiControlState,
      observability: this.summarizeObservability(),
      health: this.deriveHealth(connections, aiControlState),
      providers: this.summarizeProviders(connections),
      executions: this.summarizeExecutions(),
      capabilities: this.capabilities,
    };
  }

  /** Returns an unsubscribe function. Fires after every command, and after every observability event when observability is supplied. */
  subscribe(listener: AdminSnapshotListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** `actor` is opaque — Admin has no auth model of its own (see class doc) — and, when observability is wired, is attached to the resulting audit event so an application's own auth layer can be correlated after the fact. */
  registerConnection(input: RegisterConnectionInput, actor?: string): Connection {
    const connection = this.connectionManager.register(input);
    this.commit('registerConnection', actor, { connectionId: connection.id });
    return connection;
  }

  updateConnection(id: string, input: UpdateConnectionInput, actor?: string): Connection {
    const connection = this.connectionManager.update(id, input);
    this.commit('updateConnection', actor, { connectionId: id });
    return connection;
  }

  enableConnection(id: string, actor?: string): Connection {
    const connection = this.connectionManager.enable(id);
    this.commit('enableConnection', actor, { connectionId: id });
    return connection;
  }

  disableConnection(id: string, actor?: string): Connection {
    const connection = this.connectionManager.disable(id);
    this.commit('disableConnection', actor, { connectionId: id });
    return connection;
  }

  removeConnection(id: string, actor?: string): boolean {
    const removed = this.connectionManager.remove(id);
    this.commit('removeConnection', actor, { connectionId: id });
    return removed;
  }

  setAIEnabled(enabled: boolean, actor?: string): void {
    this.aiControl.setEnabled(enabled);
    this.commit('setAIEnabled', actor, { enabled });
  }

  setFeatureEnabled(feature: string, enabled: boolean, actor?: string): void {
    this.aiControl.setFeatureEnabled(feature, enabled);
    this.commit('setFeatureEnabled', actor, { feature, enabled });
  }

  clearFeatureOverride(feature: string, actor?: string): void {
    this.aiControl.clearFeatureOverride(feature);
    this.commit('clearFeatureOverride', actor, { feature });
  }

  private notify(): void {
    if (this.listeners.size === 0) {
      return;
    }
    const snapshot = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }

  /**
   * Every mutating command's single completion path: emits an
   * audit-friendly `'admin'` event (action, actor, and action-specific
   * detail — never raw config/secrets, only ids/booleans/strings the
   * command itself was called with) when observability is wired, then
   * notifies Admin's own subscribers exactly once.
   *
   * Reuses ObservabilityBus.emit() rather than calling `notify()`
   * separately: emit() synchronously invokes the subscribe() handler
   * registered in the constructor, which already calls `notify()` — a
   * second explicit call here would double-notify. When no observability
   * bus is configured there is nothing to emit an audit event onto, so
   * `notify()` is called directly instead — this is the one case that
   * path exists for.
   */
  private commit(action: string, actor: string | undefined, detail: Record<string, unknown>): void {
    if (this.observability) {
      this.observability.emit({ event: 'admin', metadata: { action, actor, ...detail } });
    } else {
      this.notify();
    }
  }

  private trackExecutionTimestamp(event: ObservabilityEvent, observedAt: string): void {
    const executionId = readEventString(event.metadata, 'executionId');
    if (!executionId || this.executionTimestamps.has(executionId)) {
      return;
    }
    this.executionTimestamps.set(executionId, observedAt);
    if (this.executionTimestamps.size > MAX_TRACKED_EXECUTIONS) {
      const oldestKey = this.executionTimestamps.keys().next().value as string;
      this.executionTimestamps.delete(oldestKey);
    }
  }

  private summarizeProviders(connections: readonly Connection[]): ProviderSummary[] {
    return connections.map((connection) => {
      try {
        const provider = this.connectionManager.resolve(connection.id);
        return {
          connectionId: connection.id,
          providerType: connection.providerType,
          enabled: connection.enabled,
          capabilities: isCapableProvider(provider) ? provider.getCapabilities() : undefined,
        };
      } catch (error) {
        return {
          connectionId: connection.id,
          providerType: connection.providerType,
          enabled: connection.enabled,
          resolutionError: error instanceof Error ? error.name : 'UnknownError',
        };
      }
    });
  }

  private summarizeExecutions(): ExecutionRecord[] {
    if (!this.observability) {
      return [];
    }

    const byExecutionId = new Map<string, Mutable<ExecutionRecord>>();
    for (const event of this.observability.getTimeline()) {
      const executionId = readEventString(event.metadata, 'executionId');
      if (!executionId) {
        continue;
      }
      let record = byExecutionId.get(executionId);
      if (!record) {
        record = { executionId, timestamp: this.executionTimestamps.get(executionId) };
        byExecutionId.set(executionId, record);
      }
      applyEventToExecutionRecord(record, event);
    }

    return Array.from(byExecutionId.values())
      .sort((a, b) => (b.timestamp ?? '').localeCompare(a.timestamp ?? ''))
      .slice(0, MAX_SNAPSHOT_EXECUTIONS);
  }

  private summarizeObservability(): ObservabilitySummary {
    if (!this.observability) {
      return { errorCount: 0 };
    }

    let totalTokens: number | undefined;
    let totalCostUsd: number | undefined;
    let errorCount = 0;

    for (const event of this.observability.getTimeline()) {
      if (event.event === ObservabilityEventName.TOKENS) {
        const tokens = readEventNumber(event.metadata, 'totalTokens');
        if (tokens !== undefined) {
          totalTokens = (totalTokens ?? 0) + tokens;
        }
      } else if (event.event === ObservabilityEventName.COST) {
        const cost = readEventNumber(event.metadata, 'totalCost');
        if (cost !== undefined) {
          totalCostUsd = (totalCostUsd ?? 0) + cost;
        }
      } else if (event.event === ObservabilityEventName.ERROR) {
        errorCount += 1;
      }
    }

    return { totalTokens, totalCostUsd, errorCount, lastEventAt: this.lastEventAt };
  }

  private deriveHealth(connections: readonly Connection[], aiControlState: AIControlState): AdminHealthStatus {
    if (!aiControlState.enabled) {
      return 'ai-disabled';
    }
    if (connections.length > 0 && connections.every((connection) => !connection.enabled)) {
      return 'no-enabled-connections';
    }
    return 'ok';
  }
}
