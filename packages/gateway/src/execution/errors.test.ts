import { AidexError } from '@aidex/core';
import { ProviderError, ProviderRateLimitError, ProviderUnavailableError } from '@aidex/providers';
import { describe, expect, it } from 'vitest';
import type { RoutingCandidate } from '../routing/types.js';
import { GatewayExhaustedError, GuardrailDeniedError, NoCapableCandidateError } from './errors.js';

const A: RoutingCandidate = { providerType: 'gemini', modelId: 'a' };
const B: RoutingCandidate = { providerType: 'openai', modelId: 'b' };

describe('NoCapableCandidateError', () => {
  it('is an AidexError with a descriptive message', () => {
    const error = new NoCapableCandidateError();

    expect(error).toBeInstanceOf(AidexError);
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('NoCapableCandidateError');
    expect(error.message).toContain('No routing candidates');
  });
});

describe('GatewayExhaustedError', () => {
  it('is an AidexError carrying every attempt in order, preserving original error context', () => {
    const errorA = new ProviderRateLimitError('gemini');
    const errorB = new ProviderUnavailableError('openai');
    const attempts = [
      { candidate: A, error: errorA },
      { candidate: B, error: errorB },
    ];

    const error = new GatewayExhaustedError(attempts);

    expect(error).toBeInstanceOf(AidexError);
    expect(error.name).toBe('GatewayExhaustedError');
    expect(error.attempts).toEqual(attempts);
    expect(error.attempts[0]?.error).toBe(errorA);
    expect(error.attempts[1]?.error).toBe(errorB);
  });

  it('pluralizes the attempt count in its message', () => {
    const one = new GatewayExhaustedError([{ candidate: A, error: new ProviderRateLimitError('gemini') }]);
    const two = new GatewayExhaustedError([
      { candidate: A, error: new ProviderRateLimitError('gemini') },
      { candidate: B, error: new ProviderUnavailableError('openai') },
    ]);

    expect(one.message).toContain('1 attempt)');
    expect(two.message).toContain('2 attempts)');
  });

  it('carries an empty attempts array without throwing', () => {
    const error = new GatewayExhaustedError([]);
    expect(error.attempts).toEqual([]);
  });
});

describe('GuardrailDeniedError', () => {
  it('is an AidexError carrying the guardrail\'s reason and code', () => {
    const error = new GuardrailDeniedError('content is too large', 'content_too_large');

    expect(error).toBeInstanceOf(AidexError);
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('GuardrailDeniedError');
    expect(error.reason).toBe('content is too large');
    expect(error.code).toBe('content_too_large');
    expect(error.message).toContain('content is too large');
  });

  it('works without a code', () => {
    const error = new GuardrailDeniedError('denied for an unspecified reason');
    expect(error.code).toBeUndefined();
  });

  it('is never a ProviderError — a guardrail denial must not be misclassified as a retryable provider failure', () => {
    const error = new GuardrailDeniedError('denied');
    expect(error).not.toBeInstanceOf(ProviderError);
    expect((error as unknown as { retryable?: boolean }).retryable).toBeUndefined();
  });
});
