import { AidexError } from '@aidex/core';

/**
 * Vendor-agnostic errors any Provider implementation can translate its own
 * SDK's errors into, so a caller never needs to import a vendor SDK just to
 * tell "bad credentials" apart from "rate limited" apart from "the vendor
 * is down." Lives here (packages/providers/shared), not in @aidex/core —
 * these are a provider-abstraction convention, not a kernel contract.
 */
export class ProviderError extends AidexError {
  readonly provider: string;
  readonly cause?: unknown;
  /**
   * Whether a caller can reasonably retry the same request against the same
   * provider/model and expect a different outcome. Defaults to false — an
   * unclassified ("unknown status", "unknown error") failure is not assumed
   * safe to retry; only errors this hierarchy explicitly knows are
   * transient (rate limit, vendor unavailable) default true. Subclasses fix
   * this value per their own semantics rather than accepting it as a
   * constructor argument, so `instanceof ProviderRateLimitError` and
   * `.retryable === true` can never disagree.
   */
  readonly retryable: boolean;

  constructor(message: string, provider: string, cause?: unknown, retryable = false) {
    super(message);
    this.name = 'ProviderError';
    this.provider = provider;
    this.cause = cause;
    this.retryable = retryable;
    Object.setPrototypeOf(this, ProviderError.prototype);
  }
}

export class ProviderAuthenticationError extends ProviderError {
  constructor(provider: string, cause?: unknown) {
    super(`${provider}: authentication failed`, provider, cause, false);
    this.name = 'ProviderAuthenticationError';
    Object.setPrototypeOf(this, ProviderAuthenticationError.prototype);
  }
}

export class ProviderRateLimitError extends ProviderError {
  constructor(provider: string, cause?: unknown) {
    super(`${provider}: rate limit exceeded`, provider, cause, true);
    this.name = 'ProviderRateLimitError';
    Object.setPrototypeOf(this, ProviderRateLimitError.prototype);
  }
}

export class ProviderInvalidRequestError extends ProviderError {
  constructor(provider: string, cause?: unknown) {
    super(`${provider}: invalid request`, provider, cause, false);
    this.name = 'ProviderInvalidRequestError';
    Object.setPrototypeOf(this, ProviderInvalidRequestError.prototype);
  }
}

export class ProviderUnavailableError extends ProviderError {
  constructor(provider: string, cause?: unknown) {
    super(`${provider}: temporarily unavailable`, provider, cause, true);
    this.name = 'ProviderUnavailableError';
    Object.setPrototypeOf(this, ProviderUnavailableError.prototype);
  }
}

/**
 * Thrown by a provider's mapping code when a ContentPart it was given
 * cannot be translated into that vendor's request shape — an unimplemented
 * modality, or a source form (e.g. a URL where only inline base64 is
 * supported) the vendor integration doesn't handle yet. This is a client
 * mistake caught before any network call, not a vendor failure.
 */
export class UnsupportedContentError extends ProviderError {
  constructor(provider: string, detail: string, cause?: unknown) {
    super(`${provider}: unsupported content — ${detail}`, provider, cause, false);
    this.name = 'UnsupportedContentError';
    Object.setPrototypeOf(this, UnsupportedContentError.prototype);
  }
}
