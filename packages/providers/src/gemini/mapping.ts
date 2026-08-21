import type {
  Content,
  FunctionCall,
  FunctionDeclaration,
  GenerateContentParameters,
  GenerateContentResponse,
  Part,
} from '@google/genai';
import { normalizeContent, type ContentPart, type Prompt, type ProviderResponse } from '@aidex/core';
import type { ProviderResponseMetadata } from '../shared/ProviderResponseMetadata.js';
import type { JsonSchema } from '../structured-output/JsonSchema.js';
import { UnsupportedContentError } from '../shared/errors.js';
import type { ConversationTurn, ToolDeclaration } from '../tool-calling/types.js';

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

function toGeminiFunctionDeclaration(tool: ToolDeclaration): FunctionDeclaration {
  return {
    name: tool.name,
    description: tool.description,
    parametersJsonSchema: tool.parameters,
  };
}

type GeminiToolUsePart = Extract<ContentPart, { type: 'tool_use' }>;
type GeminiToolResultPart = Extract<ContentPart, { type: 'tool_result' }>;

function toGeminiFunctionCallPart(part: GeminiToolUsePart): Part {
  return {
    functionCall: { id: part.id, name: part.name, args: part.input as Record<string, unknown> | undefined },
  };
}

/**
 * ContentPart.tool_result carries only `toolUseId` (never the tool's
 * `name` — that field doesn't exist on the frozen ContentPart shape), so
 * this can only set FunctionResponse.id, not FunctionResponse.name.
 * @google/genai documents `id` as "populated by the client to match the
 * corresponding function call `id`" — i.e. id-based correlation is a
 * supported mechanism on its own, which is all this mapping can honestly
 * provide given what tool_result carries.
 */
function toGeminiFunctionResponsePart(part: GeminiToolResultPart): Part {
  const output =
    typeof part.content === 'string'
      ? part.content
      : part.content.map((p) => (p.type === 'text' ? p.text : '')).join('');
  return {
    functionResponse: {
      id: part.toolUseId,
      response: part.isError ? { error: output } : { output },
    },
  };
}

function toGeminiTurnPart(part: ContentPart): Part {
  if (part.type === 'tool_use') {
    return toGeminiFunctionCallPart(part);
  }
  if (part.type === 'tool_result') {
    return toGeminiFunctionResponsePart(part);
  }
  return toGeminiPart(part);
}

/**
 * Gemini's Content.role only accepts 'user' | 'model' (per @google/genai's
 * own doc comment on Content.role) — there is no third role for tool
 * results. A 'tool' turn becomes role:'user' content carrying
 * functionResponse parts, the same placement Gemini's own function-calling
 * documentation uses.
 */
function toGeminiRole(role: ConversationTurn['role']): 'user' | 'model' {
  return role === 'assistant' ? 'model' : 'user';
}

function toGeminiContentsFromTurns(turns: readonly ConversationTurn[]): Content[] {
  return turns.map((turn) => ({
    role: toGeminiRole(turn.role),
    parts: turn.content.map(toGeminiTurnPart),
  }));
}

/**
 * Translate conversation turns + tool declarations into a Gemini request
 * capable of one function-calling round-trip. Pure mapping only — no
 * client, no network call. `tools` is omitted entirely from `config` when
 * empty, matching toGeminiRequest()'s own minimal-request style.
 */
export function toGeminiToolsRequest(
  turns: readonly ConversationTurn[],
  tools: readonly ToolDeclaration[],
  model: string,
  abortSignal?: AbortSignal
): GenerateContentParameters {
  return {
    model,
    contents: toGeminiContentsFromTurns(turns),
    ...(tools.length > 0 || abortSignal
      ? {
          config: {
            ...(tools.length > 0 ? { tools: [{ functionDeclarations: tools.map(toGeminiFunctionDeclaration) }] } : {}),
            ...(abortSignal ? { abortSignal } : {}),
          },
        }
      : {}),
  };
}

/**
 * A deterministic, position-derived id for a Gemini FunctionCall that
 * omitted its own `id` — Gemini's `FunctionCall.id` is optional (unlike
 * OpenAI/Claude, which always assign one), but ContentPart.tool_use.id is
 * required. A random UUID would make observability/tests non-deterministic
 * for no benefit, so the synthetic id is derived purely from the call's
 * position within the response.
 */
function toolUseIdForGeminiCall(call: FunctionCall, index: number): string {
  return call.id ?? `call_${index}`;
}

function fromGeminiFunctionCall(call: FunctionCall, index: number): GeminiToolUsePart {
  return {
    type: 'tool_use',
    id: toolUseIdForGeminiCall(call, index),
    name: call.name ?? '',
    input: call.args ?? {},
  };
}

/**
 * Map a Gemini SDK response from a tools-enabled request back onto
 * ProviderResponse, populating `toolCalls` from any `functionCall` parts
 * the model returned — supports multiple calls in one response. Mirrors
 * fromGeminiResponse()'s metadata shape exactly, but takes no `prompt`
 * (conversation turns carry no metadata field to preserve).
 */
export function fromGeminiToolCallResponse(
  sdkResponse: GenerateContentResponse,
  providerName: string,
  requestedModel: string
): ProviderResponse {
  const parts = sdkResponse.candidates?.[0]?.content?.parts ?? [];
  const toolCalls = parts
    .filter((part): part is Part & { functionCall: FunctionCall } => part.functionCall !== undefined)
    .map((part, index) => fromGeminiFunctionCall(part.functionCall, index));

  const usage = sdkResponse.usageMetadata;
  const metadata: ProviderResponseMetadata = {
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
    ...(toolCalls.length > 0 ? { toolCalls } : {}),
    metadata,
    raw: sdkResponse,
  };
}
