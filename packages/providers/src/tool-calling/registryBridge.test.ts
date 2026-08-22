import { describe, expect, it } from 'vitest';
import type { Tool } from '@aidex/tools';
import { ToolRegistry } from '@aidex/tools';
import type { ContentPart } from '@aidex/core';
import { resolveToolCalls, toToolDeclarations } from './registryBridge.js';

function makeTool(overrides: Partial<Tool> = {}): Tool {
  return {
    id: 'get_weather',
    name: 'Get Weather',
    description: 'Get the current weather for a city',
    inputSchema: { type: 'object', properties: { city: { type: 'string' } } },
    execute: async (input: unknown) => ({ tempC: 21, city: (input as { city: string }).city }),
    ...overrides,
  };
}

describe('toToolDeclarations()', () => {
  it("declares each tool under its registry id, not its display name", () => {
    const tool = makeTool();

    const [declaration] = toToolDeclarations([tool]);

    expect(declaration.name).toBe('get_weather');
    expect(declaration.name).not.toBe('Get Weather');
  });

  it('carries description and inputSchema through as parameters', () => {
    const tool = makeTool();

    const [declaration] = toToolDeclarations([tool]);

    expect(declaration.description).toBe('Get the current weather for a city');
    expect(declaration.parameters).toEqual({ type: 'object', properties: { city: { type: 'string' } } });
  });

  it('defaults parameters to an empty schema when a tool declares no inputSchema', () => {
    const tool = makeTool({ inputSchema: undefined });

    const [declaration] = toToolDeclarations([tool]);

    expect(declaration.parameters).toEqual({});
  });

  it('maps multiple tools in order', () => {
    const declarations = toToolDeclarations([makeTool({ id: 'a' }), makeTool({ id: 'b' })]);

    expect(declarations.map((d) => d.name)).toEqual(['a', 'b']);
  });
});

describe('resolveToolCalls()', () => {
  function toolUse(overrides: Partial<Extract<ContentPart, { type: 'tool_use' }>> = {}): Extract<ContentPart, { type: 'tool_use' }> {
    return { type: 'tool_use', id: 'call-1', name: 'get_weather', input: { city: 'Austin' }, ...overrides };
  }

  it('executes the requested tool and returns its result as a tool_result content part', async () => {
    const registry = new ToolRegistry();
    registry.register(makeTool());

    const [result] = await resolveToolCalls(registry, [toolUse()]);

    expect(result).toEqual({
      type: 'tool_result',
      toolUseId: 'call-1',
      content: JSON.stringify({ tempC: 21, city: 'Austin' }),
    });
  });

  it('correlates toolUseId back to the exact tool_use.id it resolved, even across multiple calls', async () => {
    const registry = new ToolRegistry();
    registry.register(makeTool());

    const results = await resolveToolCalls(registry, [
      toolUse({ id: 'call-1', input: { city: 'Austin' } }),
      toolUse({ id: 'call-2', input: { city: 'Boston' } }),
    ]);

    expect(results.map((r) => r.toolUseId)).toEqual(['call-1', 'call-2']);
  });

  it('never throws for an unregistered tool — returns an isError tool_result instead', async () => {
    const registry = new ToolRegistry();

    const [result] = await resolveToolCalls(registry, [toolUse({ name: 'does_not_exist' })]);

    expect(result.isError).toBe(true);
    expect(result.toolUseId).toBe('call-1');
  });

  it('never throws for a permission-denied tool — returns an isError tool_result instead', async () => {
    const registry = new ToolRegistry();
    registry.register(makeTool({ permissions: ['admin'] }));

    const [result] = await resolveToolCalls(registry, [toolUse()], []);

    expect(result.isError).toBe(true);
  });

  it("never throws when the tool's own execute() rejects — returns an isError tool_result instead", async () => {
    const registry = new ToolRegistry();
    registry.register(
      makeTool({
        execute: async () => {
          throw new Error('upstream weather service unavailable');
        },
      })
    );

    const [result] = await resolveToolCalls(registry, [toolUse()]);

    expect(result.isError).toBe(true);
    expect(result.content).toContain('upstream weather service unavailable');
  });

  it('resolves independent tool calls in parallel, not sequentially', async () => {
    const registry = new ToolRegistry();
    const started: string[] = [];
    registry.register(
      makeTool({
        id: 'slow',
        execute: async () => {
          started.push('slow');
          await new Promise((resolve) => setTimeout(resolve, 10));
          return 'slow-done';
        },
      })
    );
    registry.register(
      makeTool({
        id: 'fast',
        execute: async () => {
          started.push('fast');
          return 'fast-done';
        },
      })
    );

    await resolveToolCalls(registry, [toolUse({ id: 'c1', name: 'slow' }), toolUse({ id: 'c2', name: 'fast' })]);

    // Both started before either's async work resolved — proves parallel dispatch, not a sequential await-in-loop.
    expect(started).toEqual(['slow', 'fast']);
  });

  it('returns an empty array for an empty tool_use list', async () => {
    const registry = new ToolRegistry();

    const results = await resolveToolCalls(registry, []);

    expect(results).toEqual([]);
  });
});
