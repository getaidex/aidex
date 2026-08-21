import type { Prompt, Provider, ProviderResponse } from '@aidex/core';
import { ProviderRateLimitError, ProviderUnavailableError } from '@aidex/providers';
import type { AttemptMetadata, ObservabilityEvent, RoutingDecisionMetadata } from '@aidex/observability';
import { ObservabilityBus } from '@aidex/observability';
import { describe, expect, it, vi } from 'vitest';
import type { RoutingCandidate } from '../routing/types.js';
import { GatewayExecutor } from './GatewayExecutor.js';
import { GuardrailDeniedError } from './errors.js';
import type { FallbackPolicy, GatewayExecutorConfig, RetryPolicy } from './types.js';

const CANDIDATE_A: RoutingCandidate = { providerType: 'gemini', modelId: 'a' };
const CANDIDATE_B: RoutingCandidate = { providerType: 'openai', modelId: 'b' };
const PROMPT: Prompt = { content: 'hello' };

function retryPolicy(maxAttempts: number): RetryPolicy {
  return {
    maxAttempts,
    shouldRetry: (error, attempt) => error.retryable && attempt < maxAttempts,
    nextDelayMs: () => 0,
  };
}

const noFallback: FallbackPolicy = { nextCandidate: () => undefined };
const nextInList: FallbackPolicy = { nextCandidate: (_f, remaining) => remaining[0] };

function makeProvider(name: string, generate: Provider['generate']): Provider {
  return { name, generate };
}

function makeExecutor(overrides: Partial<GatewayExecutorConfig> = {}, resolve?: (c: RoutingCandidate) => Provider): GatewayExecutor {
  return new GatewayExecutor({
    retryPolicy: retryPolicy(3),
    fallbackPolicy: noFallback,
    resolveProvider: resolve ?? (() => makeProvider('gemini', async (prompt) => ({ content: `echo:${JSON.stringify(prompt.content)}` }))),
    ...overrides,
  });
}

function routingEvents(bus: ObservabilityBus): ObservabilityEvent[] {
  return bus.getTimeline().filter((e) => e.event === 'routing');
}

function attemptEvents(bus: ObservabilityBus): ObservabilityEvent[] {
  return bus.getTimeline().filter((e) => e.event === 'attempt');
}

function routingMetadata(event: ObservabilityEvent): RoutingDecisionMetadata {
  return event.metadata as unknown as RoutingDecisionMetadata;
}

function attemptMetadata(event: ObservabilityEvent): AttemptMetadata {
  return event.metadata as unknown as AttemptMetadata;
}

