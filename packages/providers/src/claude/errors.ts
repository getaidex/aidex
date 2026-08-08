import Anthropic from '@anthropic-ai/sdk';
import {
  ProviderAuthenticationError,
  ProviderError,
  ProviderInvalidRequestError,
  ProviderRateLimitError,
  ProviderUnavailableError,
} from '../shared/errors.js';

/**
 * Maps whatever `@anthropic-ai/sdk` threw into a vendor-agnostic
 * ProviderError subclass. Anthropic.APIError carries a `status` field
 * (confirmed against the installed package's .d.ts), same
 * status-code-driven classification as Gemini/OpenAI's translators.
 */
export function translateClaudeError(error: unknown, providerName: string): ProviderError {
  if (error instanceof Anthropic.APIError) {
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
