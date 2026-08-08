import { describe, expect, it } from 'vitest';
import Anthropic from '@anthropic-ai/sdk';
import { translateClaudeError } from './errors.js';
import {
  ProviderAuthenticationError,
  ProviderError,
  ProviderInvalidRequestError,
  ProviderRateLimitError,
  ProviderUnavailableError,
} from '../shared/errors.js';

function apiError(status: number, message: string): Anthropic.APIError {
  return new Anthropic.APIError(status, { message }, message, undefined);
}

describe('translateClaudeError', () => {
  it('maps 401 to ProviderAuthenticationError', () => {
    expect(translateClaudeError(apiError(401, 'bad key'), 'claude')).toBeInstanceOf(
      ProviderAuthenticationError
    );
  });

  it('maps 403 to ProviderAuthenticationError', () => {
    expect(translateClaudeError(apiError(403, 'forbidden'), 'claude')).toBeInstanceOf(
      ProviderAuthenticationError
    );
  });

  it('maps 429 to ProviderRateLimitError', () => {
    expect(translateClaudeError(apiError(429, 'slow down'), 'claude')).toBeInstanceOf(
      ProviderRateLimitError
    );
  });

  it('maps 400 to ProviderInvalidRequestError', () => {
    expect(translateClaudeError(apiError(400, 'bad request'), 'claude')).toBeInstanceOf(
      ProviderInvalidRequestError
    );
  });

  it('maps 500+ to ProviderUnavailableError', () => {
    expect(translateClaudeError(apiError(529, 'overloaded'), 'claude')).toBeInstanceOf(
      ProviderUnavailableError
    );
  });

  it('wraps a non-APIError (network) failure as a generic ProviderError, never left raw', () => {
    const networkError = new TypeError('fetch failed');
    const error = translateClaudeError(networkError, 'claude');
    expect(error).toBeInstanceOf(ProviderError);
    expect(error).not.toBe(networkError);
    expect(error.cause).toBe(networkError);
  });

  it('never echoes a thrown non-Error value into the message', () => {
    const error = translateClaudeError('SECRET_SHOULD_NEVER_APPEAR', 'claude');
    expect(error.message).not.toContain('SECRET_SHOULD_NEVER_APPEAR');
  });
});
