import type { Prompt, Provider, ProviderResponse } from '@aidex/core';
import {
  AbortedError,
  ProviderAuthenticationError,
  ProviderInvalidRequestError,
  ProviderRateLimitError,
  ProviderUnavailableError,
  UnsupportedContentError,
} from '@aidex/providers';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RoutingCandidate } from '../routing/types.js';
import { GatewayExhaustedError, NoCapableCandidateError } from './errors.js';
import { GatewayExecutor } from './GatewayExecutor.js';
import type { FallbackPolicy, RetryPolicy } from './types.js';

const CANDIDATE_A: RoutingCandidate = { providerType: 'gemini', modelId: 'a' };
const CANDIDATE_B: RoutingCandidate = { providerType: 'openai', modelId: 'b' };
const PROMPT: Prompt = { content: 'hello' };

/** maxAttempts as configured; retries only for retryable errors. */
function retryPolicy(maxAttempts: number): RetryPolicy {
  return {
    maxAttempts,
    shouldRetry: (error, attempt) => error.retryable && attempt < maxAttempts,
    nextDelayMs: () => 0,
  };
}

const noFallback: FallbackPolicy = { nextCandidate: () => undefined };
const nextInList: FallbackPolicy = { nextCandidate: (_f, remaining) => remaining[0] };

function makeProvider(name: string, generate: Provider['generate']): Provider {
  return { name, generate };
}

