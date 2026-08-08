import OpenAI from 'openai';
import {
  ProviderAuthenticationError,
  ProviderError,
  ProviderInvalidRequestError,
  ProviderRateLimitError,
  ProviderUnavailableError,
} from '../shared/errors.js';

/**
 * OpenRouterProvider uses the `openai` SDK internally (baseURL override —
 * see API_CONTRACT.md), so a failed call throws the same OpenAI.APIError
 * shape OpenAIProvider sees; this mirrors translateOpenAIError's
 * status-code classification under the "openrouter" provider name.
 */
export function translateOpenRouterError(error: unknown, providerName: string): ProviderError {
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
