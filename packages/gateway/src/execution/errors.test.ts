import { AidexError } from '@aidex/core';
import { ProviderRateLimitError, ProviderUnavailableError } from '@aidex/providers';
import { describe, expect, it } from 'vitest';
import type { RoutingCandidate } from '../routing/types.js';
import { GatewayExhaustedError, NoCapableCandidateError } from './errors.js';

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
