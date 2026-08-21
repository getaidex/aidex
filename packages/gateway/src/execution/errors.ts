import { AidexError } from '@aidex/core';
import type { GatewayExecutorAttempt } from './types.js';

/** Thrown when GatewayExecutor.execute() is given zero candidates to try. */
export class NoCapableCandidateError extends AidexError {
  constructor() {
    super('No routing candidates were provided to execute against');
    this.name = 'NoCapableCandidateError';
    Object.setPrototypeOf(this, NoCapableCandidateError.prototype);
  }
}

/**
 * Thrown when every candidate has been tried (retries exhausted, no
 * fallback candidate remains) or a fallback-ineligible error stopped the
 * loop immediately. `attempts` preserves every original ProviderError in
 * order — never discarded, never collapsed to only the last failure.
 */
export class GatewayExhaustedError extends AidexError {
  readonly attempts: readonly GatewayExecutorAttempt[];

  constructor(attempts: readonly GatewayExecutorAttempt[]) {
    super(`Gateway exhausted every candidate (${attempts.length} attempt${attempts.length === 1 ? '' : 's'})`);
    this.name = 'GatewayExhaustedError';
    this.attempts = attempts;
    Object.setPrototypeOf(this, GatewayExhaustedError.prototype);
  }
}
