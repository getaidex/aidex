import type Anthropic from '@anthropic-ai/sdk';
import { normalizeContent, type ContentPart, type Prompt, type ProviderResponse } from '@aidex/core';
import type { ProviderResponseMetadata } from '../shared/ProviderResponseMetadata.js';
import { UnsupportedContentError } from '../shared/errors.js';
import type { ConversationTurn, ToolDeclaration } from '../tool-calling/types.js';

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

/**
 * Claude's Tool.input_schema requires a literal `type: 'object'` — tool
 * parameter schemas are always object-shaped by convention (every vendor's
 * function-calling protocol assumes this), so this is asserted here rather
 * than accepted as caller-supplied, while every other JsonSchema field
 * (properties/required/etc.) still passes through unchanged.
 */
function toClaudeTool(tool: ToolDeclaration): Anthropic.Tool {
  const { required, ...rest } = tool.parameters;
  return {
    name: tool.name,
    description: tool.description,
    input_schema: { ...rest, type: 'object', ...(required ? { required: [...required] } : {}) },
  };
}

type ClaudeToolUsePart = Extract<ContentPart, { type: 'tool_use' }>;
type ClaudeToolResultPart = Extract<ContentPart, { type: 'tool_result' }>;

function toClaudeToolUseBlock(part: ClaudeToolUsePart): Anthropic.ToolUseBlockParam {
  return { type: 'tool_use', id: part.id, name: part.name, input: part.input };
}

/**
 * toClaudeContentBlock()'s declared return type is the full
 * Anthropic.ContentBlockParam union (needed for a general Prompt), but for
 * text/image/file — the only ContentPart types this function is ever
 * called with here — it only ever actually produces
 * text/image/document blocks, all valid ToolResultBlockParam content.
 * Nested tool_use/tool_result inside a tool_result's own content is not
 * supported (toClaudeContentBlock throws UnsupportedContentError for
 * anything it doesn't recognize, which includes those two).
 */
function toClaudeToolResultContentBlock(
  part: ContentPart
): Anthropic.TextBlockParam | Anthropic.ImageBlockParam | Anthropic.DocumentBlockParam {
  return toClaudeContentBlock(part) as Anthropic.TextBlockParam | Anthropic.ImageBlockParam | Anthropic.DocumentBlockParam;
}

function toClaudeToolResultBlock(part: ClaudeToolResultPart): Anthropic.ToolResultBlockParam {
  return {
    type: 'tool_result',
    tool_use_id: part.toolUseId,
    content:
      typeof part.content === 'string' ? part.content : part.content.map(toClaudeToolResultContentBlock),
    ...(part.isError !== undefined ? { is_error: part.isError } : {}),
  };
}

function toClaudeTurnContentBlock(part: ContentPart): Anthropic.ContentBlockParam {
  if (part.type === 'tool_use') {
    return toClaudeToolUseBlock(part);
  }
  if (part.type === 'tool_result') {
    return toClaudeToolResultBlock(part);
  }
  return toClaudeContentBlock(part);
}

/**
 * Claude has no distinct "tool" role — a tool_result turn is sent as a
 * user-role message containing tool_result content blocks, per the
 * Anthropic Messages API's own convention (the model's own tool_use lives
 * in an assistant-role message, unaffected by this mapping).
 */
function toClaudeRole(role: ConversationTurn['role']): 'user' | 'assistant' {
  return role === 'assistant' ? 'assistant' : 'user';
}

/**
 * Translate conversation turns + tool declarations into a Claude request
 * capable of one function-calling round-trip. Pure mapping only.
 */
export function toClaudeToolsRequest(
  turns: readonly ConversationTurn[],
  tools: readonly ToolDeclaration[],
  model: string,
  maxOutputTokens: number
): Anthropic.MessageCreateParamsNonStreaming {
  return {
    model,
    max_tokens: maxOutputTokens,
    messages: turns.map((turn) => ({
      role: toClaudeRole(turn.role),
      content: turn.content.map(toClaudeTurnContentBlock),
    })),
    ...(tools.length > 0 ? { tools: tools.map(toClaudeTool) } : {}),
  };
}

function fromClaudeToolUseBlock(block: Anthropic.ToolUseBlock): ClaudeToolUsePart {
  return { type: 'tool_use', id: block.id, name: block.name, input: block.input };
}

/**
 * Map an Anthropic SDK response from a tools-enabled request back onto
 * ProviderResponse, populating `toolCalls` from any `tool_use` content
 * blocks the model returned — supports multiple calls in one response.
 * Mirrors fromClaudeResponse()'s metadata shape exactly, but takes no
 * `prompt` (conversation turns carry no metadata field to preserve).
 */
export function fromClaudeToolResponse(
  sdkResponse: Anthropic.Message,
  providerName: string,
  requestedModel: string
): ProviderResponse {
  const textBlock = sdkResponse.content.find(
    (block): block is Anthropic.TextBlock => block.type === 'text'
  );
  const toolUseBlocks = sdkResponse.content.filter(
    (block): block is Anthropic.ToolUseBlock => block.type === 'tool_use'
  );
  const toolCalls = toolUseBlocks.map(fromClaudeToolUseBlock);
  const usage = sdkResponse.usage;

  const metadata: ProviderResponseMetadata = {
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
    ...(toolCalls.length > 0 ? { toolCalls } : {}),
    metadata,
    raw: sdkResponse,
  };
}
