import type { Prompt, Provider } from '@aidex/core';
import type { JsonSchema } from '@aidex/providers';
import { SchemaValidatorGuardrail, SizeLimitGuardrail } from '@aidex/guardrails';
import { ModelCatalog } from '@aidex/catalog';
import type { ModelCatalogEntry } from '@aidex/catalog';
import { describe, expect, it, vi } from 'vitest';
import { DefaultRoutingPolicy } from '../routing/DefaultRoutingPolicy.js';
import type { RoutingCandidate } from '../routing/types.js';
import { GuardrailDeniedError } from './errors.js';
import { GatewayExecutor } from './GatewayExecutor.js';
import type { FallbackPolicy, RetryPolicy } from './types.js';

const CANDIDATE: RoutingCandidate = { providerType: 'gemini', modelId: 'a' };
const PROMPT: Prompt = { content: 'give me a JSON answer' };
const SCHEMA: JsonSchema = {
  type: 'object',
  properties: { answer: { type: 'string' } },
  required: ['answer'],
};

function retryPolicy(maxAttempts: number): RetryPolicy {
  return { maxAttempts, shouldRetry: (e, a) => e.retryable && a < maxAttempts, nextDelayMs: () => 0 };
}
const noFallback: FallbackPolicy = { nextCandidate: () => undefined };

function makeCatalogEntry(overrides: Partial<ModelCatalogEntry> = {}): ModelCatalogEntry {
  return {
    providerType: 'gemini',
    modelId: 'a',
    modalities: { text: { supported: true } },
    structuredOutput: false,
    toolCalling: false,
    streaming: false,
    contextWindowTokens: 128_000,
    lifecycle: { status: 'active' },
    ...overrides,
  };
}

/**
 * Proves the "generalization" outcome end to end: a plain Provider with no
 * native structured-output support (no generateStructured()) still gets a
 * schema-conformant-or-denied guarantee once SchemaValidatorGuardrail is
 * wired in as an output guardrail — via GatewayExecutor.executeWithGuardrails(),
 * a method that required zero @aidex/gateway source changes to support this.
 */
describe('structured output through GatewayExecutor.executeWithGuardrails()', () => {
  it('a plain (non-structured-output-capable) provider\'s JSON response is validated and allowed', async () => {
    const provider: Provider = {
      name: 'gemini',
      async generate() {
        return { content: JSON.stringify({ answer: 'yes' }) };
      },
    };
    expect('generateStructured' in provider).toBe(false);

    const executor = new GatewayExecutor({
      retryPolicy: retryPolicy(3),
      fallbackPolicy: noFallback,
      resolveProvider: () => provider,
      outputGuardrails: [new SchemaValidatorGuardrail({ schema: SCHEMA })],
    });

    const result = await executor.executeWithGuardrails({ candidates: [CANDIDATE], prompt: PROMPT });

    expect(JSON.parse(result.response.content)).toEqual({ answer: 'yes' });
  });

  it('a plain provider\'s schema-violating response is denied, not silently passed through as plain text', async () => {
    const generate = vi.fn().mockResolvedValue({ content: JSON.stringify({ wrong: 'shape' }) });
    const executor = new GatewayExecutor({
      retryPolicy: retryPolicy(3),
      fallbackPolicy: noFallback,
      resolveProvider: () => ({ name: 'gemini', generate }),
      outputGuardrails: [new SchemaValidatorGuardrail({ schema: SCHEMA })],
    });

    await expect(
      executor.executeWithGuardrails({ candidates: [CANDIDATE], prompt: PROMPT })
    ).rejects.toBeInstanceOf(GuardrailDeniedError);
  });

  it('a schema-validation denial does not retry or fall back — the provider call already completed', async () => {
    const generate = vi.fn().mockResolvedValue({ content: 'not even json' });
    const nextCandidate = vi.fn();
    const shouldRetry = vi.fn();
    const executor = new GatewayExecutor({
      retryPolicy: { maxAttempts: 3, shouldRetry, nextDelayMs: () => 0 },
      fallbackPolicy: { nextCandidate },
      resolveProvider: () => ({ name: 'gemini', generate }),
      outputGuardrails: [new SchemaValidatorGuardrail({ schema: SCHEMA })],
    });

    await expect(
      executor.executeWithGuardrails({ candidates: [CANDIDATE, { providerType: 'openai', modelId: 'b' }], prompt: PROMPT })
    ).rejects.toBeInstanceOf(GuardrailDeniedError);
    expect(generate).toHaveBeenCalledTimes(1);
    expect(shouldRetry).not.toHaveBeenCalled();
    expect(nextCandidate).not.toHaveBeenCalled();
  });

  it('composes with SizeLimitGuardrail on the same output stage', async () => {
    const executor = new GatewayExecutor({
      retryPolicy: retryPolicy(3),
      fallbackPolicy: noFallback,
      resolveProvider: () => ({
        name: 'gemini',
        async generate() {
          return { content: JSON.stringify({ answer: 'yes' }) };
        },
      }),
      outputGuardrails: [new SizeLimitGuardrail({ maxTotalBytes: 1000 }), new SchemaValidatorGuardrail({ schema: SCHEMA })],
    });

    const result = await executor.executeWithGuardrails({ candidates: [CANDIDATE], prompt: PROMPT });

    expect(JSON.parse(result.response.content)).toEqual({ answer: 'yes' });
  });
});

/**
 * Routing-level regression: RoutingCapabilityRequirements.structuredOutput
 * (inherited from ModelCatalogFilter, unchanged since Milestone 3) already
 * excludes non-capable candidates with zero changes needed this milestone
 * — this is the "capability metadata must remain honest, rejected through
 * existing capability/routing mechanisms" requirement, satisfied entirely
 * by composition of already-shipped code.
 */
describe('routing rejects candidates that cannot satisfy a structured-output requirement', () => {
  it('excludes a catalog entry with structuredOutput: false when the request requires it', () => {
    const catalog = new ModelCatalog();
    catalog.register(makeCatalogEntry({ providerType: 'openai', modelId: 'no-structured', structuredOutput: false }));
    catalog.register(makeCatalogEntry({ providerType: 'gemini', modelId: 'structured', structuredOutput: true }));

    const result = new DefaultRoutingPolicy().selectCandidates(
      { capabilities: { structuredOutput: true } },
      catalog
    );

    expect(result).toEqual([{ providerType: 'gemini', modelId: 'structured' }]);
  });
});
