import type Anthropic from '@anthropic-ai/sdk';
import { normalizeContent, type ContentPart, type Prompt, type ProviderResponse } from '@aidex/core';
import type { ProviderResponseMetadata } from '../shared/ProviderResponseMetadata.js';
import { UnsupportedContentError } from '../shared/errors.js';

const PROVIDER_NAME = 'claude';

const CLAUDE_IMAGE_MEDIA_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'] as const;
type ClaudeImageMediaType = (typeof CLAUDE_IMAGE_MEDIA_TYPES)[number];

function isClaudeImageMediaType(mimeType: string): mimeType is ClaudeImageMediaType {
  return (CLAUDE_IMAGE_MEDIA_TYPES as readonly string[]).includes(mimeType);
}

/**
 * Claude accepts image content from either an inline base64 block or a
 * URLImageSource, but its SDK types constrain image media_type to a fixed
 * union — unlike Gemini/OpenAI, an unrecognized image mimeType is a real
 * type mismatch, not just an unverified assumption, so it's rejected
 * explicitly rather than cast through. Document (PDF) content is inline-only
 * this milestone, matching the same policy applied to Gemini/OpenAI file
 * content (no async fetch inside a pure mapping function), even though
 * Claude's SDK does model a URLPDFSource.
 */
function toClaudeContentBlock(part: ContentPart): Anthropic.ContentBlockParam {
  switch (part.type) {
    case 'text':
      return { type: 'text', text: part.text };
    case 'image':
      if (part.source.kind === 'url') {
        return { type: 'image', source: { type: 'url', url: part.source.url } };
      }
      if (!isClaudeImageMediaType(part.mimeType)) {
        throw new UnsupportedContentError(
          PROVIDER_NAME,
          `image mimeType "${part.mimeType}" is not supported by claude — expected one of ${CLAUDE_IMAGE_MEDIA_TYPES.join(', ')}`
        );
      }
      return { type: 'image', source: { type: 'base64', media_type: part.mimeType, data: part.source.data } };
    case 'file':
      if (part.source.kind !== 'inline') {
        throw new UnsupportedContentError(
          PROVIDER_NAME,
          '"file" content must be inline (base64) — this integration does not fetch a source URL for file content'
        );
      }
      if (part.mimeType !== 'application/pdf') {
        throw new UnsupportedContentError(
          PROVIDER_NAME,
          `file mimeType "${part.mimeType}" is not supported by claude — only application/pdf is supported`
        );
      }
      return { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: part.source.data } };
    default:
      throw new UnsupportedContentError(PROVIDER_NAME, `"${part.type}" content is not supported yet`);
  }
}

function toClaudeContent(content: Prompt['content']): string | Anthropic.ContentBlockParam[] {
  if (typeof content === 'string') {
    return content;
  }
  return normalizeContent(content).parts.map(toClaudeContentBlock);
}

/** Translate a provider-agnostic Prompt into the Anthropic SDK's request shape. Pure mapping only. */
export function toClaudeRequest(
  prompt: Prompt,
  model: string,
  maxOutputTokens: number
): Anthropic.MessageCreateParamsNonStreaming {
  return {
    model,
    max_tokens: maxOutputTokens,
    messages: [{ role: 'user', content: toClaudeContent(prompt.content) }],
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
