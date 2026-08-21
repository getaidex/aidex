import type { Prompt, Provider, ProviderResponse } from '@aidex/core';
import type { GuardrailDenialMetadata, ObservabilityEvent } from '@aidex/observability';
import { ObservabilityBus } from '@aidex/observability';
import { describe, expect, it } from 'vitest';
import type { Guardrail } from '@aidex/guardrails';
import type { RoutingCandidate } from '../routing/types.js';
import { GatewayExecutor } from './GatewayExecutor.js';
import { GuardrailDeniedError } from './errors.js';
import type { FallbackPolicy, GatewayExecutorConfig, RetryPolicy } from './types.js';

const CANDIDATE_A: RoutingCandidate = { providerType: 'gemini', modelId: 'a' };
const PROMPT: Prompt = { content: 'hello' };

function retryPolicy(maxAttempts: number): RetryPolicy {
  return { maxAttempts, shouldRetry: (e, a) => e.retryable && a < maxAttempts, nextDelayMs: () => 0 };
}
const noFallback: FallbackPolicy = { nextCandidate: () => undefined };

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

function denyGuardrail<T>(reason: string, code?: string): Guardrail<T> {
  return { name: 'deny', check: () => ({ decision: 'deny', reason, code }) };
}

function guardrailEvents(bus: ObservabilityBus): ObservabilityEvent[] {
  return bus.getTimeline().filter((e) => e.event === 'guardrail');
}

function guardrailMetadata(event: ObservabilityEvent): GuardrailDenialMetadata {
  return event.metadata as unknown as GuardrailDenialMetadata;
}