describe('GatewayExecutor observability emission', () => {
  it('emits zero events when no ObservabilityBus is configured', async () => {
    const bus = new ObservabilityBus();
    const executor = makeExecutor();

    await executor.execute({ candidates: [CANDIDATE_A], prompt: PROMPT });

    expect(bus.getTimeline()).toEqual([]);
  });

  it('execute() behaves identically whether or not observability is configured', async () => {
    const withoutBus = makeExecutor();
    const withBus = makeExecutor({ observability: new ObservabilityBus() });

    const r1 = await withoutBus.execute({ candidates: [CANDIDATE_A], prompt: PROMPT });
    const r2 = await withBus.execute({ candidates: [CANDIDATE_A], prompt: PROMPT });

    expect(r1).toEqual(r2);
  });

  it('emits one routing-decision event containing the routed candidates and selected candidate', async () => {
    const bus = new ObservabilityBus();
    const executor = makeExecutor({ observability: bus });

    await executor.execute({ candidates: [CANDIDATE_A, CANDIDATE_B], prompt: PROMPT });

    const routing = routingEvents(bus);
    expect(routing).toHaveLength(1);
    const metadata = routingMetadata(routing[0]);
    expect(metadata.candidatesConsidered).toEqual([CANDIDATE_A, CANDIDATE_B]);
    expect(metadata.selected).toEqual(CANDIDATE_A);
  });

  it('emits one successful attempt event on a first-try success', async () => {
    const bus = new ObservabilityBus();
    const executor = makeExecutor({ observability: bus });

    await executor.execute({ candidates: [CANDIDATE_A], prompt: PROMPT });

    const attempts = attemptEvents(bus).map(attemptMetadata);
    expect(attempts).toHaveLength(1);
    expect(attempts[0].candidate).toEqual(CANDIDATE_A);
    expect(attempts[0].outcome).toBe('success');
    expect(typeof attempts[0].durationMs).toBe('number');
    expect(typeof attempts[0].startedAt).toBe('string');
  });

  it('retry -> success emits a retry attempt followed by a success attempt, both for candidate A', async () => {
    const bus = new ObservabilityBus();
    let calls = 0;
    const executor = makeExecutor(
      { observability: bus, retryPolicy: retryPolicy(3) },
      () =>
        makeProvider('gemini', async () => {
          calls++;
          if (calls < 2) {
            throw new ProviderRateLimitError('gemini');
          }
          return { content: 'succeeded on retry' };
        })
    );

    await executor.execute({ candidates: [CANDIDATE_A], prompt: PROMPT });

    const attempts = attemptEvents(bus).map(attemptMetadata);
    expect(attempts.map((a) => a.outcome)).toEqual(['retry', 'success']);
    expect(attempts.every((a) => a.candidate.providerType === 'gemini')).toBe(true);
    expect(attempts[0].errorType).toBe('ProviderRateLimitError');
    expect(attempts[0].retryable).toBe(true);

    const routing = routingMetadata(routingEvents(bus)[0]);
    expect(routing.selected).toEqual(CANDIDATE_A);
  });

  it('fallback -> success emits a fallback attempt for candidate A and a success attempt for candidate B', async () => {
    const bus = new ObservabilityBus();
    const failingA = makeProvider('gemini', async () => {
      throw new ProviderUnavailableError('gemini');
    });
    const succeedingB = makeProvider('openai', async () => ({ content: 'B handled it' }));
    const executor = makeExecutor(
      { observability: bus, retryPolicy: retryPolicy(1), fallbackPolicy: nextInList },
      (candidate) => (candidate === CANDIDATE_A ? failingA : succeedingB)
    );

    await executor.execute({ candidates: [CANDIDATE_A, CANDIDATE_B], prompt: PROMPT });

    const attempts = attemptEvents(bus).map(attemptMetadata);
    expect(attempts.map((a) => [a.candidate, a.outcome])).toEqual([
      [CANDIDATE_A, 'fallback'],
      [CANDIDATE_B, 'success'],
    ]);

    const routing = routingMetadata(routingEvents(bus)[0]);
    expect(routing.candidatesConsidered).toEqual([CANDIDATE_A, CANDIDATE_B]);
    expect(routing.selected).toEqual(CANDIDATE_B);
  });

  it('an exhausted Gateway execution emits a final exhausted attempt outcome without changing the thrown error', async () => {
    const bus = new ObservabilityBus();
    const errorA = new ProviderUnavailableError('gemini');
    const errorB = new ProviderUnavailableError('openai');
    const executor = makeExecutor(
      { observability: bus, retryPolicy: retryPolicy(1), fallbackPolicy: nextInList },
      (candidate) =>
        makeProvider(candidate.providerType, async () => {
          throw candidate === CANDIDATE_A ? errorA : errorB;
        })
    );

    const error = await executor
      .execute({ candidates: [CANDIDATE_A, CANDIDATE_B], prompt: PROMPT })
      .catch((e) => e);

    expect(error.name).toBe('GatewayExhaustedError');
    expect(error.attempts).toEqual([
      { candidate: CANDIDATE_A, error: errorA },
      { candidate: CANDIDATE_B, error: errorB },
    ]);

    const attempts = attemptEvents(bus).map(attemptMetadata);
    expect(attempts.map((a) => a.outcome)).toEqual(['fallback', 'exhausted']);

    const routing = routingMetadata(routingEvents(bus)[0]);
    expect(routing.selected).toBeUndefined();
  });

  it('all events for one execution share exactly one executionId', async () => {
    const bus = new ObservabilityBus();
    let calls = 0;
    const provider = makeProvider('gemini', async () => {
      calls++;
      if (calls < 2) {
        throw new ProviderRateLimitError('gemini');
      }
      return { content: 'ok' };
    });
    const executor = makeExecutor({ observability: bus, retryPolicy: retryPolicy(3) }, () => provider);

    await executor.execute({
      candidates: [CANDIDATE_A],
      prompt: PROMPT,
      options: { executionId: 'exec-fixed-123' },
    });

    const ids = new Set(
      [...routingEvents(bus), ...attemptEvents(bus)].map(
        (e) => (e.metadata as unknown as { executionId: string }).executionId
      )
    );
    expect(ids).toEqual(new Set(['exec-fixed-123']));
  });

  it('concurrent executions do not cross-contaminate executionIds or attempt sequences', async () => {
    const bus = new ObservabilityBus();
    const executor = makeExecutor(
      { observability: bus, retryPolicy: retryPolicy(1) },
      (candidate) => makeProvider(candidate.providerType, async () => ({ content: `done:${candidate.providerType}` }))
    );

    await Promise.all([
      executor.execute({ candidates: [CANDIDATE_A], prompt: PROMPT, options: { executionId: 'exec-1' } }),
      executor.execute({ candidates: [CANDIDATE_B], prompt: PROMPT, options: { executionId: 'exec-2' } }),
    ]);

    const attempts = attemptEvents(bus).map(attemptMetadata);
    const exec1Attempts = attempts.filter((a) => a.executionId === 'exec-1');
    const exec2Attempts = attempts.filter((a) => a.executionId === 'exec-2');
    expect(exec1Attempts).toHaveLength(1);
    expect(exec2Attempts).toHaveLength(1);
    expect(exec1Attempts[0].candidate).toEqual(CANDIDATE_A);
    expect(exec2Attempts[0].candidate).toEqual(CANDIDATE_B);

    const routing = routingEvents(bus).map(routingMetadata);
    expect(routing.find((r) => r.executionId === 'exec-1')?.selected).toEqual(CANDIDATE_A);
    expect(routing.find((r) => r.executionId === 'exec-2')?.selected).toEqual(CANDIDATE_B);
  });

  it('never leaks a resolveProvider closure secret or raw provider payload into observability events', async () => {
    const bus = new ObservabilityBus();
    const SECRET = 'sk-gateway-observability-secret-1234567890';
    const executor = makeExecutor(
      { observability: bus },
      () => makeProvider('gemini', async () => ({ content: 'ok', raw: { apiKey: SECRET } }))
    );

    await executor.execute({ candidates: [CANDIDATE_A], prompt: PROMPT });

    expect(JSON.stringify(bus.getTimeline())).not.toContain(SECRET);
  });

  it('never leaks a secret through attempt/routing events on a failure path either', async () => {
    const bus = new ObservabilityBus();
    const SECRET = 'sk-gateway-observability-failure-secret-1234567890';
    const executor = makeExecutor(
      { observability: bus, retryPolicy: retryPolicy(1), fallbackPolicy: noFallback },
      () =>
        makeProvider('gemini', async () => {
          throw new ProviderUnavailableError('gemini', SECRET);
        })
    );

    await executor.execute({ candidates: [CANDIDATE_A], prompt: PROMPT }).catch(() => {});

    expect(JSON.stringify(bus.getTimeline())).not.toContain(SECRET);
  });

  it('executeWithGuardrails() emits the same routing/attempt events as execute() when observability is configured', async () => {
    const bus = new ObservabilityBus();
    const executor = makeExecutor({ observability: bus });

    const result = await executor.executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: PROMPT });

    expect(result.response.content).toBe('echo:"hello"');
    expect(routingEvents(bus)).toHaveLength(1);
    expect(attemptEvents(bus)).toHaveLength(1);
    expect(attemptMetadata(attemptEvents(bus)[0]).outcome).toBe('success');
  });

  it('an input guardrail denial creates no fake attempt or routing events (only the real guardrail-denial event, added in Row 14B)', async () => {
    const bus = new ObservabilityBus();
    const generate = vi.fn().mockResolvedValue({ content: 'should never happen' } satisfies ProviderResponse);
    const executor = makeExecutor(
      {
        observability: bus,
        inputGuardrails: [{ name: 'deny', check: () => ({ decision: 'deny', reason: 'blocked' }) }],
      },
      () => makeProvider('gemini', generate)
    );

    await expect(
      executor.executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: PROMPT })
    ).rejects.toThrow(GuardrailDeniedError);

    expect(generate).not.toHaveBeenCalled();
    expect(bus.getTimeline().map((e) => e.event)).toEqual(['guardrail']);
  });

  it('an output guardrail denial still reflects the real provider attempt that already happened, without a second fake attempt', async () => {
    const bus = new ObservabilityBus();
    const executor = makeExecutor({
      observability: bus,
      outputGuardrails: [{ name: 'deny', check: () => ({ decision: 'deny', reason: 'blocked' }) }],
    });

    await expect(
      executor.executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: PROMPT })
    ).rejects.toThrow(GuardrailDeniedError);

    expect(attemptEvents(bus)).toHaveLength(1);
    expect(attemptMetadata(attemptEvents(bus)[0]).outcome).toBe('success');
    expect(routingEvents(bus)).toHaveLength(1);
  });

  it('provider retry/fallback semantics are unchanged with observability configured', async () => {
    const bus = new ObservabilityBus();
    let calls = 0;
    const executor = makeExecutor(
      { observability: bus, retryPolicy: retryPolicy(3) },
      () =>
        makeProvider('gemini', async () => {
          calls++;
          if (calls < 3) {
            throw new ProviderRateLimitError('gemini');
          }
          return { content: 'ok' };
        })
    );

    const result = await executor.execute({ candidates: [CANDIDATE_A], prompt: PROMPT });

    expect(result.content).toBe('ok');
    expect(calls).toBe(3);
  });
});
