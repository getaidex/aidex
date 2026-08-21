import type { GenerateContentParameters, GenerateContentResponse, Part } from '@google/genai';
import { normalizeContent, type ContentPart, type Prompt, type ProviderResponse } from '@aidex/core';
import type { ProviderResponseMetadata } from '../shared/ProviderResponseMetadata.js';
import type { JsonSchema } from '../structured-output/JsonSchema.js';
import { UnsupportedContentError } from '../shared/errors.js';

const PROVIDER_NAME = 'gemini';

/**
 * Gemini's public type surface has no arbitrary-URL image/file source (only
 * inlineData or a Files-API fileUri) — unlike OpenAI/Claude, which do fetch
 * plain image URLs server-side. So image/file content must be inline here.
 */
function toGeminiPart(part: ContentPart): Part {
  switch (part.type) {
    case 'text':
      return { text: part.text };
    case 'image':
    case 'file':
      if (part.source.kind !== 'inline') {
        throw new UnsupportedContentError(
          PROVIDER_NAME,
          `"${part.type}" content must be inline (base64) — gemini does not accept an arbitrary source URL for ${part.type} content`
        );
      }
      return { inlineData: { data: part.source.data, mimeType: part.mimeType } };
    default:
      throw new UnsupportedContentError(PROVIDER_NAME, `"${part.type}" content is not supported yet`);
  }
}

function toGeminiContents(content: Prompt['content']): string | Part[] {
  if (typeof content === 'string') {
    return content;
  }
  return normalizeContent(content).parts.map(toGeminiPart);
}

/**
 * Translate a provider-agnostic Prompt into the Gemini SDK's request shape.
 * Pure mapping only — no client, no network call.
 */
export function toGeminiRequest(
  prompt: Prompt,
  model: string,
  abortSignal?: AbortSignal
): GenerateContentParameters {
  return {
    model,
    contents: toGeminiContents(prompt.content),
    ...(abortSignal ? { config: { abortSignal } } : {}),
  };
}

/**
 * Translate a Prompt + JsonSchema into a Gemini request that constrains the
 * model to schema-conformant JSON output natively, via the SDK's own
 * `responseJsonSchema` (real JSON Schema, as opposed to `responseSchema`'s
 * OpenAPI-3.0 subset — see @google/genai's GenerateContentConfig). No prompt
 * text is appended asking the model to "return JSON": the constraint is
 * expressed through the request config, not the prompt.
 */
export function toGeminiStructuredRequest(
  prompt: Prompt,
  model: string,
  schema: JsonSchema,
  abortSignal?: AbortSignal
): GenerateContentParameters {
  return {
    model,
    contents: toGeminiContents(prompt.content),
    config: {
      responseMimeType: 'application/json',
      responseJsonSchema: schema,
      ...(abortSignal ? { abortSignal } : {}),
    },
  };
}

/**
 * Map a Gemini SDK response back onto the provider-agnostic ProviderResponse
 * shape. `prompt.metadata` is preserved and provider-specific diagnostics are
 * appended to it, never replacing it. `requestedModel` is the model the
 * caller configured; `actualModel` mirrors `sdkResponse.modelVersion` (same
 * as `model`) per the requested-vs-actual convention (see
 * ProviderResponseMetadata's doc comment). The full native SDK response is
 * kept on `raw` for callers that need more than `content`. Token counts use
 * the standardized `inputTokens`/`outputTokens`/`totalTokens` vocabulary
 * (ProviderResponseMetadata), not Gemini's own `promptTokenCount`/
 * `candidatesTokenCount` field names.
 */
export function fromGeminiResponse(
  sdkResponse: GenerateContentResponse,
  prompt: Prompt,
  providerName: string,
  requestedModel: string
): ProviderResponse {
  const usage = sdkResponse.usageMetadata;

  const metadata: ProviderResponseMetadata = {
    ...prompt.metadata,
    provider: providerName,
    model: sdkResponse.modelVersion,
    requestedModel,
    actualModel: sdkResponse.modelVersion,
    finishReason: sdkResponse.candidates?.[0]?.finishReason,
    ...(usage
      ? {
          usage: {
            inputTokens: usage.promptTokenCount,
            outputTokens: usage.candidatesTokenCount,
            totalTokens: usage.totalTokenCount,
          },
        }
      : {}),
  };

  return {
    content: sdkResponse.text ?? '',
    metadata,
    raw: sdkResponse,
  };
}