describe('GatewayExecutor guardrail-denial observability (Row 14B)', () => {
  it('an input guardrail denial emits exactly one guardrail event', async () => {
    const bus = new ObservabilityBus();
    const executor = makeExecutor({ observability: bus, inputGuardrails: [denyGuardrail('too big', 'content_too_large')] });

    await expect(
      executor.executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: PROMPT })
    ).rejects.toThrow(GuardrailDeniedError);

    expect(guardrailEvents(bus)).toHaveLength(1);
  });

  it('the event carries stage:"input" and the guardrail\'s safe code', async () => {
    const bus = new ObservabilityBus();
    const executor = makeExecutor({ observability: bus, inputGuardrails: [denyGuardrail('too big', 'content_too_large')] });

    await executor.executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: PROMPT }).catch(() => {});

    expect(guardrailMetadata(guardrailEvents(bus)[0])).toMatchObject({ stage: 'input', code: 'content_too_large' });
  });

  it('an output guardrail denial emits exactly one guardrail event, with stage:"output"', async () => {
    const bus = new ObservabilityBus();
    const executor = makeExecutor({ observability: bus, outputGuardrails: [denyGuardrail('response too large', 'output_too_large')] });

    await expect(
      executor.executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: PROMPT })
    ).rejects.toThrow(GuardrailDeniedError);

    expect(guardrailEvents(bus)).toHaveLength(1);
    expect(guardrailMetadata(guardrailEvents(bus)[0])).toMatchObject({ stage: 'output' });
  });

  it('code is absent (not defaulted) when the denying guardrail supplied none', async () => {
    const bus = new ObservabilityBus();
    const executor = makeExecutor({ observability: bus, inputGuardrails: [denyGuardrail('blocked')] });

    await executor.executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: PROMPT }).catch(() => {});

    expect(guardrailMetadata(guardrailEvents(bus)[0])).not.toHaveProperty('code');
  });

  it('the event shares the same executionId as every other event for this call', async () => {
    const bus = new ObservabilityBus();
    const executor = makeExecutor({ observability: bus, inputGuardrails: [denyGuardrail('blocked')] });

    await executor
      .executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: PROMPT, options: { executionId: 'exec-fixed-1' } })
      .catch(() => {});

    expect(guardrailMetadata(guardrailEvents(bus)[0]).executionId).toBe('exec-fixed-1');
  });

  it('generates an executionId when the caller supplied none, same mechanism as every other Gateway call', async () => {
    const bus = new ObservabilityBus();
    const executor = makeExecutor({ observability: bus, inputGuardrails: [denyGuardrail('blocked')] });

    await executor.executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: PROMPT }).catch(() => {});

    expect(typeof guardrailMetadata(guardrailEvents(bus)[0]).executionId).toBe('string');
  });

  it('the event is emitted before GuardrailDeniedError reaches the caller (synchronously, not after)', async () => {
    const bus = new ObservabilityBus();
    const observedAtRejection: ObservabilityEvent[] = [];
    const executor = makeExecutor({ observability: bus, inputGuardrails: [denyGuardrail('blocked')] });

    try {
      await executor.executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: PROMPT });
    } catch {
      // By the time the rejection is observable here, the event must
      // already be on the timeline — emit() inside applyGuardrails() runs
      // synchronously before the throw statement executes.
      observedAtRejection.push(...guardrailEvents(bus));
    }

    expect(observedAtRejection).toHaveLength(1);
  });

  it('never carries the guardrail\'s free-form reason string, prompt content, or provider response', async () => {
    const bus = new ObservabilityBus();
    const SECRET_REASON = 'denied: prompt contained sk-should-never-appear-in-observability';
    const executor = makeExecutor({
      observability: bus,
      inputGuardrails: [denyGuardrail(SECRET_REASON, 'content_too_large')],
    });

    await executor
      .executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: { content: 'the actual prompt text' } })
      .catch(() => {});

    expect(JSON.stringify(bus.getTimeline())).not.toContain(SECRET_REASON);
    expect(JSON.stringify(bus.getTimeline())).not.toContain('the actual prompt text');
  });

  it('never carries connection config or a resolveProvider closure secret', async () => {
    const bus = new ObservabilityBus();
    const SECRET = 'sk-gateway-guardrail-observability-secret';
    const executor = makeExecutor(
      { observability: bus, inputGuardrails: [denyGuardrail('blocked')] },
      () => makeProvider('gemini', async () => ({ content: 'ok', raw: { apiKey: SECRET } }) satisfies ProviderResponse)
    );

    await executor.executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: PROMPT }).catch(() => {});

    expect(JSON.stringify(bus.getTimeline())).not.toContain(SECRET);
  });

  it('existing GuardrailDeniedError behavior (reason/code on the thrown error) is unchanged', async () => {
    const bus = new ObservabilityBus();
    const executor = makeExecutor({ observability: bus, inputGuardrails: [denyGuardrail('too big', 'content_too_large')] });

    const error = await executor
      .executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: PROMPT })
      .catch((e) => e as GuardrailDeniedError);

    expect(error).toBeInstanceOf(GuardrailDeniedError);
    expect(error.reason).toBe('too big');
    expect(error.code).toBe('content_too_large');
  });

  it('no guardrail event is emitted when the request is allowed', async () => {
    const bus = new ObservabilityBus();
    const executor = makeExecutor({
      observability: bus,
      inputGuardrails: [{ name: 'allow', check: () => ({ decision: 'allow' }) }],
    });

    await executor.executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: PROMPT });

    expect(guardrailEvents(bus)).toHaveLength(0);
  });

  it('no guardrail event is emitted, and existing behavior is unaffected, when no ObservabilityBus is configured', async () => {
    const executor = makeExecutor({ inputGuardrails: [denyGuardrail('blocked')] });

    await expect(
      executor.executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: PROMPT })
    ).rejects.toThrow(GuardrailDeniedError);
  });

  it('execute() itself (no guardrails involved) never emits a guardrail event', async () => {
    const bus = new ObservabilityBus();
    const executor = makeExecutor({ observability: bus });

    await executor.execute({ candidates: [CANDIDATE_A], prompt: PROMPT });

    expect(guardrailEvents(bus)).toHaveLength(0);
  });

  it('an input denial guardrail event and the later attempt/routing events (from a subsequent allowed call) correlate correctly under different executionIds', async () => {
    const bus = new ObservabilityBus();
    const deniedExecutor = makeExecutor({ observability: bus, inputGuardrails: [denyGuardrail('blocked')] });
    const allowedExecutor = makeExecutor({ observability: bus });

    await deniedExecutor
      .executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: PROMPT, options: { executionId: 'exec-denied' } })
      .catch(() => {});
    await allowedExecutor.execute({ candidates: [CANDIDATE_A], prompt: PROMPT, options: { executionId: 'exec-allowed' } });

    const timeline = bus.getTimeline();
    const events = timeline.map((e) => ({ event: e.event, executionId: (e.metadata as { executionId?: string })?.executionId }));
    expect(events).toEqual([
      { event: 'guardrail', executionId: 'exec-denied' },
      { event: 'attempt', executionId: 'exec-allowed' },
      { event: 'routing', executionId: 'exec-allowed' },
    ]);
  });

  it('output denial: ordering places attempt/routing events (the real dispatch that already succeeded) before the guardrail event', async () => {
    const bus = new ObservabilityBus();
    const executor = makeExecutor({ observability: bus, outputGuardrails: [denyGuardrail('too big', 'output_too_large')] });

    await executor
      .executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: PROMPT, options: { executionId: 'exec-1' } })
      .catch(() => {});

    expect(bus.getTimeline().map((e) => e.event)).toEqual(['attempt', 'routing', 'guardrail']);
  });
});
