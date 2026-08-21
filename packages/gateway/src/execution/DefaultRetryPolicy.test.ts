import { ProviderInvalidRequestError, ProviderRateLimitError, ProviderUnavailableError } from '@aidex/providers';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DefaultRetryPolicy } from './DefaultRetryPolicy.js';

describe('DefaultRetryPolicy', () => {
  describe('shouldRetry()', () => {
    it('returns true for a retryable error under maxAttempts', () => {
      const policy = new DefaultRetryPolicy({ maxAttempts: 3 });
      expect(policy.shouldRetry(new ProviderRateLimitError('gemini'), 1)).toBe(true);
      expect(policy.shouldRetry(new ProviderRateLimitError('gemini'), 2)).toBe(true);
    });

    it('returns false once attempt reaches maxAttempts, even for a retryable error', () => {
      const policy = new DefaultRetryPolicy({ maxAttempts: 3 });
      expect(policy.shouldRetry(new ProviderRateLimitError('gemini'), 3)).toBe(false);
    });

    it('returns false for a non-retryable error regardless of attempt', () => {
      const policy = new DefaultRetryPolicy({ maxAttempts: 5 });
      expect(policy.shouldRetry(new ProviderInvalidRequestError('gemini'), 1)).toBe(false);
    });

    it('defaults maxAttempts to 3 when not configured', () => {
      const policy = new DefaultRetryPolicy();
      expect(policy.maxAttempts).toBe(3);
    });

    it('uses ProviderError.retryable as the sole classification signal, not the error subtype', () => {
      const policy = new DefaultRetryPolicy({ maxAttempts: 3 });
      expect(policy.shouldRetry(new ProviderUnavailableError('gemini'), 1)).toBe(true);
    });
  });

  describe('nextDelayMs()', () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('returns a value within [0, baseDelayMs] for the first attempt', () => {
      vi.spyOn(Math, 'random').mockReturnValue(0.999);
      const policy = new DefaultRetryPolicy({ baseDelayMs: 200, maxDelayMs: 10_000 });

      expect(policy.nextDelayMs(1)).toBeLessThanOrEqual(200);
      expect(policy.nextDelayMs(1)).toBeGreaterThanOrEqual(0);
    });

    it('doubles the cap for each subsequent attempt (exponential backoff)', () => {
      vi.spyOn(Math, 'random').mockReturnValue(1);
      const policy = new DefaultRetryPolicy({ baseDelayMs: 100, maxDelayMs: 100_000 });

      expect(policy.nextDelayMs(1)).toBe(100);
      expect(policy.nextDelayMs(2)).toBe(200);
      expect(policy.nextDelayMs(3)).toBe(400);
    });

    it('never exceeds maxDelayMs regardless of attempt number', () => {
      vi.spyOn(Math, 'random').mockReturnValue(1);
      const policy = new DefaultRetryPolicy({ baseDelayMs: 100, maxDelayMs: 500 });

      expect(policy.nextDelayMs(10)).toBe(500);
    });

    it('returns 0 when Math.random() returns 0 (full jitter includes zero)', () => {
      vi.spyOn(Math, 'random').mockReturnValue(0);
      const policy = new DefaultRetryPolicy({ baseDelayMs: 200, maxDelayMs: 10_000 });

      expect(policy.nextDelayMs(1)).toBe(0);
    });
  });
});
