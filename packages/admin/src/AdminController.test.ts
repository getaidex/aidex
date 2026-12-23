import { describe, expect, it, vi } from 'vitest';
import { ConnectionManager } from '@aidex/connections';
import { InMemoryAIFeatureControl } from '@aidex/ai-control';
import { ObservabilityBus } from '@aidex/observability';
import type { AttemptMetadata, RoutingDecisionMetadata } from '@aidex/observability';
import { StubProvider } from '@aidex/providers';
import { AdminConfigurationError } from './errors/AdminConfigurationError.js';
import { AdminController } from './AdminController.js';

const CANDIDATE_A = { providerType: 'gemini', modelId: 'a' };
const CANDIDATE_B = { providerType: 'openai', modelId: 'b' };

function routingDecision(overrides: Partial<RoutingDecisionMetadata> = {}): RoutingDecisionMetadata {
  return {
    executionId: 'exec-1',
    candidatesConsidered: [CANDIDATE_A, CANDIDATE_B],
    selected: CANDIDATE_A,
    ...overrides,
  };
}

function attempt(overrides: Partial<AttemptMetadata> = {}): AttemptMetadata {
  return {
    executionId: 'exec-1',
    candidate: CANDIDATE_A,
    outcome: 'success',
    durationMs: 42,
    startedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeCapableConnectionManager(): ConnectionManager {
  const manager = new ConnectionManager();
  manager.registerProviderFactory('stub-capable', (config) => new StubProvider(config as { name?: string }));
  return manager;
}

function makeConnectionManager(): ConnectionManager {
  const manager = new ConnectionManager();
  manager.registerProviderFactory('stub', () => ({
    name: 'stub',
    async generate(prompt) {
      return { content: prompt.content };
    },
  }));
  return manager;
}

describe('AdminController — construction', () => {
  it('throws AdminConfigurationError when connectionManager is missing', () => {
    expect(
      () =>
        new AdminController({
          connectionManager: undefined as unknown as ConnectionManager,
          aiControl: new InMemoryAIFeatureControl(),
        })
    ).toThrow(AdminConfigurationError);
  });

  it('throws AdminConfigurationError when aiControl is missing', () => {
    expect(
      () =>
        new AdminController({
          connectionManager: makeConnectionManager(),
          aiControl: undefined as unknown as InMemoryAIFeatureControl,
        })
    ).toThrow(AdminConfigurationError);
  });

  it('constructs successfully with just connectionManager + aiControl (observability optional)', () => {
    const admin = new AdminController({
      connectionManager: makeConnectionManager(),
      aiControl: new InMemoryAIFeatureControl(),
    });
    expect(admin.getSnapshot()).toBeDefined();
  });
});

describe('AdminController — getSnapshot()', () => {
  it('exposes configured deterministic capability summaries', () => {
    const admin = new AdminController({
      connectionManager: makeConnectionManager(),
      aiControl: new InMemoryAIFeatureControl(),
      capabilities: [{ id: 'media.ffprobe', version: '1.3.0', enabled: true, available: true }],
    });
    expect(admin.getSnapshot().capabilities).toEqual([{ id: 'media.ffprobe', version: '1.3.0', enabled: true, available: true }]);
  });

  it('reflects live ConnectionManager state, exactly the safe Connection projection', () => {
    const connectionManager = makeConnectionManager();
    connectionManager.register({ id: 'conn-1', providerType: 'stub', config: { apiKey: 'secret-123' } });
    const admin = new AdminController({ connectionManager, aiControl: new InMemoryAIFeatureControl() });

    const snapshot = admin.getSnapshot();

    expect(snapshot.connections).toEqual([{ id: 'conn-1', providerType: 'stub', enabled: true, metadata: undefined }]);
  });

  it('reflects live AIFeatureControl state', () => {
    const aiControl = new InMemoryAIFeatureControl();
    aiControl.setFeatureEnabled('text-generation', false);
    const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl });

    expect(admin.getSnapshot().aiControl).toEqual({
      enabled: true,
      features: { 'text-generation': false },
    });
  });

  it('defaults observability summary when no ObservabilityBus is supplied', () => {
    const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl() });
    expect(admin.getSnapshot().observability).toEqual({ errorCount: 0 });
  });

  it('is a fresh object on every call — not a cached/shared reference', () => {
    const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl() });
    expect(admin.getSnapshot()).not.toBe(admin.getSnapshot());
    expect(admin.getSnapshot()).toEqual(admin.getSnapshot());
  });
});

