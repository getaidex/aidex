import type { ContentPart } from '@aidex/core';
import type { Tool, ToolRegistry } from '@aidex/tools';
import type { JsonSchema } from '../structured-output/JsonSchema.js';
import type { ToolDeclaration } from './types.js';

type ToolUseContentPart = Extract<ContentPart, { type: 'tool_use' }>;
type ToolResultContentPart = Extract<ContentPart, { type: 'tool_result' }>;

/**
 * Converts `@aidex/tools` `Tool`s into the `ToolDeclaration` shape a
 * `ToolCallingProvider` expects. Declares each tool to the model under its
 * `id`, not its `name` — `id` is the only field `ToolRegistry` guarantees
 * is unique and resolvable via `execute()`; `name` carries no such
 * guarantee (two registered tools may share one). Pair with
 * `resolveToolCalls()` below, which looks tools back up the same way, so a
 * tool call returned by a real model is always resolvable against the
 * registry that declared it.
 */
export function toToolDeclarations(tools: readonly Tool[]): readonly ToolDeclaration[] {
  return tools.map((tool) => ({
    name: tool.id,
    description: tool.description,
    parameters: (tool.inputSchema ?? {}) as JsonSchema,
  }));
}

/**
 * Resolves one round of provider-requested tool calls (the `tool_use`
 * `ContentPart`s on a `ToolCallingProvider.generateWithTools()` response)
 * against a `ToolRegistry`, in parallel, returning `tool_result`
 * `ContentPart`s ready to append to the conversation as the next
 * `ConversationTurn` — the caller-driven round trip's
 * "`ToolRegistry.execute()`" step (see this package's README, "Tool
 * calling"). A pure, single-shot function, not a loop: it resolves
 * exactly the calls it's given once and returns; deciding whether and how
 * to continue the conversation remains the caller's job — this is
 * deliberately a foundation, not an autonomous agent runtime.
 *
 * A tool that fails — unregistered id, missing permission, or its own
 * `execute()` rejecting — never throws out of this function. It's caught
 * and returned as a `tool_result` with `isError: true`, the same as any
 * other tool outcome, so the model that requested the call can see and
 * react to the failure rather than the whole round trip aborting over one
 * bad invocation.
 */
export async function resolveToolCalls(
  registry: ToolRegistry,
  toolCalls: readonly ToolUseContentPart[],
  grantedPermissions: readonly string[] = []
): Promise<readonly ToolResultContentPart[]> {
  return Promise.all(
    toolCalls.map(async (call): Promise<ToolResultContentPart> => {
      try {
        const result = await registry.execute(call.name, call.input, grantedPermissions);
        return { type: 'tool_result', toolUseId: call.id, content: JSON.stringify(result) };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return { type: 'tool_result', toolUseId: call.id, content: message, isError: true };
      }
    })
  );
}
