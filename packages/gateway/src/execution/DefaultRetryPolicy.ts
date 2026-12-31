import type { ProviderError } from '@aidex/providers/contracts';
import type { RetryPolicy } from './types.js';

export interface DefaultRetryPolicyConfig {
  readonly maxAttempts?: number;
  readonly baseDelayMs?: number;
  readonly maxDelayMs?: number;
}

const DEFAULT_MAX_ATTEMPTS = 3;
const DEFAULT_BASE_DELAY_MS = 200;
const DEFAULT_MAX_DELAY_MS = 5_000;

/**
 * Exponential backoff with full jitter (AWS's well-known algorithm: the
 * delay is a uniform random value between 0 and the capped exponential
 * value, rather than the exponential value plus/minus a jitter margin) —
 * gated entirely by ProviderError.retryable (Milestone 2's canonical
 * signal), never by the error's subtype directly.
 */
export class DefaultRetryPolicy implements RetryPolicy {
  readonly maxAttempts: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;

  constructor(config: DefaultRetryPolicyConfig = {}) {
    this.maxAttempts = config.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;
    this.baseDelayMs = config.baseDelayMs ?? DEFAULT_BASE_DELAY_MS;
    this.maxDelayMs = config.maxDelayMs ?? DEFAULT_MAX_DELAY_MS;
  }

  shouldRetry(error: ProviderError, attempt: number): boolean {
    return error.retryable && attempt < this.maxAttempts;
  }

  nextDelayMs(attempt: number): number {
    const cap = Math.min(this.maxDelayMs, this.baseDelayMs * 2 ** (attempt - 1));
    return Math.floor(Math.random() * cap);
  }
}
