import { describe, expect, it } from 'vitest';
import OpenAI from 'openai';
import { translateOpenAIError } from './errors.js';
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

describe('translateOpenAIError', () => {
  it('maps 401 to ProviderAuthenticationError', () => {
    expect(translateOpenAIError(apiError(401, 'bad key'), 'openai')).toBeInstanceOf(
      ProviderAuthenticationError
    );
  });

  it('maps 403 to ProviderAuthenticationError', () => {
    expect(translateOpenAIError(apiError(403, 'forbidden'), 'openai')).toBeInstanceOf(
      ProviderAuthenticationError
    );
  });

  it('maps 429 to ProviderRateLimitError', () => {
    expect(translateOpenAIError(apiError(429, 'slow down'), 'openai')).toBeInstanceOf(
      ProviderRateLimitError
    );
  });

  it('maps 400 to ProviderInvalidRequestError', () => {
    expect(translateOpenAIError(apiError(400, 'bad request'), 'openai')).toBeInstanceOf(
      ProviderInvalidRequestError
    );
  });

  it('maps 500+ to ProviderUnavailableError', () => {
    expect(translateOpenAIError(apiError(503, 'down'), 'openai')).toBeInstanceOf(
      ProviderUnavailableError
    );
  });

  it('wraps an unrecognized status as a generic ProviderError carrying the status', () => {
    const error = translateOpenAIError(apiError(418, "teapot"), 'openai');
    expect(error).toBeInstanceOf(ProviderError);
    expect(error.message).toContain('418');
  });

  it('wraps a non-APIError (network) failure as a generic ProviderError, never left raw', () => {
    const networkError = new TypeError('fetch failed');
    const error = translateOpenAIError(networkError, 'openai');
    expect(error).toBeInstanceOf(ProviderError);
    expect(error).not.toBe(networkError);
    expect(error.cause).toBe(networkError);
  });

  it('never includes the original error message text about credentials verbatim from a thrown non-Error value', () => {
    const error = translateOpenAIError('SECRET_SHOULD_NEVER_APPEAR', 'openai');
    expect(error.message).not.toContain('SECRET_SHOULD_NEVER_APPEAR');
  });
});
