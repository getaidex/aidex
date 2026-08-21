import type { AidexOptions, ContentPart, Provider, ProviderResponse } from '@aidex/core';
import type { JsonSchema } from '../structured-output/JsonSchema.js';

/**
 * A caller-supplied function the model may request be invoked — the
 * provider-neutral shape every vendor's own tool/function declaration maps
 * to and from. `parameters` reuses the existing structured-output
 * JsonSchema type (the same bounded JSON Schema `StructuredOutputRequest`
 * already uses) rather than introducing a second schema vocabulary.
 */
export interface ToolDeclaration {
  readonly name: string;
  readonly description?: string;
  readonly parameters: JsonSchema;
}

/**
 * One turn in a tool-calling conversation. Deliberately separate from
 * Prompt, which stays a single-turn request — Prompt has no way to express
 * "the assistant asked for a tool call, here is its result," and every
 * existing Prompt consumer (generate(), Strategy.execute(), engines,
 * workflows) would be affected by retrofitting history onto it. `content`
 * reuses ContentPart exactly as-is (including the already-existing
 * tool_use/tool_result variants) — no new content shape was needed.
 * `role: 'tool'` has no direct equivalent in every vendor's own protocol
 * (Gemini has none at all); each provider mapping decides how to represent
 * it in that vendor's native turn/message shape.
 */
export interface ConversationTurn {
  readonly role: 'user' | 'assistant' | 'tool';
  readonly content: readonly ContentPart[];
}

/**
 * A Provider that can perform one round-trip of caller-supplied function
 * calling (ProviderCapability.FunctionCalling — never
 * ProviderCapability.ToolCalling, which means a provider's own built-in/
 * agentic tools, something Aidex has no visibility into). Lives only in
 * @aidex/providers, mirroring StructuredOutputProvider exactly — the frozen
 * Provider contract in @aidex/core is untouched, and generate() itself is
 * unaffected. `generateWithTools()` performs exactly one provider call: it
 * declares `tools`, sends `turns` as conversation history, and returns
 * whatever the provider said (final text, or one or more `tool_use`
 * ContentParts on `ProviderResponse.toolCalls` for the caller to resolve).
 * It never executes a tool itself, never loops, and never decides when a
 * conversation is "done" — the caller drives continuation by constructing
 * the next ConversationTurn (assistant tool_use + tool tool_result) and
 * calling this again.
 */
export interface ToolCallingProvider extends Provider {
  generateWithTools(
    turns: readonly ConversationTurn[],
    tools: readonly ToolDeclaration[],
    options?: AidexOptions
  ): Promise<ProviderResponse>;
}

/** Runtime capability guard — feature-detects generateWithTools() without importing a concrete provider. */
export function isToolCallingProvider(provider: Provider): provider is ToolCallingProvider {
  return typeof (provider as Partial<ToolCallingProvider>).generateWithTools === 'function';
}
