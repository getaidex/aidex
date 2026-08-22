import { describe, expect, it } from 'vitest';
import { ToolRegistry, type Tool } from '@aidex/tools';
import type { ConversationTurn } from './types.js';
import { resolveToolCalls, toToolDeclarations } from './registryBridge.js';
import { StubProvider } from '../stub/StubProvider.js';

/**
 * Row 11 acceptance test — the tool-calling foundation's full,
 * caller-driven round trip, proven end to end with real objects (a real
 * `ToolRegistry`, a real `ToolCallingProvider`), no live vendor
 * credentials:
 *
 *   1. caller supplies tool declarations (toToolDeclarations)
 *   2. provider/model returns a tool call (generateWithTools)
 *   3. caller receives that tool call (response.toolCalls)
 *   4. ToolRegistry executes the requested tool (resolveToolCalls)
 *   5. result is converted into tool_result content (resolveToolCalls)
 *   6. caller/provider performs the next model round-trip (generateWithTools again)
 *
 * Deliberately foundation-level: one request → one tool call → one
 * resolution → one follow-up request. No loop, no autonomous continuation
 * — the caller (this test) drives every step explicitly, proving the
 * primitives compose without this package introducing an agent runtime.
 */
describe('tool-calling round trip (Row 11)', () => {
  it('resolves a real tool call through ToolRegistry and completes the conversation', async () => {
    // 1. A real tool, registered in a real ToolRegistry — never a second registry.
    const weatherTool: Tool<{ city: string }, { tempC: number; city: string }> = {
      id: 'get_weather',
      name: 'Get Weather',
      description: 'Get the current weather for a city',
      inputSchema: { type: 'object', properties: { city: { type: 'string' } }, required: ['city'] },
      execute: async ({ city }) => ({ tempC: 21, city }),
    };
    const registry = new ToolRegistry();
    registry.register(weatherTool);

    // 1. Tool declaration is available to the provider/model.
    const declarations = toToolDeclarations(registry.list());
    expect(declarations).toEqual([
      {
        name: 'get_weather',
        description: 'Get the current weather for a city',
        parameters: { type: 'object', properties: { city: { type: 'string' } }, required: ['city'] },
      },
    ]);

    const provider = new StubProvider();
    const userTurn: ConversationTurn = {
      role: 'user',
      content: [{ type: 'text', text: "What's the weather in Austin?" }],
    };

    // 2 & 3. Provider returns a tool call; caller receives it on the response.
    const firstResponse = await provider.generateWithTools([userTurn], declarations);
    expect(firstResponse.toolCalls).toBeDefined();
    const toolCalls = firstResponse.toolCalls ?? [];
    expect(toolCalls).toHaveLength(1);
    const [call] = toolCalls;
    expect(call.type).toBe('tool_use');

    // 4 & 5. ToolRegistry executes the requested tool; result becomes tool_result content.
    const toolUseCalls = toolCalls.filter((part): part is Extract<typeof part, { type: 'tool_use' }> => part.type === 'tool_use');
    const toolResults = await resolveToolCalls(registry, toolUseCalls);
    expect(toolResults).toHaveLength(1);
    expect(toolResults[0].type).toBe('tool_result');
    expect(toolResults[0].isError).toBeUndefined();
    expect(toolResults[0].toolUseId).toBe(call.id);
    // StubProvider's deterministic tool call always requests with an empty
    // `input: {}` (it doesn't parse the user's text), so `city` is
    // undefined here and JSON.stringify drops it — this proves the real
    // execute() ran and its actual return value was serialized, not a
    // canned/hardcoded string.
    expect(toolResults[0].content).toBe(JSON.stringify({ tempC: 21 }));

    // 6. Tool result is supplied back for the next model round trip.
    const assistantTurn: ConversationTurn = { role: 'assistant', content: toolUseCalls };
    const toolTurn: ConversationTurn = { role: 'tool', content: toolResults };
    const finalResponse = await provider.generateWithTools([userTurn, assistantTurn, toolTurn], declarations);

    // Final provider response is obtained — no further tool call, real text content.
    expect(finalResponse.toolCalls).toBeUndefined();
    expect(finalResponse.content.length).toBeGreaterThan(0);
  });

  it('feeds back an isError tool_result when the requested tool is not registered, without throwing or looping', async () => {
    const registry = new ToolRegistry(); // deliberately empty
    const provider = new StubProvider();
    const userTurn: ConversationTurn = { role: 'user', content: [{ type: 'text', text: 'call a tool' }] };
    const declarations = toToolDeclarations([
      { id: 'get_weather', name: 'Get Weather', description: 'unused', execute: async () => undefined },
    ]);

    const response = await provider.generateWithTools([userTurn], declarations);
    const toolUseCalls = (response.toolCalls ?? []).filter(
      (part): part is Extract<typeof part, { type: 'tool_use' }> => part.type === 'tool_use'
    );

    const results = await resolveToolCalls(registry, toolUseCalls);

    expect(results).toHaveLength(1);
    expect(results[0].isError).toBe(true);
  });
});