describe('AdminController — health derivation', () => {
  it('is "ok" with no connections and AI enabled', () => {
    const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl() });
    expect(admin.getSnapshot().health).toBe('ok');
  });

  it('is "ai-disabled" when AI is globally disabled, regardless of connections', () => {
    const admin = new AdminController({
      connectionManager: makeConnectionManager(),
      aiControl: new InMemoryAIFeatureControl({ enabled: false }),
    });
    expect(admin.getSnapshot().health).toBe('ai-disabled');
  });

  it('is "no-enabled-connections" when every registered connection is disabled', () => {
    const connectionManager = makeConnectionManager();
    connectionManager.register({ id: 'c1', providerType: 'stub', config: {}, enabled: false });
    const admin = new AdminController({ connectionManager, aiControl: new InMemoryAIFeatureControl() });
    expect(admin.getSnapshot().health).toBe('no-enabled-connections');
  });

  it('is "ok" when at least one connection is enabled', () => {
    const connectionManager = makeConnectionManager();
    connectionManager.register({ id: 'c1', providerType: 'stub', config: {}, enabled: false });
    connectionManager.register({ id: 'c2', providerType: 'stub', config: {}, enabled: true });
    const admin = new AdminController({ connectionManager, aiControl: new InMemoryAIFeatureControl() });
    expect(admin.getSnapshot().health).toBe('ok');
  });

  it('prioritizes "ai-disabled" over "no-enabled-connections" when both apply', () => {
    const connectionManager = makeConnectionManager();
    connectionManager.register({ id: 'c1', providerType: 'stub', config: {}, enabled: false });
    const admin = new AdminController({
      connectionManager,
      aiControl: new InMemoryAIFeatureControl({ enabled: false }),
    });
    expect(admin.getSnapshot().health).toBe('ai-disabled');
  });
});

describe('AdminController — connection commands (thin delegation to ConnectionManager)', () => {
  it('registerConnection() delegates and the result appears in the next snapshot', () => {
    const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl() });

    const connection = admin.registerConnection({ id: 'c1', providerType: 'stub', config: { apiKey: 'x' } });

    expect(connection).toEqual({ id: 'c1', providerType: 'stub', enabled: true, metadata: undefined });
    expect(admin.getSnapshot().connections).toEqual([connection]);
  });

  it('updateConnection()/enableConnection()/disableConnection()/removeConnection() delegate correctly', () => {
    const connectionManager = makeConnectionManager();
    const admin = new AdminController({ connectionManager, aiControl: new InMemoryAIFeatureControl() });
    admin.registerConnection({ id: 'c1', providerType: 'stub', config: {} });

    const disabled = admin.disableConnection('c1');
    expect(disabled.enabled).toBe(false);

    const enabled = admin.enableConnection('c1');
    expect(enabled.enabled).toBe(true);

    const updated = admin.updateConnection('c1', { metadata: { tenant: 'acme' } });
    expect(updated.metadata).toEqual({ tenant: 'acme' });

    expect(admin.removeConnection('c1')).toBe(true);
    expect(admin.getSnapshot().connections).toEqual([]);
  });

  it('propagates ConnectionManager errors untouched — no wrapping', async () => {
    const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl() });

    // ConnectionNotFoundError from the underlying ConnectionManager, not a
    // new Admin-specific error class.
    let caught: unknown;
    try {
      admin.enableConnection('does-not-exist');
    } catch (error) {
      caught = error;
    }
    expect((caught as Error).name).toBe('ConnectionNotFoundError');
  });

  it('registering a disabled connection is reflected in health', () => {
    const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl() });
    admin.registerConnection({ id: 'c1', providerType: 'stub', config: {}, enabled: false });
    expect(admin.getSnapshot().health).toBe('no-enabled-connections');
  });
});

describe('AdminController — AI control commands (thin delegation to AIFeatureControl)', () => {
  it('setAIEnabled() delegates and is reflected in the next snapshot', () => {
    const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl() });

    admin.setAIEnabled(false);
    expect(admin.getSnapshot().aiControl.enabled).toBe(false);

    admin.setAIEnabled(true);
    expect(admin.getSnapshot().aiControl.enabled).toBe(true);
  });

  it('setFeatureEnabled() / clearFeatureOverride() delegate correctly', () => {
    const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl() });

    admin.setFeatureEnabled('text-generation', false);
    expect(admin.getSnapshot().aiControl.features).toEqual({ 'text-generation': false });

    admin.clearFeatureOverride('text-generation');
    expect(admin.getSnapshot().aiControl.features).toEqual({});
  });

  it('repeated identical updates are idempotent', () => {
    const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl() });
    admin.setAIEnabled(false);
    admin.setAIEnabled(false);
    admin.setAIEnabled(false);
    expect(admin.getSnapshot().aiControl.enabled).toBe(false);
  });
});

