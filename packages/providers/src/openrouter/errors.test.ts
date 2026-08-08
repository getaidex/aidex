import { describe, expect, it } from 'vitest';
import OpenAI from 'openai';
import { translateOpenRouterError } from './errors.js';
import {
  ProviderAuthenticationError,
  ProviderError,
  ProviderInvalidRequestError,
  ProviderRateLimitError,
  ProviderUnavailableError,
} from '../shared/errors.js';

function apiError(status: number, message: string): OpenAI.APIError {
  return new OpenAI.APIError(status, { message }, message, undefined);
}

describe('translateOpenRouterError', () => {
  it('maps 401 to ProviderAuthenticationError', () => {
    expect(translateOpenRouterError(apiError(401, 'bad key'), 'openrouter')).toBeInstanceOf(
      ProviderAuthenticationError
    );
  });

  it('maps 429 to ProviderRateLimitError', () => {
    expect(translateOpenRouterError(apiError(429, 'slow down'), 'openrouter')).toBeInstanceOf(
      ProviderRateLimitError
    );
  });

  it('maps 400 to ProviderInvalidRequestError', () => {
    expect(translateOpenRouterError(apiError(400, 'bad request'), 'openrouter')).toBeInstanceOf(
      ProviderInvalidRequestError
    );
  });

  it('maps 500+ to ProviderUnavailableError', () => {
    expect(translateOpenRouterError(apiError(502, 'no route'), 'openrouter')).toBeInstanceOf(
      ProviderUnavailableError
    );
  });

  it('wraps a non-APIError (network) failure as a generic ProviderError, never left raw', () => {
    const networkError = new TypeError('fetch failed');
    const error = translateOpenRouterError(networkError, 'openrouter');
    expect(error).toBeInstanceOf(ProviderError);
    expect(error).not.toBe(networkError);
  });

  it('never echoes a thrown non-Error value into the message', () => {
    const error = translateOpenRouterError('SECRET_SHOULD_NEVER_APPEAR', 'openrouter');
    expect(error.message).not.toContain('SECRET_SHOULD_NEVER_APPEAR');
  });
});
