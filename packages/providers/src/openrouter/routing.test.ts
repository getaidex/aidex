import { describe, expect, it } from 'vitest';
import { InvalidRoutingConfigError, toOpenRouterRoutingFields } from './routing.js';

describe('toOpenRouterRoutingFields', () => {
  it('maps auto mode to the literal "openrouter/auto" model', () => {
    expect(toOpenRouterRoutingFields({ mode: 'auto' }, undefined, undefined, 'openrouter')).toEqual({
      model: 'openrouter/auto',
    });
  });

  it('maps specific mode to the configured model', () => {
    expect(
      toOpenRouterRoutingFields({ mode: 'specific' }, 'anthropic/claude-3.5-sonnet', undefined, 'openrouter')
    ).toEqual({ model: 'anthropic/claude-3.5-sonnet' });
  });

  it('throws InvalidRoutingConfigError for specific mode with no model configured', () => {
    expect(() => toOpenRouterRoutingFields({ mode: 'specific' }, undefined, undefined, 'openrouter')).toThrow(
      InvalidRoutingConfigError
    );
  });

  it('maps free mode to the configured :free model', () => {
    expect(
      toOpenRouterRoutingFields(
        { mode: 'free' },
        'meta-llama/llama-3.1-8b-instruct:free',
        undefined,
        'openrouter'
      )
    ).toEqual({ model: 'meta-llama/llama-3.1-8b-instruct:free' });
  });

  it('throws InvalidRoutingConfigError for free mode with no model configured', () => {
    expect(() => toOpenRouterRoutingFields({ mode: 'free' }, undefined, undefined, 'openrouter')).toThrow(
      InvalidRoutingConfigError
    );
  });

  it('throws InvalidRoutingConfigError for free mode when the configured model lacks the ":free" suffix', () => {
    expect(() =>
      toOpenRouterRoutingFields({ mode: 'free' }, 'openai/gpt-4o', undefined, 'openrouter')
    ).toThrow(InvalidRoutingConfigError);
  });

  it('maps fallback mode to models[] with model set to the first entry', () => {
    const result = toOpenRouterRoutingFields(
      { mode: 'fallback', models: ['openai/gpt-5-nano', 'anthropic/claude-haiku-4.5'] },
      undefined,
      undefined,
      'openrouter'
    );
    expect(result).toEqual({
      model: 'openai/gpt-5-nano',
      models: ['openai/gpt-5-nano', 'anthropic/claude-haiku-4.5'],
    });
  });

  it('throws InvalidRoutingConfigError for fallback mode with an empty models array', () => {
    expect(() =>
      toOpenRouterRoutingFields({ mode: 'fallback', models: [] }, undefined, undefined, 'openrouter')
    ).toThrow(InvalidRoutingConfigError);
  });

  it('maps providerPreferences onto provider.order/allow_fallbacks', () => {
    const result = toOpenRouterRoutingFields(
      { mode: 'specific' },
      'openai/gpt-5-nano',
      { order: ['openai', 'azure'], allowFallbacks: false },
      'openrouter'
    );
    expect(result.provider).toEqual({ order: ['openai', 'azure'], allow_fallbacks: false });
  });

  it('omits provider entirely when no providerPreferences are configured', () => {
    const result = toOpenRouterRoutingFields({ mode: 'auto' }, undefined, undefined, 'openrouter');
    expect(result.provider).toBeUndefined();
  });
});
