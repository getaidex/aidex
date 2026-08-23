import { describe, expect, it } from 'vitest';
import { GuardrailDeniedError } from '@aidex/gateway';
import { ObservabilityBus } from '@aidex/observability';
import {
  buildGuardrailDemo,
  buildNormalRoutingDemo,
  buildRetryFallbackDemo,
  GUARDRAIL_MAX_BYTES,
  OVERSIZED_PROMPT,
  PRIMARY_CANDIDATE,
  SECONDARY_CANDIDATE,
  SHORT_PROMPT,
} from './setup.js';

function eventsFor(bus: ObservabilityBus, executionId: string) {
  return bus.getTimeline().filter((entry) => entry.metadata?.executionId === executionId);
}

describe('Gateway Routing example — normal routing', () => {
  it('selects the primary candidate and returns its response', async () => {
    const bus = new ObservabilityBus();
    const demo = buildNormalRoutingDemo(bus);

    const result = await demo.executor.execute({
      candidates: demo.candidates,
      prompt: SHORT_PROMPT,
      options: { executionId: 'routing-demo' },
    });

    expect(result.content).toBe('stub:why is the sky blue?');
  });

  it('emits a RoutingDecisionMetadata event with both candidates considered and the primary selected', async () => {
    const bus = new ObservabilityBus();
    const demo = buildNormalRoutingDemo(bus);

    await demo.executor.execute({
      candidates: demo.candidates,
      prompt: SHORT_PROMPT,
      options: { executionId: 'routing-demo' },
    });

    const routingEvents = eventsFor(bus, 'routing-demo').filter((e) => e.event === 'routing');
    expect(routingEvents).toHaveLength(1);
    expect(routingEvents[0]?.metadata).toEqual({
      executionId: 'routing-demo',
      candidatesConsidered: [PRIMARY_CANDIDATE, SECONDARY_CANDIDATE],
      selected: PRIMARY_CANDIDATE,
    });
  });

  it('emits exactly one successful AttemptMetadata event, on the first attempt', async () => {
    const bus = new ObservabilityBus();
    const demo = buildNormalRoutingDemo(bus);

    await demo.executor.execute({
      candidates: demo.candidates,
      prompt: SHORT_PROMPT,
      options: { executionId: 'routing-demo' },
    });

    const attemptEvents = eventsFor(bus, 'routing-demo').filter((e) => e.event === 'attempt');
    expect(attemptEvents).toHaveLength(1);
    expect(attemptEvents[0]?.metadata).toMatchObject({
      executionId: 'routing-demo',
      candidate: PRIMARY_CANDIDATE,
      outcome: 'success',
      attempt: 1,
    });
  });
});

describe('Gateway Routing example — retry then fallback', () => {
  it('returns the secondary candidate\'s response after the primary is exhausted', async () => {
    const bus = new ObservabilityBus();
    const demo = buildRetryFallbackDemo(bus);

    const result = await demo.executor.execute({
      candidates: demo.candidates,
      prompt: SHORT_PROMPT,
      options: { executionId: 'retry-fallback-demo' },
    });

    expect(result.content).toBe('stub:why is the sky blue?');
    expect(result.metadata?.provider).toBe('secondary');
  });

  it('records one retry attempt and one fallback attempt against the primary candidate, in order', async () => {
    const bus = new ObservabilityBus();
    const demo = buildRetryFallbackDemo(bus);

    await demo.executor.execute({
      candidates: demo.candidates,
      prompt: SHORT_PROMPT,
      options: { executionId: 'retry-fallback-demo' },
    });

    const attempts = eventsFor(bus, 'retry-fallback-demo')
      .filter((e) => e.event === 'attempt')
      .map((e) => e.metadata);

    expect(attempts).toHaveLength(3);
    expect(attempts[0]).toMatchObject({
      candidate: PRIMARY_CANDIDATE,
      outcome: 'retry',
      errorType: 'ProviderUnavailableError',
      retryable: true,
      attempt: 1,
    });
    expect(attempts[1]).toMatchObject({
      candidate: PRIMARY_CANDIDATE,
      outcome: 'fallback',
      errorType: 'ProviderUnavailableError',
      retryable: true,
      attempt: 2,
    });
    expect(attempts[2]).toMatchObject({
      candidate: SECONDARY_CANDIDATE,
      outcome: 'success',
      attempt: 1,
    });
  });

  it('reports the secondary candidate as selected in the routing decision', async () => {
    const bus = new ObservabilityBus();
    const demo = buildRetryFallbackDemo(bus);

    await demo.executor.execute({
      candidates: demo.candidates,
      prompt: SHORT_PROMPT,
      options: { executionId: 'retry-fallback-demo' },
    });

    const routingEvent = eventsFor(bus, 'retry-fallback-demo').find((e) => e.event === 'routing');
    expect(routingEvent?.metadata).toMatchObject({
      candidatesConsidered: [PRIMARY_CANDIDATE, SECONDARY_CANDIDATE],
      selected: SECONDARY_CANDIDATE,
    });
  });
});

describe('Gateway Routing example — guardrail denial', () => {
  it('throws GuardrailDeniedError before any provider is dispatched, with a real reason', async () => {
    const bus = new ObservabilityBus();
    const demo = buildGuardrailDemo(bus);

    const error = await demo.executor
      .executeWithGuardrails({
        candidates: demo.candidates,
        prompt: OVERSIZED_PROMPT,
        options: { executionId: 'guardrail-demo' },
      })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(GuardrailDeniedError);
    const denied = error as InstanceType<typeof GuardrailDeniedError>;
    expect(denied.code).toBe('content_too_large');
    expect(denied.reason.length).toBeGreaterThan(0);
    expect(denied.reason).toContain(String(GUARDRAIL_MAX_BYTES));
  });

  it('emits a GuardrailDenialMetadata event carrying only executionId/stage/code — never the free-form reason', async () => {
    const bus = new ObservabilityBus();
    const demo = buildGuardrailDemo(bus);

    await demo.executor
      .executeWithGuardrails({
        candidates: demo.candidates,
        prompt: OVERSIZED_PROMPT,
        options: { executionId: 'guardrail-demo' },
      })
      .catch(() => {});

    const guardrailEvents = eventsFor(bus, 'guardrail-demo').filter((e) => e.event === 'guardrail');
    expect(guardrailEvents).toHaveLength(1);
    expect(guardrailEvents[0]?.metadata).toEqual({
      executionId: 'guardrail-demo',
      stage: 'input',
      code: 'content_too_large',
    });
    expect(guardrailEvents[0]?.metadata).not.toHaveProperty('reason');
  });

  it('never dispatches a provider or records a routing/attempt event for a denied request', async () => {
    const bus = new ObservabilityBus();
    const demo = buildGuardrailDemo(bus);

    await demo.executor
      .executeWithGuardrails({
        candidates: demo.candidates,
        prompt: OVERSIZED_PROMPT,
        options: { executionId: 'guardrail-demo' },
      })
      .catch(() => {});

    const nonGuardrailEvents = eventsFor(bus, 'guardrail-demo').filter((e) => e.event !== 'guardrail');
    expect(nonGuardrailEvents).toEqual([]);
  });

  it('a short prompt under the limit is never denied', async () => {
    const bus = new ObservabilityBus();
    const demo = buildGuardrailDemo(bus);

    const { response } = await demo.executor.executeWithGuardrails({
      candidates: demo.candidates,
      prompt: SHORT_PROMPT,
      options: { executionId: 'guardrail-allow-demo' },
    });

    expect(response.content).toBe('stub:why is the sky blue?');
  });
});
