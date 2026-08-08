import { describe, expect, it } from 'vitest';
import { resolveRouting } from './resolveRouting.js';

describe('resolveRouting', () => {
  it('uses explicit routing config as canonical, ignoring model entirely', () => {
    const result = resolveRouting({ model: 'openrouter/auto', routing: { mode: 'specific' } });
    expect(result).toEqual({ mode: 'specific' });
  });

  it('derives auto mode from model === "openrouter/auto" when routing is omitted', () => {
    expect(resolveRouting({ model: 'openrouter/auto' })).toEqual({ mode: 'auto' });
  });

  it('derives free mode from a model ending in ":free" when routing is omitted', () => {
    expect(resolveRouting({ model: 'meta-llama/llama-3.1-8b-instruct:free' })).toEqual({
      mode: 'free',
    });
  });

  it('derives specific mode from any other configured model', () => {
    expect(resolveRouting({ model: 'anthropic/claude-3.5-sonnet' })).toEqual({ mode: 'specific' });
  });

  it('defaults to auto when neither model nor routing is configured', () => {
    expect(resolveRouting({})).toEqual({ mode: 'auto' });
  });

  it('preserves the models list on an explicit fallback routing config', () => {
    const result = resolveRouting({
      routing: { mode: 'fallback', models: ['openai/gpt-5-nano', 'anthropic/claude-haiku-4.5'] },
    });
    expect(result).toEqual({
      mode: 'fallback',
      models: ['openai/gpt-5-nano', 'anthropic/claude-haiku-4.5'],
    });
  });
});
