import type Anthropic from '@anthropic-ai/sdk';
import type { Prompt, ProviderResponse } from '@aidex/core';
import type { ProviderResponseMetadata } from '../shared/ProviderResponseMetadata.js';

/** Translate a provider-agnostic Prompt into the Anthropic SDK's request shape. Pure mapping only. */
export function toClaudeRequest(
  prompt: Prompt,
  model: string,
  maxOutputTokens: number
): Anthropic.MessageCreateParamsNonStreaming {
  return {
    model,
    max_tokens: maxOutputTokens,
    messages: [{ role: 'user', content: prompt.content }],
  };
}

/**
 * Map an Anthropic SDK Message response back onto ProviderResponse. Claude
 * returns content as an array of typed blocks (text/tool_use/...); only the
 * first text block is used for `content` today — no tool-calling support is
 * claimed (see getCapabilities() in ClaudeProvider.ts). Anthropic's usage
 * has no `total_tokens` field of its own, unlike OpenAI/Gemini — it is
 * derived here as input + output.
 */
export function fromClaudeResponse(
  sdkResponse: Anthropic.Message,
  prompt: Prompt,
  providerName: string,
  requestedModel: string
): ProviderResponse {
  const textBlock = sdkResponse.content.find(
    (block): block is Anthropic.TextBlock => block.type === 'text'
  );
  const usage = sdkResponse.usage;

  const metadata: ProviderResponseMetadata = {
    ...prompt.metadata,
    provider: providerName,
    model: sdkResponse.model,
    requestedModel,
    actualModel: sdkResponse.model,
    finishReason: sdkResponse.stop_reason ?? undefined,
    ...(usage
      ? {
          usage: {
            inputTokens: usage.input_tokens,
            outputTokens: usage.output_tokens,
            totalTokens: usage.input_tokens + usage.output_tokens,
          },
        }
      : {}),
  };

  return {
    content: textBlock?.text ?? '',
    metadata,
    raw: sdkResponse,
  };
}
