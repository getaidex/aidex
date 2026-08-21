import type { ProviderResponse } from '@aidex/core';
import {
  AbortedError,
  ProviderAuthenticationError,
  ProviderError,
  ProviderInvalidRequestError,
  TimeoutError,
} from '@aidex/providers';
import type { RoutingCandidate } from '../routing/types.js';
import { GatewayExhaustedError, NoCapableCandidateError } from './errors.js';
import type { GatewayExecuteParams, GatewayExecutorAttempt, GatewayExecutorConfig } from './types.js';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * An auth failure on one connection says nothing about another connection's
 * credentials, and an invalid request will be invalid against every
 * candidate — retrying or falling back on either would just spend money to
 * fail again. Every other ProviderError (rate limit, unavailable,
 * unsupported content, etc.) is fallback-eligible.
 */
function isFallbackEligible(error: ProviderError): boolean {
  return !(error instanceof ProviderAuthenticationError || error instanceof ProviderInvalidRequestError);
}

/**
 * Combines the caller's own AbortSignal (if any) with a timer for
 * options.timeout into one signal that fires once for the *whole* loop —
 * not reset per attempt/retry/fallback candidate. Mirrors
 * @aidex/providers' withTimeoutSignal, reimplemented locally since that
 * package exports only the AbortedError/TimeoutError classes, not the
 * helper functions.
 */
function createLoopSignal(
  callerSignal: AbortSignal | undefined,
  timeoutMs: number | undefined
): { readonly signal: AbortSignal | undefined; readonly cleanup: () => void } {
  if (timeoutMs === undefined) {
    return { signal: callerSignal, cleanup: () => {} };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new TimeoutError(timeoutMs)), timeoutMs);
  const onCallerAbort = (): void => {
    clearTimeout(timer);
    controller.abort(callerSignal?.reason);
  };
  callerSignal?.addEventListener('abort', onCallerAbort);

  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      callerSignal?.removeEventListener('abort', onCallerAbort);
    },
  };
}

/**
 * Races `promise` against `signal` so the loop stops the moment the signal
 * fires, even if the resolved Provider itself doesn't honor AbortSignal —
 * resolveProvider is caller-supplied and may return any implementation.
 * Mirrors @aidex/providers' rejectOnAbort for the same reason
 * createLoopSignal mirrors withTimeoutSignal: not exported for reuse.
 */
function raceAgainstSignal<T>(promise: Promise<T>, signal: AbortSignal | undefined): Promise<T> {
  if (!signal) {
    return promise;
  }
  if (signal.aborted) {
    return Promise.reject(signal.reason instanceof TimeoutError ? signal.reason : new AbortedError());
  }

  return new Promise<T>((resolve, reject) => {
    const onAbort = (): void => reject(signal.reason instanceof TimeoutError ? signal.reason : new AbortedError());
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (error: unknown) => {
        signal.removeEventListener('abort', onAbort);
        reject(error);
      }
    );
  });
}

/**
 * Dispatches a request against ranked RoutingCandidates: retries the same
 * candidate per RetryPolicy, falls back to the next candidate per
 * FallbackPolicy once retries are exhausted or the error is fallback-
 * eligible, and stops immediately (no retry, no fallback) on an
 * auth/invalid-request error or on cancellation. Never resolves a
 * candidate to a connection itself — see GatewayExecutorConfig.resolveProvider.
 */
export class GatewayExecutor {
  constructor(private readonly config: GatewayExecutorConfig) {}

  async execute(params: GatewayExecuteParams): Promise<ProviderResponse> {
    if (params.candidates.length === 0) {
      throw new NoCapableCandidateError();
    }

    const { signal, cleanup } = createLoopSignal(params.options?.signal, params.options?.timeout);

    try {
      return await this.runLoop(params, signal);
    } finally {
      cleanup();
    }
  }

  private async runLoop(params: GatewayExecuteParams, signal: AbortSignal | undefined): Promise<ProviderResponse> {
    const attempts: GatewayExecutorAttempt[] = [];
    let remaining = [...params.candidates];
    let candidate = remaining.shift() as RoutingCandidate;
    let attemptNumber = 0;

    for (;;) {
      attemptNumber++;
      const provider = this.config.resolveProvider(candidate);
      const callOptions = { ...params.options, signal, timeout: undefined };

      try {
        return await raceAgainstSignal(provider.generate(params.prompt, callOptions), signal);
      } catch (error) {
        if (error instanceof AbortedError) {
          throw error;
        }
        if (!(error instanceof ProviderError)) {
          throw error;
        }

        attempts.push({ candidate, error });

        if (!isFallbackEligible(error)) {
          throw new GatewayExhaustedError(attempts);
        }

        if (this.config.retryPolicy.shouldRetry(error, attemptNumber)) {
          await sleep(this.config.retryPolicy.nextDelayMs(attemptNumber));
          continue;
        }

        const next = this.config.fallbackPolicy.nextCandidate(candidate, remaining, error);
        if (!next) {
          throw new GatewayExhaustedError(attempts);
        }
        remaining = remaining.filter((c) => c !== next);
        candidate = next;
        attemptNumber = 0;
      }
    }
  }
}
