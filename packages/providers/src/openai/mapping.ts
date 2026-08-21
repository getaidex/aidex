import type OpenAI from 'openai';
import { normalizeContent, type ContentPart, type Prompt, type ProviderResponse } from '@aidex/core';
import type { ProviderResponseMetadata } from '../shared/ProviderResponseMetadata.js';
import { UnsupportedContentError } from '../shared/errors.js';

const PROVIDER_NAME = 'openai';

function toDataUri(mimeType: string, data: string): string {
  return `data:${mimeType};base64,${data}`;
}

function toOpenAIContentPart(part: ContentPart): OpenAI.Chat.Completions.ChatCompletionContentPart {
  switch (part.type) {
    case 'text':
      return { type: 'text', text: part.text };
    case 'image':
      return {
        type: 'image_url',
        image_url: {
          url: part.source.kind === 'inline' ? toDataUri(part.mimeType, part.source.data) : part.source.url,
        },
      };
    case 'file':
      if (part.source.kind !== 'inline') {
        throw new UnsupportedContentError(
          PROVIDER_NAME,
          '"file" content must be inline (base64) — openai does not accept an arbitrary source URL for file content'
        );
      }
      return {
        type: 'file',
        file: { file_data: toDataUri(part.mimeType, part.source.data), filename: part.filename },
      };
    default:
      throw new UnsupportedContentError(PROVIDER_NAME, `"${part.type}" content is not supported yet`);
  }
}

function toOpenAIContent(
  content: Prompt['content']
): string | OpenAI.Chat.Completions.ChatCompletionContentPart[] {
  if (typeof content === 'string') {
    return content;
  }
  return normalizeContent(content).parts.map(toOpenAIContentPart);
}

/** Translate a provider-agnostic Prompt into the OpenAI SDK's request shape. Pure mapping only. */
export function toOpenAIRequest(
  prompt: Prompt,
  model: string
): OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming {
  return {
    model,
    messages: [{ role: 'user', content: toOpenAIContent(prompt.content) }],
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
