import { describe, expect, it } from 'vitest';
import { fromClaudeResponse, toClaudeRequest } from './mapping.js';
import type Anthropic from '@anthropic-ai/sdk';

describe('toClaudeRequest', () => {
  it('maps prompt.content into a single user message with model and max_tokens', () => {
    const request = toClaudeRequest({ content: 'hello there' }, 'claude-haiku-4-5-20251001', 1024);
    expect(request).toEqual({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 1024,
      messages: [{ role: 'user', content: 'hello there' }],
    });
  });
});

describe('fromClaudeResponse', () => {
  const baseResponse = {
    id: 'msg_1',
    model: 'claude-haiku-4-5-20251001',
    stop_reason: 'end_turn',
    content: [{ type: 'text', text: 'hi back' }],
  } as unknown as Anthropic.Message;

  it('maps the first text content block onto ProviderResponse.content', () => {
    const response = fromClaudeResponse(baseResponse, { content: 'hi' }, 'claude', 'claude-haiku-4-5-20251001');
    expect(response.content).toBe('hi back');
  });

  it('falls back to an empty string when there is no text block', () => {
    const empty = { ...baseResponse, content: [] } as unknown as Anthropic.Message;
    const response = fromClaudeResponse(empty, { content: 'hi' }, 'claude', 'claude-haiku-4-5-20251001');
    expect(response.content).toBe('');
  });

  it('sets model/requestedModel/actualModel/finishReason and preserves prompt.metadata', () => {
    const response = fromClaudeResponse(
      baseResponse,
      { content: 'hi', metadata: { traceId: 'abc' } },
      'claude',
      'claude-haiku-4-5-20251001'
    );
    expect(response.metadata).toMatchObject({
      traceId: 'abc',
      provider: 'claude',
      model: 'claude-haiku-4-5-20251001',
      requestedModel: 'claude-haiku-4-5-20251001',
      actualModel: 'claude-haiku-4-5-20251001',
      finishReason: 'end_turn',
    });
  });

  it('maps usage as input_tokens/output_tokens summed into totalTokens', () => {
    const withUsage = {
      ...baseResponse,
      usage: { input_tokens: 5, output_tokens: 7 },
    } as unknown as Anthropic.Message;
    const response = fromClaudeResponse(withUsage, { content: 'hi' }, 'claude', 'claude-haiku-4-5-20251001');
    expect(response.metadata?.usage).toEqual({ inputTokens: 5, outputTokens: 7, totalTokens: 12 });
  });

  it('populates raw with the full native SDK response', () => {
    const response = fromClaudeResponse(baseResponse, { content: 'hi' }, 'claude', 'claude-haiku-4-5-20251001');
    expect(response.raw).toBe(baseResponse);
  });
});
