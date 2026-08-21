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

/**
 * Thrown by GatewayExecutor.executeWithGuardrails() when a configured
 * input or output guardrail denies the request. Deliberately an
 * AidexError, never a ProviderError subclass — a guardrail denial is not
 * a provider failure, has no `retryable` signal, and must never be
 * classified by the retry/fallback loop (which only ever inspects
 * ProviderError instances). An input denial is thrown before any
 * provider is dispatched; an output denial is thrown after the provider
 * already succeeded, so neither can trigger a retry or fallback.
 */
export class GuardrailDeniedError extends AidexError {
  readonly reason: string;
  readonly code?: string;

  constructor(reason: string, code?: string) {
    super(`Guardrail denied the request: ${reason}`, { code });
    this.name = 'GuardrailDeniedError';
    this.reason = reason;
    this.code = code;
    Object.setPrototypeOf(this, GuardrailDeniedError.prototype);
  }
}