describe('AdminController — observability summary (pure reducer over getTimeline())', () => {
  it('is all-zero/undefined for an empty timeline', () => {
    const observability = new ObservabilityBus();
    const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

    expect(admin.getSnapshot().observability).toEqual({ errorCount: 0 });
  });

  it('sums tokens and cost, and counts errors, across mixed events', () => {
    const observability = new ObservabilityBus();
    observability.trackTokens({ totalTokens: 100 });
    observability.trackTokens({ totalTokens: 50 });
    observability.trackCost({ totalCost: 0.02 });
    observability.trackCost({ totalCost: 0.01 });
    observability.trackError({ error: new Error('boom') });
    observability.trackDuration({ durationMs: 5 }); // ignored by the reducer — not tokens/cost/error

    const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });
    const summary = admin.getSnapshot().observability;

    expect(summary.totalTokens).toBe(150);
    expect(summary.totalCostUsd).toBeCloseTo(0.03);
    expect(summary.errorCount).toBe(1);
  });

  it('ignores malformed/missing metadata rather than throwing', () => {
    const observability = new ObservabilityBus();
    observability.trackTokens({}); // no totalTokens field
    observability.emit({ event: 'cost' }); // no metadata at all

    const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });
    const summary = admin.getSnapshot().observability;

    expect(summary.totalTokens).toBeUndefined();
    expect(summary.totalCostUsd).toBeUndefined();
  });

  it('sets lastEventAt after an event arrives, and leaves it unset before any event', () => {
    const observability = new ObservabilityBus();
    const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

    expect(admin.getSnapshot().observability.lastEventAt).toBeUndefined();

    observability.trackTokens({ totalTokens: 1 });

    expect(admin.getSnapshot().observability.lastEventAt).toBeTypeOf('string');
  });

  it('never echoes the raw error value into the summary — only a count', () => {
    const observability = new ObservabilityBus();
    const sensitiveError = new Error('contains api-key sk-secret-abc');
    observability.trackError({ error: sensitiveError });

    const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });
    const summary = admin.getSnapshot().observability;

    expect(JSON.stringify(summary)).not.toContain('sk-secret-abc');
    expect(summary.errorCount).toBe(1);
  });

  it('reacts to observability events arriving after AdminController construction', () => {
    const observability = new ObservabilityBus();
    const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

    expect(admin.getSnapshot().observability.errorCount).toBe(0);
    observability.trackError({ error: new Error('later') });
    expect(admin.getSnapshot().observability.errorCount).toBe(1);
  });
});

describe('AdminController — subscriptions', () => {
  it('subscribe() returns an unsubscribe function', () => {
    const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl() });
    const unsubscribe = admin.subscribe(() => {});
    expect(typeof unsubscribe).toBe('function');
  });

  it('fires with a fresh snapshot after a connection command', () => {
    const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl() });
    const listener = vi.fn();
    admin.subscribe(listener);

    admin.registerConnection({ id: 'c1', providerType: 'stub', config: {} });

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0][0].connections).toEqual([{ id: 'c1', providerType: 'stub', enabled: true, metadata: undefined }]);
  });

  it('fires after an AI-control command', () => {
    const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl() });
    const listener = vi.fn();
    admin.subscribe(listener);

    admin.setAIEnabled(false);

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0][0].aiControl.enabled).toBe(false);
  });

  it('fires after an observability event when observability is supplied', () => {
    const observability = new ObservabilityBus();
    const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });
    const listener = vi.fn();
    admin.subscribe(listener);

    observability.trackTokens({ totalTokens: 10 });

    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('supports multiple independent subscribers', () => {
    const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl() });
    const first = vi.fn();
    const second = vi.fn();
    admin.subscribe(first);
    admin.subscribe(second);

    admin.setAIEnabled(false);

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('unsubscribe stops only that listener, leaving others intact (subscriber isolation)', () => {
    const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl() });
    const first = vi.fn();
    const second = vi.fn();
    const unsubscribeFirst = admin.subscribe(first);
    admin.subscribe(second);

    unsubscribeFirst();
    admin.setAIEnabled(false);

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('does not leak a shared mutable snapshot reference across calls', () => {
    const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl() });
    let seen: unknown;
    admin.subscribe((snapshot) => {
      seen = snapshot;
    });

    admin.setAIEnabled(false);
    const afterFirst = seen;
    admin.setAIEnabled(true);

    expect(seen).not.toBe(afterFirst);
  });

  it('correctness does not depend on subscriptions — commands work identically with zero subscribers', () => {
    const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl() });
    const connection = admin.registerConnection({ id: 'c1', providerType: 'stub', config: {} });
    expect(connection.id).toBe('c1');
    expect(admin.getSnapshot().connections).toHaveLength(1);
  });
});

