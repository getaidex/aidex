import type OpenAI from 'openai';
import { normalizeContent, type ContentPart, type Prompt, type ProviderResponse } from '@aidex/core';
import type { ProviderResponseMetadata } from '../shared/ProviderResponseMetadata.js';
import { UnsupportedContentError } from '../shared/errors.js';
import { ToolCallArgumentsParseError } from '../tool-calling/errors.js';
import type { ConversationTurn, ToolDeclaration } from '../tool-calling/types.js';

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

function toOpenAIFunctionTool(tool: ToolDeclaration): OpenAI.Chat.Completions.ChatCompletionTool {
  return {
    type: 'function',
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters as unknown as Record<string, unknown>,
    },
  };
}

type OpenAIToolUsePart = Extract<ContentPart, { type: 'tool_use' }>;
type OpenAIToolResultPart = Extract<ContentPart, { type: 'tool_result' }>;

function toOpenAIToolCalls(
  parts: readonly ContentPart[]
): OpenAI.Chat.Completions.ChatCompletionMessageToolCall[] | undefined {
  const toolUseParts = parts.filter((part): part is OpenAIToolUsePart => part.type === 'tool_use');
  if (toolUseParts.length === 0) {
    return undefined;
  }
  return toolUseParts.map((part) => ({
    id: part.id,
    type: 'function' as const,
    function: { name: part.name, arguments: JSON.stringify(part.input ?? {}) },
  }));
}

/** An assistant turn's tool_use parts become tool_calls; any text parts become the message's own content. */
function toOpenAIAssistantMessage(turn: ConversationTurn): OpenAI.Chat.Completions.ChatCompletionMessageParam {
  const toolCalls = toOpenAIToolCalls(turn.content);
  const text = turn.content
    .filter((part): part is Extract<ContentPart, { type: 'text' }> => part.type === 'text')
    .map((part) => part.text)
    .join('');

  return {
    role: 'assistant',
    content: text.length > 0 ? text : null,
    ...(toolCalls ? { tool_calls: toolCalls } : {}),
  };
}

function toOpenAIToolResultContent(part: OpenAIToolResultPart): string {
  if (typeof part.content === 'string') {
    return part.content;
  }
  return part.content.map((p) => (p.type === 'text' ? p.text : '')).join('');
}

/**
 * OpenAI requires one {role:'tool', tool_call_id, content} message per
 * tool_call_id — never a single message bundling multiple results, unlike
 * Claude which accepts several tool_result blocks in one user message. A
 * tool turn with N tool_result parts becomes N separate messages here.
 */
function toOpenAIToolResultMessages(turn: ConversationTurn): OpenAI.Chat.Completions.ChatCompletionMessageParam[] {
  return turn.content
    .filter((part): part is OpenAIToolResultPart => part.type === 'tool_result')
    .map((part) => ({
      role: 'tool' as const,
      tool_call_id: part.toolUseId,
      content: toOpenAIToolResultContent(part),
    }));
}

function toOpenAIToolsMessages(
  turns: readonly ConversationTurn[]
): OpenAI.Chat.Completions.ChatCompletionMessageParam[] {
  return turns.flatMap((turn) => {
    if (turn.role === 'user') {
      return [{ role: 'user' as const, content: toOpenAIContent(turn.content) }];
    }
    if (turn.role === 'assistant') {
      return [toOpenAIAssistantMessage(turn)];
    }
    return toOpenAIToolResultMessages(turn);
  });
}

/**
 * Translate conversation turns + tool declarations into an OpenAI request
 * capable of one function-calling round-trip. Pure mapping only.
 */
export function toOpenAIToolsRequest(
  turns: readonly ConversationTurn[],
  tools: readonly ToolDeclaration[],
  model: string
): OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming {
  return {
    model,
    messages: toOpenAIToolsMessages(turns),
    ...(tools.length > 0 ? { tools: tools.map(toOpenAIFunctionTool) } : {}),
  };
}

/**
 * `call.function.arguments` is a JSON-encoded string the model produced —
 * unlike Gemini/Claude, which the SDK already returns as parsed objects.
 * Malformed JSON throws ToolCallArgumentsParseError rather than being left
 * as an unparsed string on ContentPart.tool_use.input.
 */
function fromOpenAIToolCall(
  call: OpenAI.Chat.Completions.ChatCompletionMessageToolCall,
  providerName: string
): OpenAIToolUsePart {
  if (call.type !== 'function') {
    throw new UnsupportedContentError(providerName, `tool call type "${call.type}" is not supported yet`);
  }

  let input: unknown;
  try {
    input = JSON.parse(call.function.arguments);
  } catch (cause) {
    throw new ToolCallArgumentsParseError(providerName, call.function.name, cause);
  }

  return { type: 'tool_use', id: call.id, name: call.function.name, input };
}

/**
 * Map an OpenAI chat-completion response from a tools-enabled request back
 * onto ProviderResponse, populating `toolCalls` from any `tool_calls` the
 * model returned — supports multiple calls in one response. Mirrors
 * fromOpenAIResponse()'s metadata shape exactly, but takes no `prompt`
 * (conversation turns carry no metadata field to preserve).
 */
export function fromOpenAIToolResponse(
  sdkResponse: OpenAI.Chat.Completions.ChatCompletion,
  providerName: string,
  requestedModel: string
): ProviderResponse {
  const choice = sdkResponse.choices[0];
  const usage = sdkResponse.usage;
  const toolCalls = (choice?.message?.tool_calls ?? []).map((call) => fromOpenAIToolCall(call, providerName));

  const metadata: ProviderResponseMetadata = {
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
    ...(toolCalls.length > 0 ? { toolCalls } : {}),
    metadata,
    raw: sdkResponse,
  };
}
