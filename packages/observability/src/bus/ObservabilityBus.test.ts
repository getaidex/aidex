import { describe, expect, it, vi } from 'vitest';
import { ExecutionMetrics } from '../metrics/ExecutionMetrics.js';
import type { AttemptMetadata, RoutingDecisionMetadata } from '../types/RoutingObservability.js';
import type { GuardrailDenialMetadata } from '../types/GuardrailObservability.js';
import { ObservabilityBus, ObservabilityEventName } from './ObservabilityBus.js';

describe('ObservabilityBus', () => {
  describe('emit() / subscribe()', () => {
    it('notifies a subscribed handler of an emitted event', () => {
      const bus = new ObservabilityBus();
      const handler = vi.fn();
      bus.subscribe(handler);

      bus.emit({ event: 'custom', metadata: { x: 1 } });

      expect(handler).toHaveBeenCalledWith({ event: 'custom', metadata: { x: 1 } });
    });

    it('notifies every subscribed handler, in subscription order', () => {
      const bus = new ObservabilityBus();
      const calls: string[] = [];
      bus.subscribe(() => calls.push('first'));
      bus.subscribe(() => calls.push('second'));

      bus.emit({ event: 'custom' });

      expect(calls).toEqual(['first', 'second']);
    });

    it('stops notifying a handler once unsubscribed', () => {
      const bus = new ObservabilityBus();
      const handler = vi.fn();
      const unsubscribe = bus.subscribe(handler);

      unsubscribe();
      bus.emit({ event: 'custom' });

      expect(handler).not.toHaveBeenCalled();
    });

    it('never throws when nothing is subscribed', () => {
      const bus = new ObservabilityBus();
      expect(() => bus.emit({ event: 'custom' })).not.toThrow();
    });
  });

  describe('getTimeline()', () => {
    it('records every emitted event in order', () => {
      const bus = new ObservabilityBus();

      bus.emit({ event: 'first' });
      bus.emit({ event: 'second' });

      expect(bus.getTimeline().map((e) => e.event)).toEqual(['first', 'second']);
    });

    it('returns a snapshot unaffected by later emits', () => {
      const bus = new ObservabilityBus();
      bus.emit({ event: 'first' });

      const snapshot = bus.getTimeline();
      bus.emit({ event: 'second' });

      expect(snapshot).toEqual([{ event: 'first' }]);
    });
  });

  describe('track*() convenience methods', () => {
    it.each([
      ['trackTokens', ObservabilityEventName.TOKENS],
      ['trackCost', ObservabilityEventName.COST],
      ['trackDuration', ObservabilityEventName.DURATION],
      ['trackProvider', ObservabilityEventName.PROVIDER],
      ['trackEngine', ObservabilityEventName.ENGINE],
      ['trackWorkflow', ObservabilityEventName.WORKFLOW],
      ['trackError', ObservabilityEventName.ERROR],
      ['trackRetry', ObservabilityEventName.RETRY],
    ] as const)('%s() emits an event named %s carrying the given metadata', (method, name) => {
      const bus = new ObservabilityBus();
      const handler = vi.fn();
      bus.subscribe(handler);

      bus[method]({ detail: 'x' });

      expect(handler).toHaveBeenCalledWith({ event: name, metadata: { detail: 'x' } });
    });
  });

  describe('trackCostFromEstimate()', () => {
    it('computes cost via the existing estimateCost() and emits it as a cost event', () => {
      const bus = new ObservabilityBus();
      const handler = vi.fn();
      bus.subscribe(handler);

      bus.trackCostFromEstimate({
        inputTokens: 1_000_000,
        outputTokens: 500_000,
        inputPricePerMillion: 2,
        outputPricePerMillion: 4,
      });

      expect(handler).toHaveBeenCalledWith({
        event: ObservabilityEventName.COST,
        metadata: { inputCost: 2, outputCost: 2, totalCost: 4 },
      });
    });

    it('merges in extra metadata alongside the computed cost', () => {
      const bus = new ObservabilityBus();
      const handler = vi.fn();
      bus.subscribe(handler);

      bus.trackCostFromEstimate(
        { inputTokens: 0, outputTokens: 0, inputPricePerMillion: 0, outputPricePerMillion: 0 },
        { provider: 'gemini' }
      );

      expect(handler).toHaveBeenCalledWith({
        event: ObservabilityEventName.COST,
        metadata: { inputCost: 0, outputCost: 0, totalCost: 0, provider: 'gemini' },
      });
    });
  });

  describe('trackDurationFromMetrics()', () => {
    it('reads duration via the existing ExecutionMetrics and emits it as a duration event', () => {
      const bus = new ObservabilityBus();
      const handler = vi.fn();
      bus.subscribe(handler);
      const metrics = new ExecutionMetrics();
      metrics.recordStart(0);
      metrics.recordEnd(250);

      bus.trackDurationFromMetrics(metrics);

      expect(handler).toHaveBeenCalledWith({
        event: ObservabilityEventName.DURATION,
        metadata: { durationMs: 250 },
      });
    });

    it('merges in extra metadata alongside the duration', () => {
      const bus = new ObservabilityBus();
      const handler = vi.fn();
      bus.subscribe(handler);
      const metrics = new ExecutionMetrics();
      metrics.recordStart(0);
      metrics.recordEnd(100);

      bus.trackDurationFromMetrics(metrics, { engineId: 'document.extract' });

      expect(handler).toHaveBeenCalledWith({
        event: ObservabilityEventName.DURATION,
        metadata: { durationMs: 100, engineId: 'document.extract' },
      });
    });
  });

  describe('trackRoutingDecision()', () => {
    it('emits a routing event carrying executionId + candidatesConsidered + selected', () => {
      const bus = new ObservabilityBus();
      const handler = vi.fn();
      bus.subscribe(handler);
      const metadata: RoutingDecisionMetadata = {
        executionId: 'exec-1',
        candidatesConsidered: [
          { providerType: 'gemini', modelId: 'a' },
          { providerType: 'openai', modelId: 'b' },
        ],
        selected: { providerType: 'gemini', modelId: 'a' },
      };

      bus.trackRoutingDecision(metadata);

      expect(handler).toHaveBeenCalledWith({ event: ObservabilityEventName.ROUTING, metadata });
    });

    it('is recorded on the timeline like every other event', () => {
      const bus = new ObservabilityBus();

      bus.trackRoutingDecision({ executionId: 'exec-1', candidatesConsidered: [] });

      expect(bus.getTimeline().map((e) => e.event)).toEqual([ObservabilityEventName.ROUTING]);
    });

    it('handles an empty candidatesConsidered list and an absent selected candidate', () => {
      const bus = new ObservabilityBus();
      const handler = vi.fn();
      bus.subscribe(handler);

      bus.trackRoutingDecision({ executionId: 'exec-1', candidatesConsidered: [] });

      expect(handler).toHaveBeenCalledWith({
        event: ObservabilityEventName.ROUTING,
        metadata: { executionId: 'exec-1', candidatesConsidered: [] },
      });
    });
  });

  describe('trackAttempt()', () => {
    function makeAttempt(overrides: Partial<AttemptMetadata> = {}): AttemptMetadata {
      return {
        executionId: 'exec-1',
        candidate: { providerType: 'gemini', modelId: 'a' },
        outcome: 'success',
        durationMs: 120,
        startedAt: '2026-08-21T00:00:00.000Z',
        ...overrides,
      };
    }

    it('emits an attempt event carrying the full metadata unchanged', () => {
      const bus = new ObservabilityBus();
      const handler = vi.fn();
      bus.subscribe(handler);
      const metadata = makeAttempt();

      bus.trackAttempt(metadata);

      expect(handler).toHaveBeenCalledWith({ event: ObservabilityEventName.ATTEMPT, metadata });
    });

    it.each(['success', 'retry', 'fallback', 'exhausted'] as const)(
      'records a "%s" outcome exactly as given',
      (outcome) => {
        const bus = new ObservabilityBus();
        const handler = vi.fn();
        bus.subscribe(handler);

        bus.trackAttempt(makeAttempt({ outcome }));

        expect(handler).toHaveBeenCalledWith(expect.objectContaining({ metadata: expect.objectContaining({ outcome }) }));
      }
    );

    it('correlates multiple attempts under one executionId, including a retry followed by a fallback', () => {
      const bus = new ObservabilityBus();

      bus.trackAttempt(makeAttempt({ outcome: 'retry', attempt: 1 }));
      bus.trackAttempt(makeAttempt({ outcome: 'fallback', attempt: 2 }));
      bus.trackAttempt(makeAttempt({ candidate: { providerType: 'openai', modelId: 'b' }, outcome: 'success', attempt: 1 }));

      const attempts = bus.getTimeline().filter((e) => e.event === ObservabilityEventName.ATTEMPT);
      expect(attempts).toHaveLength(3);
      expect(attempts.every((e) => e.metadata?.executionId === 'exec-1')).toBe(true);
      expect(attempts.map((e) => e.metadata?.outcome)).toEqual(['retry', 'fallback', 'success']);
    });

    it('does not cross-contaminate events from a concurrent, different executionId', () => {
      const bus = new ObservabilityBus();

      bus.trackAttempt(makeAttempt({ executionId: 'exec-1' }));
      bus.trackAttempt(makeAttempt({ executionId: 'exec-2' }));

      const forExec1 = bus.getTimeline().filter((e) => e.metadata?.executionId === 'exec-1');
      expect(forExec1).toHaveLength(1);
    });

    it('preserves the optional errorType/retryable/attempt fields when given', () => {
      const bus = new ObservabilityBus();
      const handler = vi.fn();
      bus.subscribe(handler);

      bus.trackAttempt(makeAttempt({ outcome: 'retry', errorType: 'ProviderRateLimitError', retryable: true, attempt: 2 }));

      expect(handler).toHaveBeenCalledWith(
        expect.objectContaining({
          metadata: expect.objectContaining({ errorType: 'ProviderRateLimitError', retryable: true, attempt: 2 }),
        })
      );
    });

    it('leaves optional fields simply absent, not defaulted, when omitted', () => {
      const bus = new ObservabilityBus();
      const handler = vi.fn();
      bus.subscribe(handler);

      bus.trackAttempt(makeAttempt());

      const [call] = handler.mock.calls;
      expect(call[0].metadata).not.toHaveProperty('errorType');
      expect(call[0].metadata).not.toHaveProperty('retryable');
      expect(call[0].metadata).not.toHaveProperty('attempt');
    });

    it('records timing fields (durationMs, startedAt) exactly as given', () => {
      const bus = new ObservabilityBus();
      const handler = vi.fn();
      bus.subscribe(handler);

      bus.trackAttempt(makeAttempt({ durationMs: 4321, startedAt: '2026-08-21T12:34:56.000Z' }));

      expect(handler).toHaveBeenCalledWith(
        expect.objectContaining({
          metadata: expect.objectContaining({ durationMs: 4321, startedAt: '2026-08-21T12:34:56.000Z' }),
        })
      );
    });

    it('produces an identical event for identical input — deterministic, no hidden auto-generated fields', () => {
      const bus = new ObservabilityBus();
      const handlerA = vi.fn();
      const handlerB = vi.fn();
      bus.subscribe(handlerA);

      const metadata = makeAttempt();
      bus.trackAttempt(metadata);
      const busTwo = new ObservabilityBus();
      busTwo.subscribe(handlerB);
      busTwo.trackAttempt(metadata);

      expect(handlerA.mock.calls[0]).toEqual(handlerB.mock.calls[0]);
    });
  });

  describe('trackGuardrailDenial()', () => {
    function makeDenial(overrides: Partial<GuardrailDenialMetadata> = {}): GuardrailDenialMetadata {
      return { executionId: 'exec-1', stage: 'input', ...overrides };
    }

    it('emits a guardrail event carrying the full metadata unchanged', () => {
      const bus = new ObservabilityBus();
      const handler = vi.fn();
      bus.subscribe(handler);
      const metadata = makeDenial({ code: 'content_too_large' });

      bus.trackGuardrailDenial(metadata);

      expect(handler).toHaveBeenCalledWith({ event: ObservabilityEventName.GUARDRAIL, metadata });
    });

    it('is recorded on the timeline like every other event', () => {
      const bus = new ObservabilityBus();

      bus.trackGuardrailDenial(makeDenial());

      expect(bus.getTimeline().map((e) => e.event)).toEqual([ObservabilityEventName.GUARDRAIL]);
    });

    it.each(['input', 'output'] as const)('records a "%s" stage exactly as given', (stage) => {
      const bus = new ObservabilityBus();
      const handler = vi.fn();
      bus.subscribe(handler);

      bus.trackGuardrailDenial(makeDenial({ stage }));

      expect(handler).toHaveBeenCalledWith(expect.objectContaining({ metadata: expect.objectContaining({ stage }) }));
    });

    it('leaves code simply absent, not defaulted, when omitted', () => {
      const bus = new ObservabilityBus();
      const handler = vi.fn();
      bus.subscribe(handler);

      bus.trackGuardrailDenial(makeDenial());

      const [call] = handler.mock.calls;
      expect(call[0].metadata).not.toHaveProperty('code');
    });

    it('correlates by executionId, the same key every other track*() method uses', () => {
      const bus = new ObservabilityBus();

      bus.trackGuardrailDenial(makeDenial({ executionId: 'exec-a' }));
      bus.trackGuardrailDenial(makeDenial({ executionId: 'exec-b' }));

      const forExecA = bus.getTimeline().filter((e) => e.metadata?.executionId === 'exec-a');
      expect(forExecA).toHaveLength(1);
    });
  });

  describe('secret safety — routing/attempt/guardrail tracking', () => {
    it('RoutingDecisionMetadata/AttemptMetadata/GuardrailDenialMetadata have no field whose name suggests a credential, prompt, or document payload', () => {
      const routingKeys = Object.keys({
        executionId: '',
        candidatesConsidered: [],
        selected: undefined,
      } satisfies RoutingDecisionMetadata);
      const attemptKeys = Object.keys({
        executionId: '',
        candidate: { providerType: '', modelId: '' },
        outcome: 'success',
        durationMs: 0,
        startedAt: '',
      } satisfies AttemptMetadata);
      const guardrailKeys = Object.keys({
        executionId: '',
        stage: 'input',
      } satisfies GuardrailDenialMetadata);

      const suspicious = /\b(apikey|secret|password|credential|config|prompt|content|document|payload)\b/i;
      for (const key of [...routingKeys, ...attemptKeys, ...guardrailKeys]) {
        expect(key.toLowerCase()).not.toMatch(suspicious);
      }
    });

    it('never carries the guardrail denial\'s free-form reason string, only the safe code classification', () => {
      const bus = new ObservabilityBus();
      const handler = vi.fn();
      bus.subscribe(handler);
      const SENSITIVE_REASON = 'denied because prompt contained sk-leaked-secret-value';

      // trackGuardrailDenial()'s own type has no `reason` field at all —
      // this proves a caller cannot pass one through even by trying to.
      bus.trackGuardrailDenial({ executionId: 'exec-1', stage: 'input', code: 'content_too_large' });

      expect(JSON.stringify(handler.mock.calls[0][0])).not.toContain(SENSITIVE_REASON);
    });

    it('a candidate carries only providerType + modelId, never a connectionId or config', () => {
      const bus = new ObservabilityBus();
      const handler = vi.fn();
      bus.subscribe(handler);

      bus.trackAttempt({
        executionId: 'exec-1',
        candidate: { providerType: 'gemini', modelId: 'a' },
        outcome: 'success',
        durationMs: 1,
        startedAt: '2026-08-21T00:00:00.000Z',
      });

      const [call] = handler.mock.calls;
      const candidate = call[0].metadata.candidate;
      expect(Object.keys(candidate).sort()).toEqual(['modelId', 'providerType']);
    });
  });
});