describe('AdminController — provider capability discovery (providers)', () => {
  it('is empty when there are no connections', () => {
    const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl() });
    expect(admin.getSnapshot().providers).toEqual([]);
  });

  it('reports capabilities for a connection resolving to a CapableProvider', () => {
    const connectionManager = makeCapableConnectionManager();
    connectionManager.register({ id: 'c1', providerType: 'stub-capable', config: { apiKey: 'secret-123' } });
    const admin = new AdminController({ connectionManager, aiControl: new InMemoryAIFeatureControl() });

    const [summary] = admin.getSnapshot().providers;

    expect(summary.connectionId).toBe('c1');
    expect(summary.providerType).toBe('stub-capable');
    expect(summary.enabled).toBe(true);
    expect(summary.capabilities?.['text-generation']).toBe(true);
    expect(summary.resolutionError).toBeUndefined();
  });

  it('never leaks connection config/secrets through the provider summary', () => {
    const connectionManager = makeCapableConnectionManager();
    connectionManager.register({ id: 'c1', providerType: 'stub-capable', config: { apiKey: 'sk-super-secret' } });
    const admin = new AdminController({ connectionManager, aiControl: new InMemoryAIFeatureControl() });

    expect(JSON.stringify(admin.getSnapshot().providers)).not.toContain('sk-super-secret');
  });

  it('leaves capabilities undefined for a Provider that does not implement CapableProvider', () => {
    const connectionManager = makeConnectionManager();
    connectionManager.register({ id: 'c1', providerType: 'stub', config: {} });
    const admin = new AdminController({ connectionManager, aiControl: new InMemoryAIFeatureControl() });

    expect(admin.getSnapshot().providers[0].capabilities).toBeUndefined();
  });

  it('sets resolutionError instead of throwing when the connection is disabled', () => {
    const connectionManager = makeCapableConnectionManager();
    connectionManager.register({ id: 'c1', providerType: 'stub-capable', config: {}, enabled: false });
    const admin = new AdminController({ connectionManager, aiControl: new InMemoryAIFeatureControl() });

    const [summary] = admin.getSnapshot().providers;
    expect(summary.resolutionError).toBe('DisabledConnectionError');
    expect(summary.capabilities).toBeUndefined();
  });

  it('sets resolutionError instead of throwing when no ProviderFactory is registered for the providerType', () => {
    const connectionManager = new ConnectionManager();
    connectionManager.register({ id: 'c1', providerType: 'unregistered-type', config: {} });
    const admin = new AdminController({ connectionManager, aiControl: new InMemoryAIFeatureControl() });

    expect(admin.getSnapshot().providers[0].resolutionError).toBe('ProviderFactoryNotFoundError');
  });
});

