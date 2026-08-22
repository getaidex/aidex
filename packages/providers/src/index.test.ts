import { describe, expect, it } from 'vitest';
import type { Provider } from '@aidex/core';
import {
  GeminiProvider,
  StubProvider,
  StructuredOutputStrategy,
  StructuredOutputUnsupportedError,
  StructuredOutputValidationError,
  isStructuredOutputProvider,
  isToolCallingProvider,
  ProviderCapability,
  type ConversationTurn,
  type JsonSchema,
  type ToolDeclaration,
} from './index.js';

const schema: JsonSchema = {
  type: 'object',
  properties: { name: { type: 'string' } },
  required: ['name'],
};

describe('@aidex/providers public API (via package barrel)', () => {
  it('runs a full structured-output request through StructuredOutputStrategy + StubProvider, using only barrel exports', async () => {
    const provider = new StubProvider();
    const strategy = new StructuredOutputStrategy<{ name: string }>();

    const result = await strategy.execute(
      { strategy: 'structured-output', input: 'extract a name', options: { schema } },
      { config: { provider }, provider }
    );

    expect(result).toEqual({ name: '' });
  });

  it('reports StubProvider and GeminiProvider as StructuredOutput-capable via the barrel', () => {
    const stub = new StubProvider();
    const gemini = new GeminiProvider({ apiKey: 'test-key' });

    expect(stub.getCapabilities()[ProviderCapability.StructuredOutput]).toBe(true);
    expect(gemini.getCapabilities()[ProviderCapability.StructuredOutput]).toBe(true);
    expect(isStructuredOutputProvider(stub)).toBe(true);
    expect(isStructuredOutputProvider(gemini)).toBe(true);
  });

  it('rejects a plain text-only Provider with StructuredOutputUnsupportedError via the barrel', async () => {
    const plainProvider: Provider = { name: 'plain', async generate() { return { content: 'x' }; } };
    const strategy = new StructuredOutputStrategy();

    await expect(
      strategy.execute(
        { strategy: 'structured-output', input: 'x', options: { schema } },
        { config: { provider: plainProvider }, provider: plainProvider }
      )
    ).rejects.toBeInstanceOf(StructuredOutputUnsupportedError);
  });

  it('surfaces invalid structured output as StructuredOutputValidationError via the barrel', async () => {
    const provider = new StubProvider();
    const strategy = new StructuredOutputStrategy();

    await expect(
      strategy.execute(
        {
          strategy: 'structured-output',
          input: `describe ${StubProvider.SCHEMA_MISMATCH_TRIGGER}`,
          options: { schema },
        },
        { config: { provider }, provider }
      )
    ).rejects.toBeInstanceOf(StructuredOutputValidationError);
  });

  it('exports OpenAIProvider, ClaudeProvider, and OpenRouterProvider', async () => {
    const mod = await import('./index.js');
    expect(mod.OpenAIProvider).toBeDefined();
    expect(mod.ClaudeProvider).toBeDefined();
    expect(mod.OpenRouterProvider).toBeDefined();
  });

  it('exports routing primitives', async () => {
    const mod = await import('./index.js');
    expect(mod.resolveRouting).toBeDefined();
  });

  it('reports GeminiProvider and StubProvider as FunctionCalling-capable via isToolCallingProvider and getCapabilities (Row 11: StubProvider now implements generateWithTools() too)', () => {
    const gemini = new GeminiProvider({ apiKey: 'test-key' });
    const stub = new StubProvider();

    expect(isToolCallingProvider(gemini)).toBe(true);
    expect(gemini.getCapabilities()[ProviderCapability.FunctionCalling]).toBe(true);
    expect(isToolCallingProvider(stub)).toBe(true);
    expect(stub.getCapabilities()[ProviderCapability.FunctionCalling]).toBe(true);
  });

  it('isToolCallingProvider still returns false for a Provider that genuinely has no generateWithTools()', () => {
    const bareProvider: Provider = { name: 'bare', generate: async () => ({ content: '' }) };

    expect(isToolCallingProvider(bareProvider)).toBe(false);
  });

  it('ToolDeclaration/ConversationTurn compose through the barrel into a real ToolCallingProvider method call shape', () => {
    const tool: ToolDeclaration = {
      name: 'get_weather',
      description: 'Get current weather',
      parameters: { type: 'object', properties: { location: { type: 'string' } } },
    };
    const turns: readonly ConversationTurn[] = [
      { role: 'user', content: [{ type: 'text', text: 'weather in nyc?' }] },
    ];
    const gemini = new GeminiProvider({ apiKey: 'test-key' });

    expect(tool.name).toBe('get_weather');
    expect(turns).toHaveLength(1);
    expect(isToolCallingProvider(gemini)).toBe(true);
    // Not invoked — no mocked client in this suite, and the point here is
    // only that the barrel's exported types/guard compose into a real
    // ToolCallingProvider call shape (this line is a compile-time check as
    // much as a runtime one).
    expect(typeof gemini.generateWithTools).toBe('function');
  });
});