describe('GatewayExecutor', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('throws NoCapableCandidateError when given zero candidates', async () => {
    const executor = new GatewayExecutor({
      retryPolicy: retryPolicy(3),
      fallbackPolicy: noFallback,
      resolveProvider: () => makeProvider('unused', async () => ({ content: 'x' })),
    });

    await expect(executor.execute({ candidates: [], prompt: PROMPT })).rejects.toBeInstanceOf(
      NoCapableCandidateError
    );
  });

  it('returns the response on a first-try success', async () => {
    const response: ProviderResponse = { content: 'ok' };
    const executor = new GatewayExecutor({
      retryPolicy: retryPolicy(3),
      fallbackPolicy: noFallback,
      resolveProvider: () => makeProvider('gemini', async () => response),
    });

    const result = await executor.execute({ candidates: [CANDIDATE_A], prompt: PROMPT });

    expect(result).toBe(response);
  });

  it('resolves the provider for the first candidate and passes the prompt through', async () => {
    const resolveProvider = vi.fn().mockReturnValue(makeProvider('gemini', async (prompt) => ({ content: `echo:${prompt.content}` })));
    const executor = new GatewayExecutor({ retryPolicy: retryPolicy(3), fallbackPolicy: noFallback, resolveProvider });

    const result = await executor.execute({ candidates: [CANDIDATE_A], prompt: PROMPT });

    expect(resolveProvider).toHaveBeenCalledWith(CANDIDATE_A);
    expect(result.content).toBe('echo:hello');
  });

  it('retries the same candidate on a retryable error, without consulting the fallback policy', async () => {
    const resolveProvider = vi.fn();
    let calls = 0;
    resolveProvider.mockReturnValue(
      makeProvider('gemini', async () => {
        calls++;
        if (calls < 2) {
          throw new ProviderRateLimitError('gemini');
        }
        return { content: 'succeeded on retry' };
      })
    );
    const nextCandidate = vi.fn();
    const executor = new GatewayExecutor({
      retryPolicy: retryPolicy(3),
      fallbackPolicy: { nextCandidate },
      resolveProvider,
    });

    const result = await executor.execute({ candidates: [CANDIDATE_A, CANDIDATE_B], prompt: PROMPT });

    expect(result.content).toBe('succeeded on retry');
    expect(resolveProvider).toHaveBeenCalledTimes(2);
    expect(resolveProvider).toHaveBeenCalledWith(CANDIDATE_A);
    expect(nextCandidate).not.toHaveBeenCalled();
  });

  it('calls retryPolicy.shouldRetry/nextDelayMs with the correct attempt numbers', async () => {
    let calls = 0;
    const resolveProvider = () =>
      makeProvider('gemini', async () => {
        calls++;
        if (calls < 3) {
          throw new ProviderRateLimitError('gemini');
        }
        return { content: 'ok' };
      });
    const shouldRetry = vi.fn().mockReturnValue(true);
    const nextDelayMs = vi.fn().mockReturnValue(0);
    const executor = new GatewayExecutor({
      retryPolicy: { maxAttempts: 5, shouldRetry, nextDelayMs },
      fallbackPolicy: noFallback,
      resolveProvider,
    });

    await executor.execute({ candidates: [CANDIDATE_A], prompt: PROMPT });

    expect(shouldRetry.mock.calls.map(([, attempt]) => attempt)).toEqual([1, 2]);
    expect(nextDelayMs.mock.calls.map(([attempt]) => attempt)).toEqual([1, 2]);
  });

  it('falls back to the next candidate once retries are exhausted, resetting the attempt count', async () => {
    const failingA = makeProvider('gemini', async () => {
      throw new ProviderRateLimitError('gemini');
    });
    let bCalls = 0;
    const succeedingB = makeProvider('openai', async () => {
      bCalls++;
      if (bCalls < 2) {
        throw new ProviderRateLimitError('openai');
      }
      return { content: 'succeeded on B retry 2' };
    });
    const resolveProvider = (candidate: RoutingCandidate) => (candidate === CANDIDATE_A ? failingA : succeedingB);
    const executor = new GatewayExecutor({
      retryPolicy: retryPolicy(2),
      fallbackPolicy: nextInList,
      resolveProvider,
    });

    const result = await executor.execute({ candidates: [CANDIDATE_A, CANDIDATE_B], prompt: PROMPT });

    expect(result.content).toBe('succeeded on B retry 2');
  });

  it('throws GatewayExhaustedError with every attempt when every candidate is exhausted', async () => {
    const errorA = new ProviderUnavailableError('gemini');
    const errorB = new ProviderUnavailableError('openai');
    const resolveProvider = (candidate: RoutingCandidate) =>
      makeProvider(candidate.providerType, async () => {
        throw candidate === CANDIDATE_A ? errorA : errorB;
      });
    const executor = new GatewayExecutor({
      retryPolicy: retryPolicy(1),
      fallbackPolicy: nextInList,
      resolveProvider,
    });

    const promise = executor.execute({ candidates: [CANDIDATE_A, CANDIDATE_B], prompt: PROMPT });

    await expect(promise).rejects.toBeInstanceOf(GatewayExhaustedError);
    const error = (await promise.catch((e) => e)) as GatewayExhaustedError;
    expect(error.attempts).toEqual([
      { candidate: CANDIDATE_A, error: errorA },
      { candidate: CANDIDATE_B, error: errorB },
    ]);
  });

  it('stops immediately on ProviderAuthenticationError — never retries, never falls back', async () => {
    const authError = new ProviderAuthenticationError('gemini');
    const nextCandidate = vi.fn();
    const shouldRetry = vi.fn();
    const executor = new GatewayExecutor({
      retryPolicy: { maxAttempts: 3, shouldRetry, nextDelayMs: () => 0 },
      fallbackPolicy: { nextCandidate },
      resolveProvider: () =>
        makeProvider('gemini', async () => {
          throw authError;
        }),
    });

    const promise = executor.execute({ candidates: [CANDIDATE_A, CANDIDATE_B], prompt: PROMPT });

    await expect(promise).rejects.toBeInstanceOf(GatewayExhaustedError);
    const error = (await promise.catch((e) => e)) as GatewayExhaustedError;
    expect(error.attempts).toEqual([{ candidate: CANDIDATE_A, error: authError }]);
    expect(shouldRetry).not.toHaveBeenCalled();
    expect(nextCandidate).not.toHaveBeenCalled();
  });

  it('stops immediately on ProviderInvalidRequestError — never retries, never falls back', async () => {
    const invalidError = new ProviderInvalidRequestError('gemini');
    const nextCandidate = vi.fn();
    const executor = new GatewayExecutor({
      retryPolicy: retryPolicy(3),
      fallbackPolicy: { nextCandidate },
      resolveProvider: () =>
        makeProvider('gemini', async () => {
          throw invalidError;
        }),
    });

    await expect(
      executor.execute({ candidates: [CANDIDATE_A, CANDIDATE_B], prompt: PROMPT })
    ).rejects.toBeInstanceOf(GatewayExhaustedError);
    expect(nextCandidate).not.toHaveBeenCalled();
  });

  it('a non-retryable but fallback-eligible error (UnsupportedContentError) skips retry and falls back', async () => {
    const contentError = new UnsupportedContentError('gemini', 'video not supported');
    const shouldRetry = vi.fn().mockReturnValue(false);
    const resolveProvider = (candidate: RoutingCandidate) =>
      candidate === CANDIDATE_A
        ? makeProvider('gemini', async () => {
            throw contentError;
          })
        : makeProvider('openai', async () => ({ content: 'B handled it' }));
    const executor = new GatewayExecutor({
      retryPolicy: { maxAttempts: 3, shouldRetry, nextDelayMs: () => 0 },
      fallbackPolicy: nextInList,
      resolveProvider,
    });

    const result = await executor.execute({ candidates: [CANDIDATE_A, CANDIDATE_B], prompt: PROMPT });

    expect(result.content).toBe('B handled it');
    expect(shouldRetry).toHaveBeenCalledTimes(1);
  });

  it('rethrows AbortedError as-is — no retry, no fallback, no GatewayExhaustedError wrapping', async () => {
    const abortError = new AbortedError();
    const nextCandidate = vi.fn();
    const shouldRetry = vi.fn();
    const executor = new GatewayExecutor({
      retryPolicy: { maxAttempts: 3, shouldRetry, nextDelayMs: () => 0 },
      fallbackPolicy: { nextCandidate },
      resolveProvider: () =>
        makeProvider('gemini', async () => {
          throw abortError;
        }),
    });

    await expect(
      executor.execute({ candidates: [CANDIDATE_A, CANDIDATE_B], prompt: PROMPT })
    ).rejects.toBe(abortError);
    expect(shouldRetry).not.toHaveBeenCalled();
    expect(nextCandidate).not.toHaveBeenCalled();
  });

  it('rethrows an unclassified (non-ProviderError) exception as-is, without retry or fallback', async () => {
    const bug = new TypeError('something broke');
    const nextCandidate = vi.fn();
    const executor = new GatewayExecutor({
      retryPolicy: retryPolicy(3),
      fallbackPolicy: { nextCandidate },
      resolveProvider: () =>
        makeProvider('gemini', async () => {
          throw bug;
        }),
    });

    await expect(
      executor.execute({ candidates: [CANDIDATE_A], prompt: PROMPT })
    ).rejects.toBe(bug);
    expect(nextCandidate).not.toHaveBeenCalled();
  });

  it('enforces an overall timeout spanning multiple attempts, not one per attempt', async () => {
    vi.useFakeTimers();
    const executor = new GatewayExecutor({
      retryPolicy: retryPolicy(10),
      fallbackPolicy: noFallback,
      resolveProvider: () =>
        makeProvider('gemini', (_prompt, options) => {
          // Never resolves on its own — only the executor's own signal can end this.
          return new Promise((_resolve, reject) => {
            options?.signal?.addEventListener('abort', () => reject(new AbortedError()));
          });
        }),
    });

    const promise = executor.execute({
      candidates: [CANDIDATE_A],
      prompt: PROMPT,
      options: { timeout: 1000 },
    });
    const assertion = expect(promise).rejects.toBeInstanceOf(AbortedError);

    await vi.advanceTimersByTimeAsync(1000);
    await assertion;
  });

  it('passes a merged signal to generate() and strips the per-call timeout so it is not duplicated', async () => {
    let seenOptions: Parameters<Provider['generate']>[1];
    const executor = new GatewayExecutor({
      retryPolicy: retryPolicy(3),
      fallbackPolicy: noFallback,
      resolveProvider: () =>
        makeProvider('gemini', async (_prompt, options) => {
          seenOptions = options;
          return { content: 'ok' };
        }),
    });

    await executor.execute({ candidates: [CANDIDATE_A], prompt: PROMPT, options: { timeout: 5000 } });

    expect(seenOptions?.timeout).toBeUndefined();
    expect(seenOptions?.signal).toBeInstanceOf(AbortSignal);
  });
});
