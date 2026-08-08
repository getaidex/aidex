import type OpenAI from 'openai';
import type { Prompt, ProviderResponse } from '@aidex/core';
import type { ProviderResponseMetadata } from '../shared/ProviderResponseMetadata.js';

/** Translate a provider-agnostic Prompt into the OpenAI SDK's request shape. Pure mapping only. */
export function toOpenAIRequest(
  prompt: Prompt,
  model: string
): OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming {
  return {
    model,
    messages: [{ role: 'user', content: prompt.content }],
  };
}

/**
 * Map an OpenAI SDK chat-completion response back onto ProviderResponse.
 * `requestedModel` is the model the caller configured; `sdkResponse.model`
 * is what OpenAI actually reports having run — both are recorded distinctly
 * even though they're equal in the common case, per the requested-vs-actual
 * convention (see ProviderResponseMetadata's doc comment).
 */
export function fromOpenAIResponse(
  sdkResponse: OpenAI.Chat.Completions.ChatCompletion,
  prompt: Prompt,
  providerName: string,
  requestedModel: string
): ProviderResponse {
  const choice = sdkResponse.choices[0];
  const usage = sdkResponse.usage;

  const metadata: ProviderResponseMetadata = {
    ...prompt.metadata,
    provider: providerName,
    model: sdkResponse.model,
    requestedModel,
    actualModel: sdkResponse.model,
    finishReason: choice?.finish_reason,
    ...(usage
      ? {
          usage: {
            inputTokens: usage.prompt_tokens,
            outputTokens: usage.completion_tokens,
            totalTokens: usage.total_tokens,
          },
        }
      : {}),
  };

  return {
    content: choice?.message?.content ?? '',
    metadata,
    raw: sdkResponse,
  };
}
