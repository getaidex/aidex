import { beforeEach, describe, expect, it, vi } from 'vitest';

const createMock = vi.fn();

vi.mock('@anthropic-ai/sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@anthropic-ai/sdk')>();
  // Same reattachment as OpenAIProvider.test.ts: `Anthropic.APIError` is a
  // static on the real default-exported class, lost if `default` is
  // replaced wholesale.
  const MockedAnthropic = vi.fn().mockImplementation((config: { apiKey?: string }) => ({
    __config: config,
    messages: { create: createMock },
  })) as unknown as typeof actual.default;
  MockedAnthropic.APIError = actual.default.APIError;
  return { ...actual, default: MockedAnthropic };
});

const { ClaudeProvider } = await import('./ClaudeProvider.js');
const Anthropic = (await import('@anthropic-ai/sdk')).default;
const { ObservabilityBus } = await import('@aidex/observability');
const { ProviderAuthenticationError } = await import('../shared/errors.js');

describe('ClaudeProvider', () => {
  beforeEach(() => {
    createMock.mockReset();
    vi.mocked(Anthropic).mockClear();
  });

  describe('construction', () => {
    it('exposes the "claude" name', () => {
      expect(new ClaudeProvider({ apiKey: 'test-key' }).name).toBe('claude');
    });

    it('constructs the SDK client with the configured apiKey', () => {
      new ClaudeProvider({ apiKey: 'test-key' });
      expect(Anthropic).toHaveBeenCalledWith({ apiKey: 'test-key' });
    });

    it('does not require config at all', () => {
      expect(() => new ClaudeProvider()).not.toThrow();
    });
  });

  describe('generate() — request translation', () => {
    it('sends the default model and default max_tokens when unconfigured', async () => {
      createMock.mockResolvedValue({
        id: 'msg_1',
        model: 'claude-haiku-4-5-20251001',
        content: [{ type: 'text', text: 'ok' }],
      });
      await new ClaudeProvider({ apiKey: 'test-key' }).generate({ content: 'hi' });
      expect(createMock).toHaveBeenCalledWith(
        expect.objectContaining({ model: 'claude-haiku-4-5-20251001', max_tokens: 1024 }),
        expect.anything()
      );
    });

    it('uses configured model and maxOutputTokens', async () => {
      createMock.mockResolvedValue({
        id: 'msg_1',
        model: 'claude-opus-4-8',
        content: [{ type: 'text', text: 'ok' }],
      });
      await new ClaudeProvider({ apiKey: 'test-key', model: 'claude-opus-4-8', maxOutputTokens: 2048 }).generate({
        content: 'hi',
      });
      expect(createMock).toHaveBeenCalledWith(
        expect.objectContaining({ model: 'claude-opus-4-8', max_tokens: 2048 }),
        expect.anything()
      );
    });
  });

  describe('generate() — response mapping', () => {
    it('maps the text content block and reports requestedModel/actualModel', async () => {
      createMock.mockResolvedValue({
        id: 'msg_1',
        model: 'claude-haiku-4-5-20251001',
        stop_reason: 'end_turn',
        content: [{ type: 'text', text: 'hi back' }],
      });
      const response = await new ClaudeProvider({ apiKey: 'test-key' }).generate({ content: 'hi' });
      expect(response.content).toBe('hi back');
      expect(response.metadata).toMatchObject({
        provider: 'claude',
        requestedModel: 'claude-haiku-4-5-20251001',
        actualModel: 'claude-haiku-4-5-20251001',
      });
    });
  });

  describe('generateWithTools()', () => {
    const GET_WEATHER = {
      name: 'get_weather',
      description: 'Get current weather',
      parameters: { type: 'object' as const, properties: { location: { type: 'string' as const } } },
    };
    const USER_TURN = { role: 'user' as const, content: [{ type: 'text' as const, text: 'weather in nyc?' }] };

    it('declares the given tools and sends the turn history', async () => {
      createMock.mockResolvedValue({
        id: 'msg_1',
        model: 'claude-haiku-4-5-20251001',
        content: [{ type: 'text', text: 'ok' }],
      });

      await new ClaudeProvider({ apiKey: 'test-key' }).generateWithTools([USER_TURN], [GET_WEATHER]);

      expect(createMock).toHaveBeenCalledWith(
        expect.objectContaining({
          tools: [expect.objectContaining({ name: 'get_weather' })],
        }),
        expect.anything()
      );
    });

    it('populates ProviderResponse.toolCalls when the model returns a tool_use block', async () => {
      createMock.mockResolvedValue({
        id: 'msg_1',
        model: 'claude-haiku-4-5-20251001',
        content: [{ type: 'tool_use', id: 'toolu_1', name: 'get_weather', input: { location: 'nyc' } }],
      });

      const response = await new ClaudeProvider({ apiKey: 'test-key' }).generateWithTools([USER_TURN], [GET_WEATHER]);

      expect(response.toolCalls).toEqual([
        { type: 'tool_use', id: 'toolu_1', name: 'get_weather', input: { location: 'nyc' } },
      ]);
    });

    it('still returns a normal text response when the model does not call a tool', async () => {
      createMock.mockResolvedValue({
        id: 'msg_1',
        model: 'claude-haiku-4-5-20251001',
        content: [{ type: 'text', text: 'no tool needed' }],
      });

      const response = await new ClaudeProvider({ apiKey: 'test-key' }).generateWithTools([USER_TURN], [GET_WEATHER]);

      expect(response.content).toBe('no tool needed');
      expect(response.toolCalls).toBeUndefined();
    });

    it('supports a caller sending a tool-result turn as a continuation', async () => {
      createMock.mockResolvedValue({
        id: 'msg_2',
        model: 'claude-haiku-4-5-20251001',
        content: [{ type: 'text', text: 'it is sunny' }],
      });
      const assistantTurn = {
        role: 'assistant' as const,
        content: [{ type: 'tool_use' as const, id: 'toolu_1', name: 'get_weather', input: { location: 'nyc' } }],
      };
      const toolTurn = {
        role: 'tool' as const,
        content: [{ type: 'tool_result' as const, toolUseId: 'toolu_1', content: '72F and sunny' }],
      };

      const response = await new ClaudeProvider({ apiKey: 'test-key' }).generateWithTools(
        [USER_TURN, assistantTurn, toolTurn],
        [GET_WEATHER]
      );

      expect(response.content).toBe('it is sunny');
      expect(createMock).toHaveBeenCalledWith(
        expect.objectContaining({
          messages: [
            { role: 'user', content: [{ type: 'text', text: 'weather in nyc?' }] },
            {
              role: 'assistant',
              content: [{ type: 'tool_use', id: 'toolu_1', name: 'get_weather', input: { location: 'nyc' } }],
            },
            {
              role: 'user',
              content: [{ type: 'tool_result', tool_use_id: 'toolu_1', content: '72F and sunny' }],
            },
          ],
        }),
        expect.anything()
      );
    });

    it('translates vendor errors the same way generate() does', async () => {
      const AnthropicModule = await import('@anthropic-ai/sdk');
      createMock.mockRejectedValue(
        new AnthropicModule.default.APIError(401, { message: 'bad key' }, 'bad key', undefined)
      );

      await expect(
        new ClaudeProvider({ apiKey: 'test-key' }).generateWithTools([USER_TURN], [GET_WEATHER])
      ).rejects.toBeInstanceOf(ProviderAuthenticationError);
    });
  });

  describe('generate() — error handling', () => {
    it('translates a 401 APIError into ProviderAuthenticationError', async () => {
      const AnthropicModule = await import('@anthropic-ai/sdk');
      createMock.mockRejectedValue(
        new AnthropicModule.default.APIError(401, { message: 'bad key' }, 'bad key', undefined)
      );
      await expect(
        new ClaudeProvider({ apiKey: 'test-key' }).generate({ content: 'hi' })
      ).rejects.toBeInstanceOf(ProviderAuthenticationError);
    });
  });

  describe('observability integration', () => {
    it('records provider/duration/tokens on a successful call', async () => {
      createMock.mockResolvedValue({
        id: 'msg_1',
        model: 'claude-haiku-4-5-20251001',
        content: [{ type: 'text', text: 'ok' }],
        usage: { input_tokens: 10, output_tokens: 20 },
      });
      const bus = new ObservabilityBus();
      const events: { event: string }[] = [];
      bus.subscribe((e) => events.push(e));
      await new ClaudeProvider({ apiKey: 'test-key', observability: bus }).generate({ content: 'hi' });
      expect(events.map((e) => e.event)).toEqual(expect.arrayContaining(['provider', 'duration', 'tokens']));

      const providerEvent = events.find((e) => e.event === 'provider');
      expect(providerEvent?.metadata).toMatchObject({
        provider: 'claude',
        model: 'claude-haiku-4-5-20251001',
        requestedModel: 'claude-haiku-4-5-20251001',
        actualModel: 'claude-haiku-4-5-20251001',
        success: true,
      });
    });
  });

  describe('getCapabilities()', () => {
    it('reports text-generation and function-calling as supported — tool-calling (provider-native/agentic) and structured-output remain false', () => {
      expect(new ClaudeProvider({ apiKey: 'test-key' }).getCapabilities()).toEqual({
        'text-generation': true,
        'structured-output': false,
        'image-generation': false,
        'image-understanding': false,
        embeddings: false,
        streaming: false,
        'tool-calling': false,
        'function-calling': true,
        'json-output': false,
        'multimodal-input': false,
        'model-routing': false,
        'provider-routing': false,
      });
    });
  });

  describe('getModalityCapabilities()', () => {
    it('reports inline+url image and inline PDF file support, matching mapping.ts', () => {
      const provider = new ClaudeProvider({ apiKey: 'test-key' });

      expect(provider.getModalityCapabilities()).toEqual({
        text: { supported: true },
        image: { supported: true, mimeTypes: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'] },
        file: { supported: true, mimeTypes: ['application/pdf'] },
      });
    });
  });

  describe('secret safety', () => {
    it('never includes the apiKey in a translated error message', async () => {
      const SECRET = 'TEST_SECRET_SHOULD_NEVER_APPEAR';
      const AnthropicModule = await import('@anthropic-ai/sdk');
      createMock.mockRejectedValue(
        new AnthropicModule.default.APIError(401, { message: 'bad key' }, 'bad key', undefined)
      );
      const error = await new ClaudeProvider({ apiKey: SECRET })
        .generate({ content: 'hi' })
        .catch((e: unknown) => e);
      expect(String((error as Error).message)).not.toContain(SECRET);
      expect(JSON.stringify(error, Object.getOwnPropertyNames(error))).not.toContain(SECRET);
    });
  });
});
