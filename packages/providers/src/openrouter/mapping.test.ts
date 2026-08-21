import { describe, expect, it } from 'vitest';
import { UnsupportedContentError } from '../shared/errors.js';
import { fromOpenRouterResponse, toOpenRouterRequest } from './mapping.js';
import type { OpenRouterResponseBody } from './mapping.js';

describe('toOpenRouterRequest', () => {
  it('maps prompt.content into a user message and spreads the routing fields', () => {
    const request = toOpenRouterRequest({ content: 'hello' }, { model: 'openrouter/auto' });
    expect(request).toEqual({
      model: 'openrouter/auto',
      messages: [{ role: 'user', content: 'hello' }],
    });
  });

  it('includes models/provider fields when present on routingFields', () => {
    const request = toOpenRouterRequest(
      { content: 'hi' },
      {
        model: 'openai/gpt-5-nano',
        models: ['openai/gpt-5-nano', 'anthropic/claude-haiku-4.5'],
        provider: { order: ['openai'], allow_fallbacks: true },
      }
    );
    expect(request).toMatchObject({
      models: ['openai/gpt-5-nano', 'anthropic/claude-haiku-4.5'],
      provider: { order: ['openai'], allow_fallbacks: true },
    });
  });

  it('throws UnsupportedContentError for multimodal ContentPart[] content', () => {
    expect(() =>
      toOpenRouterRequest(
        { content: [{ type: 'image', source: { kind: 'inline', data: 'AAAA' }, mimeType: 'image/png' }] },
        { model: 'openrouter/auto' }
      )
    ).toThrow(UnsupportedContentError);
  });
});

describe('fromOpenRouterResponse', () => {
  const baseResponse: OpenRouterResponseBody = {
    id: 'gen-1',
    model: 'anthropic/claude-3.5-sonnet',
    choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content: 'hi back' } }],
  } as unknown as OpenRouterResponseBody;

  it('maps content and sets requestedModel/actualModel from the response model field', () => {
    const response = fromOpenRouterResponse(baseResponse, { content: 'hi' }, 'openrouter', 'openrouter/auto', 'auto');
    expect(response.content).toBe('hi back');
    expect(response.metadata).toMatchObject({
      provider: 'openrouter',
      requestedModel: 'openrouter/auto',
      actualModel: 'anthropic/claude-3.5-sonnet',
      routingMode: 'auto',
    });
  });

  it('leaves actualProvider undefined when openrouter_metadata is absent', () => {
    const response = fromOpenRouterResponse(baseResponse, { content: 'hi' }, 'openrouter', 'openrouter/auto', 'auto');
    expect(response.metadata?.actualProvider).toBeUndefined();
  });

  it('extracts actualProvider from the selected:true endpoint when openrouter_metadata is present', () => {
    const withMetadata: OpenRouterResponseBody = {
      ...baseResponse,
      openrouter_metadata: {
        requested: 'openrouter/auto',
        strategy: 'auto',
        attempt: 1,
        endpoints: {
          total: 2,
          available: [
            { provider: 'OpenAI', model: 'openai/gpt-5-nano', selected: false },
            { provider: 'Anthropic', model: 'anthropic/claude-3.5-sonnet', selected: true },
          ],
        },
      },
    } as unknown as OpenRouterResponseBody;

    const response = fromOpenRouterResponse(withMetadata, { content: 'hi' }, 'openrouter', 'openrouter/auto', 'auto');
    expect(response.metadata?.actualProvider).toBe('Anthropic');
  });

  it('maps usage token fields when present', () => {
    const withUsage: OpenRouterResponseBody = {
      ...baseResponse,
      usage: { prompt_tokens: 5, completion_tokens: 7, total_tokens: 12 },
    } as unknown as OpenRouterResponseBody;
    const response = fromOpenRouterResponse(withUsage, { content: 'hi' }, 'openrouter', 'openrouter/auto', 'auto');
    expect(response.metadata?.usage).toEqual({ inputTokens: 5, outputTokens: 7, totalTokens: 12 });
  });

  it('exposes gateway-reported cost separately when present, and leaves it undefined when absent', () => {
    const withCost: OpenRouterResponseBody = {
      ...baseResponse,
      usage: { prompt_tokens: 5, completion_tokens: 7, total_tokens: 12, cost: 0.0012 },
    } as unknown as OpenRouterResponseBody;
    const withCostResult = fromOpenRouterResponse(withCost, { content: 'hi' }, 'openrouter', 'openrouter/auto', 'auto');
    expect(withCostResult.gatewayCost).toBe(0.0012);

    const withoutCostResult = fromOpenRouterResponse(baseResponse, { content: 'hi' }, 'openrouter', 'openrouter/auto', 'auto');
    expect(withoutCostResult.gatewayCost).toBeUndefined();
  });

  it('populates raw with the full native SDK response', () => {
    const response = fromOpenRouterResponse(baseResponse, { content: 'hi' }, 'openrouter', 'openrouter/auto', 'auto');
    expect(response.raw).toBe(baseResponse);
  });
});
