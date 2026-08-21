import { describe, expect, it } from 'vitest';
import { AidexError } from '@aidex/core';
import { ProviderError } from '../shared/errors.js';
import { ToolCallArgumentsParseError } from './errors.js';

describe('ToolCallArgumentsParseError', () => {
  it('is a ProviderError and an AidexError, non-retryable, carrying the tool name and provider', () => {
    const cause = new SyntaxError('Unexpected token');
    const error = new ToolCallArgumentsParseError('openai', 'get_weather', cause);

    expect(error).toBeInstanceOf(ProviderError);
    expect(error).toBeInstanceOf(AidexError);
    expect(error.name).toBe('ToolCallArgumentsParseError');
    expect(error.provider).toBe('openai');
    expect(error.toolName).toBe('get_weather');
    expect(error.cause).toBe(cause);
    expect(error.retryable).toBe(false);
    expect(error.message).toBe('openai: tool call "get_weather" returned arguments that are not valid JSON');
  });

  it('never embeds the raw malformed arguments string in the message', () => {
    const error = new ToolCallArgumentsParseError('openai', 'get_weather', new SyntaxError('bad json'));
    expect(error.message).not.toContain('{');
  });
});
