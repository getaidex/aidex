import type OpenAI from 'openai';
import type { Prompt, ProviderResponse } from '@aidex/core';
import type { ProviderResponseMetadata } from '../shared/ProviderResponseMetadata.js';
import type { RoutingMode } from '../routing/index.js';
import { UnsupportedContentError } from '../shared/errors.js';
import type { OpenRouterRoutingFields } from './routing.js';

/**
 * OpenRouter's request/response bodies are OpenAI-compatible plus extra
 * fields the `openai` SDK's own types don't model (models/provider on the
 * way in; usage.cost/openrouter_metadata on the way out) — see
 * API_CONTRACT.md for the verified source. These interfaces extend the
 * SDK's own types rather than replacing them, so passing an
 * OpenRouterRequestBody to `client.chat.completions.create()` type-checks
 * without an `as any` cast (it has every required field of
 * ChatCompletionCreateParamsNonStreaming, plus extras — TypeScript allows
 * that structurally for a named type, unlike an inline object literal).
 */
export interface OpenRouterRequestBody extends OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming {
  readonly models?: readonly string[];
  readonly provider?: {
    readonly order?: readonly string[];
    readonly allow_fallbacks?: boolean;
  };
}

export interface OpenRouterEndpointCandidate {
  readonly provider: string;
  readonly model: string;
  readonly selected: boolean;
}

export interface OpenRouterResponseBody extends OpenAI.Chat.Completions.ChatCompletion {
  readonly usage?: OpenAI.Chat.Completions.ChatCompletion['usage'] & {
    readonly cost?: number;
  };
  readonly openrouter_metadata?: {
    readonly requested: string;
    readonly strategy: string;
    readonly attempt: number;
    readonly endpoints: {
      readonly total: number;
      readonly available: readonly OpenRouterEndpointCandidate[];
    };
  };
}

export function toOpenRouterRequest(prompt: Prompt, routingFields: OpenRouterRoutingFields): OpenRouterRequestBody {
  if (typeof prompt.content !== 'string') {
    throw new UnsupportedContentError(
      'openrouter',
      'multimodal content is not supported by this provider yet — pass prompt.content as a string'
    );
  }

  return {
    model: routingFields.model,
    messages: [{ role: 'user', content: prompt.content }],
    ...(routingFields.models ? { models: routingFields.models } : {}),
    ...(routingFields.provider ? { provider: routingFields.provider } : {}),
  };
}

/**
 * `gatewayCost` is returned alongside ProviderResponse (not folded into
 * `metadata`, which has no `cost` field — cost flows through
 * ObservabilityBus, per this project's convention, same as GeminiProvider)
 * so OpenRouterProvider's recordSuccess() can prefer it over a locally
 * computed CostEstimator value without re-deriving it from raw.
 */
export function fromOpenRouterResponse(
  sdkResponse: OpenRouterResponseBody,
  prompt: Prompt,
  providerName: string,
  requestedModel: string,
  routingMode: RoutingMode
): ProviderResponse & { gatewayCost?: number } {
  const choice = sdkResponse.choices[0];
  const usage = sdkResponse.usage;
  const selectedEndpoint = sdkResponse.openrouter_metadata?.endpoints.available.find((e) => e.selected);

  const metadata: ProviderResponseMetadata = {
    ...prompt.metadata,
    provider: providerName,
    model: sdkResponse.model,
    requestedModel,
    actualModel: sdkResponse.model,
    actualProvider: selectedEndpoint?.provider,
    routingMode,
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
    gatewayCost: usage?.cost,
  };
}
