import OpenAI from 'openai';
import {
  ProviderAuthenticationError,
  ProviderError,
  ProviderInvalidRequestError,
  ProviderRateLimitError,
  ProviderUnavailableError,
} from '../shared/errors.js';

/**
 * Maps whatever the `openai` SDK threw into a vendor-agnostic ProviderError
 * subclass. The SDK's own `OpenAI.APIError` carries a `status` field
 * (confirmed against the installed package's .d.ts) — the same
 * status-code-driven classification GeminiProvider's translateGeminiError
 * uses. A thrown non-Error value is never echoed into the message (avoids
 * leaking a caller-controlled string, e.g. a secret, into an error message).
 */
export function translateOpenAIError(error: unknown, providerName: string): ProviderError {
  if (error instanceof OpenAI.APIError) {
    const status = error.status;
    if (status === 401 || status === 403) {
      return new ProviderAuthenticationError(providerName, error);
    }
    if (status === 429) {
      return new ProviderRateLimitError(providerName, error);
    }
    if (status === 400) {
      return new ProviderInvalidRequestError(providerName, error);
    }
    if (status !== undefined && status >= 500) {
      return new ProviderUnavailableError(providerName, error);
    }
    return new ProviderError(
      `${providerName}: request failed (status ${status})`,
      providerName,
      error
    );
  }

  if (error instanceof Error) {
    return new ProviderError(`${providerName}: ${error.message}`, providerName, error);
  }

  return new ProviderError(`${providerName}: unknown error`, providerName, error);
}