describe('AdminController — executions (derived from ObservabilityBus, grouped by executionId)', () => {
  it('is empty when no observability is supplied', () => {
    const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl() });
    expect(admin.getSnapshot().executions).toEqual([]);
  });

  it('is empty when observability events carry no executionId', () => {
    const observability = new ObservabilityBus();
    observability.trackTokens({ totalTokens: 10 });
    const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

    expect(admin.getSnapshot().executions).toEqual([]);
  });

  it('merges PROVIDER/DURATION/TOKENS/COST events sharing an executionId into one record, with requested-vs-actual metadata', () => {
    const observability = new ObservabilityBus();
    // AdminController must be constructed (and subscribed) before events
    // arrive — timestamps are only captured for events observed live, the
    // same accepted limitation as ObservabilitySummary.lastEventAt.
    const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

    observability.trackProvider({
      provider: 'openrouter',
      requestedModel: 'openrouter/auto',
      actualModel: 'anthropic/claude-3-haiku',
      actualProvider: 'anthropic',
      routingMode: 'auto',
      success: true,
      executionId: 'exec-1',
    });
    observability.trackDuration({ durationMs: 42, executionId: 'exec-1' });
    observability.trackTokens({ inputTokens: 10, outputTokens: 5, totalTokens: 15, executionId: 'exec-1' });
    observability.trackCost({ totalCost: 0.002, executionId: 'exec-1' });

    const [record] = admin.getSnapshot().executions;

    expect(record).toMatchObject({
      executionId: 'exec-1',
      provider: 'openrouter',
      requestedModel: 'openrouter/auto',
      actualModel: 'anthropic/claude-3-haiku',
      actualProvider: 'anthropic',
      routingMode: 'auto',
      success: true,
      durationMs: 42,
      totalCostUsd: 0.002,
      tokens: { inputTokens: 10, outputTokens: 5, totalTokens: 15 },
    });
    expect(record.timestamp).toBeTypeOf('string');
  });

  it('marks an execution failed and captures only the error code, never the raw message, on an ERROR event', () => {
    const observability = new ObservabilityBus();
    class StubAuthError extends Error {
      code = 'PROVIDER_AUTH_FAILED';
      constructor() {
        super('leaked-secret-detail sk-should-not-appear');
        this.name = 'ProviderAuthenticationError';
      }
    }
    observability.trackProvider({ provider: 'gemini', success: false, executionId: 'exec-2' });
    observability.trackError({ provider: 'gemini', error: new StubAuthError(), executionId: 'exec-2' });

    const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });
    const [record] = admin.getSnapshot().executions;

    expect(record.success).toBe(false);
    expect(record.errorCode).toBe('PROVIDER_AUTH_FAILED');
    expect(JSON.stringify(record)).not.toContain('sk-should-not-appear');
  });

  it('keeps separate executionIds as separate records, most recently observed first', () => {
    vi.useFakeTimers();
    try {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

      observability.trackProvider({ provider: 'gemini', executionId: 'exec-first' });
      vi.advanceTimersByTime(1000); // guarantee a distinct first-seen timestamp from exec-first's
      observability.trackProvider({ provider: 'gemini', executionId: 'exec-second' });

      const executions = admin.getSnapshot().executions;

      expect(executions.map((execution) => execution.executionId)).toEqual(['exec-second', 'exec-first']);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('AdminController — Gateway routing/attempt integration (Row 14A)', () => {
  describe('routing', () => {
    it('a ROUTING event creates routing state on the correlated execution', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

      observability.trackRoutingDecision(routingDecision());

      const [record] = admin.getSnapshot().executions;
      expect(record.executionId).toBe('exec-1');
      expect(record.routing).toBeDefined();
    });

    it('candidatesConsidered are preserved exactly', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

      observability.trackRoutingDecision(routingDecision());

      expect(admin.getSnapshot().executions[0].routing?.candidatesConsidered).toEqual([CANDIDATE_A, CANDIDATE_B]);
    });

    it('the selected candidate is preserved', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

      observability.trackRoutingDecision(routingDecision({ selected: CANDIDATE_B }));

      expect(admin.getSnapshot().executions[0].routing?.selected).toEqual(CANDIDATE_B);
    });

    it('selected is undefined when every candidate was exhausted', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

      observability.trackRoutingDecision(routingDecision({ selected: undefined }));

      expect(admin.getSnapshot().executions[0].routing?.selected).toBeUndefined();
    });

    it('only one routing record exists per execution even if a second ROUTING event arrives', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

      observability.trackRoutingDecision(routingDecision({ selected: CANDIDATE_A }));
      observability.trackRoutingDecision(routingDecision({ selected: CANDIDATE_B }));

      expect(admin.getSnapshot().executions).toHaveLength(1);
      expect(admin.getSnapshot().executions[0].routing?.selected).toEqual(CANDIDATE_B);
    });

    it('is exposed through the Admin snapshot (executions[].routing)', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

      observability.trackRoutingDecision(routingDecision());

      const snapshot = admin.getSnapshot();
      expect(snapshot.executions[0].routing).toEqual({
        candidatesConsidered: [CANDIDATE_A, CANDIDATE_B],
        selected: CANDIDATE_A,
        attempts: [],
      });
    });

    it('ignores a ROUTING event with malformed candidatesConsidered rather than throwing', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

      observability.emit({ event: 'routing', metadata: { executionId: 'exec-1', candidatesConsidered: 'not-an-array' } });

      expect(admin.getSnapshot().executions[0].routing?.candidatesConsidered).toEqual([]);
    });
  });

  describe('attempts', () => {
    it('an ATTEMPT event creates an attempt on the correlated execution', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

      observability.trackAttempt(attempt());

      const [record] = admin.getSnapshot().executions;
      expect(record.routing?.attempts).toHaveLength(1);
      expect(record.routing?.attempts[0]).toMatchObject({ candidate: CANDIDATE_A, outcome: 'success', durationMs: 42 });
    });

    it('multiple attempts for one execution accumulate rather than overwrite', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

      observability.trackAttempt(attempt({ candidate: CANDIDATE_A, outcome: 'retry', attempt: 1 }));
      observability.trackAttempt(attempt({ candidate: CANDIDATE_A, outcome: 'fallback', attempt: 2 }));
      observability.trackAttempt(attempt({ candidate: CANDIDATE_B, outcome: 'success', attempt: 1 }));

      expect(admin.getSnapshot().executions[0].routing?.attempts).toHaveLength(3);
    });

    it('attempt ordering is deterministic — arrival order, matching Gateway dispatch order', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

      observability.trackAttempt(attempt({ outcome: 'retry' }));
      observability.trackAttempt(attempt({ outcome: 'fallback' }));
      observability.trackAttempt(attempt({ candidate: CANDIDATE_B, outcome: 'success' }));

      const outcomes = admin.getSnapshot().executions[0].routing?.attempts.map((a) => a.outcome);
      expect(outcomes).toEqual(['retry', 'fallback', 'success']);
    });

    it('retry/fallback/success/exhausted outcomes are all preserved verbatim', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

      (['retry', 'fallback', 'success', 'exhausted'] as const).forEach((outcome, i) => {
        observability.trackAttempt(attempt({ executionId: `exec-outcome-${i}`, outcome }));
      });

      const byExecution = new Map(
        admin.getSnapshot().executions.map((record) => [record.executionId, record.routing?.attempts[0].outcome])
      );
      expect(byExecution.get('exec-outcome-0')).toBe('retry');
      expect(byExecution.get('exec-outcome-1')).toBe('fallback');
      expect(byExecution.get('exec-outcome-2')).toBe('success');
      expect(byExecution.get('exec-outcome-3')).toBe('exhausted');
    });

    it('errorType is preserved only when the AttemptMetadata actually provided one', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

      observability.trackAttempt(attempt({ outcome: 'exhausted', errorType: 'ProviderRateLimitError', retryable: true }));

      const [record] = admin.getSnapshot().executions;
      expect(record.routing?.attempts[0].errorType).toBe('ProviderRateLimitError');
      expect(record.routing?.attempts[0].retryable).toBe(true);
    });

    it('errorType is undefined on a successful attempt that never provided one', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

      observability.trackAttempt(attempt());

      expect(admin.getSnapshot().executions[0].routing?.attempts[0].errorType).toBeUndefined();
    });

    it('never retains a raw error object — only errorType (a class name string) ever reaches an attempt', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });
      const SECRET = 'sk-attempt-secret-should-never-appear';

      // A malicious/misbehaving emitter could try to attach extra fields;
      // AdminAttemptRecord's construction only ever reads the specific
      // known keys (candidate/outcome/errorType/retryable/durationMs/
      // startedAt/attempt) — nothing else on the event metadata can reach it.
      observability.trackAttempt({ ...attempt(), rawError: { message: SECRET } } as AttemptMetadata);

      expect(JSON.stringify(admin.getSnapshot())).not.toContain(SECRET);
    });

    it('never retains prompt/response content — only candidate/outcome/timing fields reach an attempt', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });
      const PROMPT_TEXT = 'the-actual-prompt-content-must-never-leak';

      observability.trackAttempt({ ...attempt(), prompt: PROMPT_TEXT, response: PROMPT_TEXT } as AttemptMetadata);

      expect(JSON.stringify(admin.getSnapshot())).not.toContain(PROMPT_TEXT);
    });

    it('ignores an ATTEMPT event with a malformed candidate rather than throwing', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

      observability.emit({
        event: 'attempt',
        metadata: { executionId: 'exec-1', candidate: 'not-an-object', outcome: 'success', durationMs: 1, startedAt: 'x' },
      });

      // Rejected outright — no phantom routing record is fabricated for a
      // malformed event that carried no usable attempt data.
      expect(admin.getSnapshot().executions[0].routing).toBeUndefined();
    });

    it('ignores an ATTEMPT event with an invalid outcome rather than throwing', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

      observability.emit({
        event: 'attempt',
        metadata: { executionId: 'exec-1', candidate: CANDIDATE_A, outcome: 'not-a-real-outcome', durationMs: 1, startedAt: 'x' },
      });

      expect(admin.getSnapshot().executions[0].routing).toBeUndefined();
    });
  });

  describe('correlation and ordering', () => {
    it('an ATTEMPT arriving before any ROUTING event is retained, not dropped', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

      observability.trackAttempt(attempt({ outcome: 'retry' }));

      const [record] = admin.getSnapshot().executions;
      expect(record.routing?.attempts).toHaveLength(1);
      expect(record.routing?.candidatesConsidered).toEqual([]);
    });

    it('a ROUTING event arriving after attempts preserves the attempts already accumulated', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

      observability.trackAttempt(attempt({ outcome: 'retry' }));
      observability.trackAttempt(attempt({ outcome: 'success' }));
      observability.trackRoutingDecision(routingDecision());

      const [record] = admin.getSnapshot().executions;
      expect(record.routing?.attempts).toHaveLength(2);
      expect(record.routing?.candidatesConsidered).toEqual([CANDIDATE_A, CANDIDATE_B]);
      expect(record.routing?.selected).toEqual(CANDIDATE_A);
    });

    it('an attempt arriving before the generic PROVIDER/DURATION execution data is retained and later merges into the same record', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

      observability.trackAttempt(attempt({ outcome: 'success' }));
      observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' });
      observability.trackDuration({ durationMs: 99, executionId: 'exec-1' });

      const executions = admin.getSnapshot().executions;
      expect(executions).toHaveLength(1);
      expect(executions[0]).toMatchObject({ executionId: 'exec-1', provider: 'gemini', durationMs: 99 });
      expect(executions[0].routing?.attempts).toHaveLength(1);
    });

    it('a full routing -> retry -> fallback -> success sequence correlates onto exactly one execution record', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

      observability.trackRoutingDecision(routingDecision());
      observability.trackAttempt(attempt({ candidate: CANDIDATE_A, outcome: 'retry', attempt: 1 }));
      observability.trackAttempt(attempt({ candidate: CANDIDATE_A, outcome: 'fallback', attempt: 2 }));
      observability.trackAttempt(attempt({ candidate: CANDIDATE_B, outcome: 'success', attempt: 1 }));
      observability.trackRoutingDecision(routingDecision({ selected: CANDIDATE_B }));

      const executions = admin.getSnapshot().executions;
      expect(executions).toHaveLength(1);
      expect(executions[0].routing?.attempts.map((a) => a.outcome)).toEqual(['retry', 'fallback', 'success']);
      expect(executions[0].routing?.selected).toEqual(CANDIDATE_B);
    });

    it('does not create duplicate execution records across repeated getSnapshot() calls', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

      observability.trackRoutingDecision(routingDecision());
      observability.trackAttempt(attempt());

      admin.getSnapshot();
      admin.getSnapshot();
      const executions = admin.getSnapshot().executions;

      expect(executions).toHaveLength(1);
      expect(executions[0].routing?.attempts).toHaveLength(1);
    });

    it('does not duplicate attempts across repeated getSnapshot() calls', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

      observability.trackAttempt(attempt({ outcome: 'retry' }));
      observability.trackAttempt(attempt({ outcome: 'success' }));

      const first = admin.getSnapshot().executions[0].routing?.attempts.length;
      const second = admin.getSnapshot().executions[0].routing?.attempts.length;

      expect(first).toBe(2);
      expect(second).toBe(2);
    });

    it('separate executionIds keep separate, independent routing/attempt state', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

      observability.trackRoutingDecision(routingDecision({ executionId: 'exec-a', selected: CANDIDATE_A }));
      observability.trackAttempt(attempt({ executionId: 'exec-a', outcome: 'success' }));
      observability.trackRoutingDecision(routingDecision({ executionId: 'exec-b', selected: CANDIDATE_B }));

      const byId = new Map(admin.getSnapshot().executions.map((r) => [r.executionId, r]));
      expect(byId.get('exec-a')?.routing?.selected).toEqual(CANDIDATE_A);
      expect(byId.get('exec-a')?.routing?.attempts).toHaveLength(1);
      expect(byId.get('exec-b')?.routing?.selected).toEqual(CANDIDATE_B);
      expect(byId.get('exec-b')?.routing?.attempts).toEqual([]);
    });

    it('fires Admin subscribers on ROUTING/ATTEMPT events, same as every other observability event', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });
      const listener = vi.fn();
      admin.subscribe(listener);

      observability.trackRoutingDecision(routingDecision());
      observability.trackAttempt(attempt());

      expect(listener).toHaveBeenCalledTimes(2);
    });
  });

  describe('bounds', () => {
    it('routing/attempt data respects the same MAX_SNAPSHOT_EXECUTIONS bound as every other execution field', () => {
      vi.useFakeTimers();
      try {
        const observability = new ObservabilityBus();
        const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

        for (let i = 0; i < 55; i++) {
          observability.trackRoutingDecision(routingDecision({ executionId: `exec-${i}` }));
          observability.trackAttempt(attempt({ executionId: `exec-${i}` }));
          vi.advanceTimersByTime(1);
        }

        const executions = admin.getSnapshot().executions;
        expect(executions).toHaveLength(50);
        expect(executions[0].routing?.attempts).toHaveLength(1);
        // The 50 most-recently-observed executions win — same ordering
        // guarantee as the pre-existing executions test.
        expect(executions[0].executionId).toBe('exec-54');
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe('routing absent for non-Gateway executions', () => {
    it('an execution with no ROUTING/ATTEMPT events has no routing field', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

      observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' });

      expect(admin.getSnapshot().executions[0].routing).toBeUndefined();
    });
  });

  describe('guardrail denials (Row 14B)', () => {
    it('a GUARDRAIL event creates guardrailDenial on the correlated execution', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

      observability.trackGuardrailDenial({ executionId: 'exec-1', stage: 'input', code: 'content_too_large' });

      const [record] = admin.getSnapshot().executions;
      expect(record.executionId).toBe('exec-1');
      expect(record.guardrailDenial).toEqual({ stage: 'input', code: 'content_too_large' });
    });

    it('preserves stage:"output" exactly as given', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

      observability.trackGuardrailDenial({ executionId: 'exec-1', stage: 'output' });

      expect(admin.getSnapshot().executions[0].guardrailDenial?.stage).toBe('output');
    });

    it('code is undefined when the underlying event carried none', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

      observability.trackGuardrailDenial({ executionId: 'exec-1', stage: 'input' });

      expect(admin.getSnapshot().executions[0].guardrailDenial?.code).toBeUndefined();
    });

    it('is exposed through the Admin snapshot (executions[].guardrailDenial)', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

      observability.trackGuardrailDenial({ executionId: 'exec-1', stage: 'input', code: 'content_too_large' });

      expect(admin.getSnapshot().executions[0]).toMatchObject({
        guardrailDenial: { stage: 'input', code: 'content_too_large' },
      });
    });

    it('never retains a sensitive/extraneous value that isn\'t stage or code, even if present on the raw event metadata', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });
      const SECRET = 'sk-guardrail-admin-secret-should-never-appear';

      observability.emit({
        event: 'guardrail',
        metadata: { executionId: 'exec-1', stage: 'input', code: 'content_too_large', reason: SECRET, prompt: SECRET },
      });

      expect(JSON.stringify(admin.getSnapshot())).not.toContain(SECRET);
      expect(admin.getSnapshot().executions[0].guardrailDenial).toEqual({ stage: 'input', code: 'content_too_large' });
    });

    it('ignores a GUARDRAIL event with an invalid stage rather than throwing', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

      observability.emit({ event: 'guardrail', metadata: { executionId: 'exec-1', stage: 'not-a-real-stage' } });

      expect(admin.getSnapshot().executions[0].guardrailDenial).toBeUndefined();
    });

    it('a GUARDRAIL event combines correctly with ROUTING/ATTEMPT events on the same execution (output denial after a successful attempt)', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

      observability.trackAttempt(attempt({ outcome: 'success' }));
      observability.trackRoutingDecision(routingDecision());
      observability.trackGuardrailDenial({ executionId: 'exec-1', stage: 'output', code: 'output_too_large' });

      const [record] = admin.getSnapshot().executions;
      expect(record.routing?.attempts).toHaveLength(1);
      expect(record.routing?.selected).toEqual(CANDIDATE_A);
      expect(record.guardrailDenial).toEqual({ stage: 'output', code: 'output_too_large' });
    });

    it('event ordering does not matter — GUARDRAIL arriving before ROUTING/ATTEMPT still correlates correctly', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

      observability.trackGuardrailDenial({ executionId: 'exec-1', stage: 'input', code: 'content_too_large' });
      observability.trackProvider({ provider: 'gemini', success: false, executionId: 'exec-1' });

      const [record] = admin.getSnapshot().executions;
      expect(record.guardrailDenial).toEqual({ stage: 'input', code: 'content_too_large' });
      expect(record.provider).toBe('gemini');
    });

    it('separate executionIds keep separate guardrailDenial state', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

      observability.trackGuardrailDenial({ executionId: 'exec-a', stage: 'input', code: 'content_too_large' });
      observability.trackGuardrailDenial({ executionId: 'exec-b', stage: 'output', code: 'output_too_large' });

      const byId = new Map(admin.getSnapshot().executions.map((r) => [r.executionId, r]));
      expect(byId.get('exec-a')?.guardrailDenial).toEqual({ stage: 'input', code: 'content_too_large' });
      expect(byId.get('exec-b')?.guardrailDenial).toEqual({ stage: 'output', code: 'output_too_large' });
    });

    it('does not duplicate guardrailDenial across repeated getSnapshot() calls', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

      observability.trackGuardrailDenial({ executionId: 'exec-1', stage: 'input', code: 'content_too_large' });

      admin.getSnapshot();
      const second = admin.getSnapshot();

      expect(second.executions).toHaveLength(1);
      expect(second.executions[0].guardrailDenial).toEqual({ stage: 'input', code: 'content_too_large' });
    });

    it('fires Admin subscribers on a GUARDRAIL event, same as every other observability event', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });
      const listener = vi.fn();
      admin.subscribe(listener);

      observability.trackGuardrailDenial({ executionId: 'exec-1', stage: 'input' });

      expect(listener).toHaveBeenCalledTimes(1);
    });

    it('an execution with no GUARDRAIL event has no guardrailDenial field', () => {
      const observability = new ObservabilityBus();
      const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

      observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' });

      expect(admin.getSnapshot().executions[0].guardrailDenial).toBeUndefined();
    });
  });
});

