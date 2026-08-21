import { describe, expect, it } from 'vitest';
import { AidexError } from '@aidex/core';
import {
  ProviderAuthenticationError,
  ProviderError,
  ProviderInvalidRequestError,
  ProviderRateLimitError,
  ProviderUnavailableError,
  UnsupportedContentError,
} from './errors.js';

describe('ProviderError', () => {
  it('carries the provider name, an optional cause, and a plain message', () => {
    const cause = new Error('root cause');
    const error = new ProviderError('gemini: something went wrong', 'gemini', cause);

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(AidexError);
    expect(error.name).toBe('ProviderError');
    expect(error.provider).toBe('gemini');
    expect(error.cause).toBe(cause);
    expect(error.message).toBe('gemini: something went wrong');
  });

  it('works without a cause', () => {
    const error = new ProviderError('gemini: oops', 'gemini');
    expect(error.cause).toBeUndefined();
  });

  it('defaults retryable to false when not specified — an unclassified error is not assumed safe to retry', () => {
    const error = new ProviderError('gemini: unknown error', 'gemini');
    expect(error.retryable).toBe(false);
  });

  it('accepts an explicit retryable value', () => {
    const error = new ProviderError('gemini: transient glitch', 'gemini', undefined, true);
    expect(error.retryable).toBe(true);
  });
});

describe.each([
  [ProviderAuthenticationError, 'ProviderAuthenticationError', 'authentication failed', false],
  [ProviderRateLimitError, 'ProviderRateLimitError', 'rate limit exceeded', true],
  [ProviderInvalidRequestError, 'ProviderInvalidRequestError', 'invalid request', false],
  [ProviderUnavailableError, 'ProviderUnavailableError', 'temporarily unavailable', true],
] as const)('%s', (ErrorClass, expectedName, expectedMessageFragment, expectedRetryable) => {
  it(`is a ProviderError and an AidexError with name "${expectedName}"`, () => {
    const error = new ErrorClass('gemini');

    expect(error).toBeInstanceOf(ProviderError);
    expect(error).toBeInstanceOf(AidexError);
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe(expectedName);
    expect(error.provider).toBe('gemini');
    expect(error.message).toContain(expectedMessageFragment);
  });

  it('carries the original error as cause', () => {
    const cause = new Error('vendor said no');
    const error = new ErrorClass('gemini', cause);

    expect(error.cause).toBe(cause);
  });

  it(`has a fixed retryable value of ${expectedRetryable}, not configurable per instance`, () => {
    const error = new ErrorClass('gemini');
    expect(error.retryable).toBe(expectedRetryable);
  });
});

describe('UnsupportedContentError', () => {
  it('is a ProviderError and an AidexError carrying the provider and a detail-specific message', () => {
    const error = new UnsupportedContentError('gemini', '"video" content is not supported yet');

    expect(error).toBeInstanceOf(ProviderError);
    expect(error).toBeInstanceOf(AidexError);
    expect(error.name).toBe('UnsupportedContentError');
    expect(error.provider).toBe('gemini');
    expect(error.message).toBe('gemini: unsupported content — "video" content is not supported yet');
  });

  it('carries the original error as cause', () => {
    const cause = new Error('vendor rejected the payload');
    const error = new UnsupportedContentError('openai', 'file content must be inline', cause);

    expect(error.cause).toBe(cause);
  });

  it('is never retryable — retrying the identical request cannot fix a content-shape mismatch', () => {
    const error = new UnsupportedContentError('openai', 'file content must be inline');
    expect(error.retryable).toBe(false);
  });
});