describe('AdminController — audit-friendly admin events (commit())', () => {
  it('emits an "admin" observability event with action/actor/detail on a mutating command', () => {
    const observability = new ObservabilityBus();
    const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

    admin.setAIEnabled(false, 'user-42');

    const [auditEvent] = observability.getTimeline();
    expect(auditEvent).toEqual({
      event: 'admin',
      metadata: { action: 'setAIEnabled', actor: 'user-42', enabled: false },
    });
  });

  it('actor is optional — omitting it still emits a valid audit event', () => {
    const observability = new ObservabilityBus();
    const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });

    admin.registerConnection({ id: 'c1', providerType: 'stub', config: {} });

    const [auditEvent] = observability.getTimeline();
    expect(auditEvent.metadata).toEqual({ action: 'registerConnection', actor: undefined, connectionId: 'c1' });
  });

  it('notifies subscribers exactly once per command even when observability is wired (no double-notify via bus + explicit notify)', () => {
    const observability = new ObservabilityBus();
    const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl(), observability });
    const listener = vi.fn();
    admin.subscribe(listener);

    admin.setFeatureEnabled('text-generation', false, 'user-1');

    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('does not emit an audit event when no observability is configured (falls back to a plain notify)', () => {
    const admin = new AdminController({ connectionManager: makeConnectionManager(), aiControl: new InMemoryAIFeatureControl() });
    const listener = vi.fn();
    admin.subscribe(listener);

    admin.removeConnection('does-not-exist');

    expect(listener).toHaveBeenCalledTimes(1);
  });
});
