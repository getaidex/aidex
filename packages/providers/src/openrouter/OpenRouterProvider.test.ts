import { beforeEach, describe, expect, it, vi } from 'vitest';

const createMock = vi.fn();

vi.mock('openai', async (importOriginal) => {
  const actual = await importOriginal<typeof import('openai')>();
  // Same reattachment as OpenAIProvider.test.ts (Task 6) — see that file's
  // comment for why `APIError` must be reattached onto the mock constructor.
  const MockedOpenAI = vi.fn().mockImplementation((config: { apiKey?: string; baseURL?: string }) => ({
    __config: config,
    chat: { completions: { create: createMock } },
  })) as unknown as typeof actual.default;
  MockedOpenAI.APIError = actual.default.APIError;
  return { ...actual, default: MockedOpenAI };
});

const { OpenRouterProvider } = await import('./OpenRouterProvider.js');
const OpenAI = (await import('openai')).default;
const { InvalidRoutingConfigError } = await import('./routing.js');
const { ObservabilityBus } = await import('@aidex/observability');
const { ProviderRateLimitError } = await import('../shared/errors.js');

describe('OpenRouterProvider', () => {
  beforeEach(() => {
    createMock.mockReset();
    vi.mocked(OpenAI).mockClear();
  });

  describe('construction', () => {
    it('exposes the "openrouter" name', () => {
      expect(new OpenRouterProvider({ apiKey: 'test-key' }).name).toBe('openrouter');
    });

    it('points the SDK client at the OpenRouter base URL on first use', async () => {
      createMock.mockResolvedValue({ id: 'x', model: 'anthropic/claude-3.5-sonnet', choices: [{ message: { content: 'ok' } }] });
      await new OpenRouterProvider({ apiKey: 'test-key' }).generate({ content: 'hi' });
      expect(OpenAI).toHaveBeenCalledWith({
        apiKey: 'test-key',
        baseURL: 'https://openrouter.ai/api/v1',
      });
    });

    it('does not construct the SDK client (and does not throw) until generate() is called', () => {
      expect(() => new OpenRouterProvider()).not.toThrow();
      expect(OpenAI).not.toHaveBeenCalled();
    });
  });

  describe('generate() — routing modes', () => {
    it('defaults to auto routing (model: "openrouter/auto") when unconfigured', async () => {
      createMock.mockResolvedValue({ id: 'x', model: 'anthropic/claude-3.5-sonnet', choices: [{ message: { content: 'ok' } }] });
      await new OpenRouterProvider({ apiKey: 'test-key' }).generate({ content: 'hi' });
      expect(createMock).toHaveBeenCalledWith(
        expect.objectContaining({ model: 'openrouter/auto' }),
        expect.objectContaining({ headers: { 'X-OpenRouter-Metadata': 'enabled' } })
      );
    });

    it('sends a specific model as-is when configured', async () => {
      createMock.mockResolvedValue({ id: 'x', model: 'openai/gpt-5-nano', choices: [{ message: { content: 'ok' } }] });
      await new OpenRouterProvider({ apiKey: 'test-key', model: 'openai/gpt-5-nano' }).generate({ content: 'hi' });
      expect(createMock).toHaveBeenCalledWith(expect.objectContaining({ model: 'openai/gpt-5-nano' }), expect.anything());
    });

    it('sends a :free model as-is under free routing', async () => {
      createMock.mockResolvedValue({ id: 'x', model: 'x:free', choices: [{ message: { content: 'ok' } }] });
      await new OpenRouterProvider({ apiKey: 'test-key', model: 'meta-llama/x:free' }).generate({ content: 'hi' });
      expect(createMock).toHaveBeenCalledWith(
        expect.objectContaining({ model: 'meta-llama/x:free' }),
        expect.anything()
      );
    });

    it('sends the fallback models array when routing.mode is "fallback"', async () => {
      createMock.mockResolvedValue({ id: 'x', model: 'openai/gpt-5-nano', choices: [{ message: { content: 'ok' } }] });
      await new OpenRouterProvider({
        apiKey: 'test-key',
        routing: { mode: 'fallback', models: ['openai/gpt-5-nano', 'anthropic/claude-haiku-4.5'] },
      }).generate({ content: 'hi' });
      expect(createMock).toHaveBeenCalledWith(
        expect.objectContaining({ models: ['openai/gpt-5-nano', 'anthropic/claude-haiku-4.5'] }),
        expect.anything()
      );
    });

    it('rejects with InvalidRoutingConfigError for free mode with no model, without calling the SDK', async () => {
      await expect(
        new OpenRouterProvider({ apiKey: 'test-key', routing: { mode: 'free' } }).generate({ content: 'hi' })
      ).rejects.toBeInstanceOf(InvalidRoutingConfigError);
      expect(createMock).not.toHaveBeenCalled();
    });

    it('rejects with InvalidRoutingConfigError for specific mode with no model, without calling the SDK', async () => {
      await expect(
        new OpenRouterProvider({ apiKey: 'test-key', routing: { mode: 'specific' } }).generate({ content: 'hi' })
      ).rejects.toBeInstanceOf(InvalidRoutingConfigError);
      expect(createMock).not.toHaveBeenCalled();
    });

    it('rejects with InvalidRoutingConfigError for explicit free mode when the configured model lacks the ":free" suffix, without calling the SDK', async () => {
      await expect(
        new OpenRouterProvider({
          apiKey: 'test-key',
          model: 'openai/gpt-4o',
          routing: { mode: 'free' },
        }).generate({ content: 'hi' })
      ).rejects.toBeInstanceOf(InvalidRoutingConfigError);
      expect(createMock).not.toHaveBeenCalled();
    });

    it('sends providerPreferences as the provider request field', async () => {
      createMock.mockResolvedValue({ id: 'x', model: 'openai/gpt-5-nano', choices: [{ message: { content: 'ok' } }] });
      await new OpenRouterProvider({
        apiKey: 'test-key',
        model: 'openai/gpt-5-nano',
        providerPreferences: { order: ['openai', 'azure'], allowFallbacks: false },
      }).generate({ content: 'hi' });
      expect(createMock).toHaveBeenCalledWith(
        expect.objectContaining({ provider: { order: ['openai', 'azure'], allow_fallbacks: false } }),
        expect.anything()
      );
    });
  });

  describe('generate() — actual execution metadata', () => {
    it('reports requestedModel, actualModel, and routingMode', async () => {
      createMock.mockResolvedValue({ id: 'x', model: 'anthropic/claude-3.5-sonnet', choices: [{ message: { content: 'ok' } }] });
      const response = await new OpenRouterProvider({ apiKey: 'test-key' }).generate({ content: 'hi' });
      expect(response.metadata).toMatchObject({
        requestedModel: 'openrouter/auto',
        actualModel: 'anthropic/claude-3.5-sonnet',
        routingMode: 'auto',
      });
    });

    it('surfaces requestedModel/actualModel/actualProvider/routingMode on the provider observability event', async () => {
      createMock.mockResolvedValue({
        id: 'x',
        model: 'anthropic/claude-3.5-sonnet',
        choices: [{ message: { content: 'ok' } }],
        openrouter_metadata: {
          requested: 'openrouter/auto',
          strategy: 'auto',
          attempt: 1,
          endpoints: { total: 1, available: [{ provider: 'Anthropic', model: 'anthropic/claude-3.5-sonnet', selected: true }] },
        },
      });
      const bus = new ObservabilityBus();
      const events: { event: string; metadata?: Record<string, unknown> }[] = [];
      bus.subscribe((e) => events.push(e));
      await new OpenRouterProvider({ apiKey: 'test-key', observability: bus }).generate({ content: 'hi' });

      const providerEvent = events.find((e) => e.event === 'provider');
      expect(providerEvent?.metadata).toMatchObject({
        provider: 'openrouter',
        requestedModel: 'openrouter/auto',
        actualModel: 'anthropic/claude-3.5-sonnet',
        actualProvider: 'Anthropic',
        routingMode: 'auto',
        success: true,
      });
    });

    it('reports actualProvider when openrouter_metadata identifies the selected endpoint', async () => {
      createMock.mockResolvedValue({
        id: 'x',
        model: 'anthropic/claude-3.5-sonnet',
        choices: [{ message: { content: 'ok' } }],
        openrouter_metadata: {
          requested: 'openrouter/auto',
          strategy: 'auto',
          attempt: 1,
          endpoints: { total: 1, available: [{ provider: 'Anthropic', model: 'anthropic/claude-3.5-sonnet', selected: true }] },
        },
      });
      const response = await new OpenRouterProvider({ apiKey: 'test-key' }).generate({ content: 'hi' });
      expect(response.metadata?.actualProvider).toBe('Anthropic');
    });

    it('leaves actualProvider undefined (never guessed from the model string) when openrouter_metadata is absent', async () => {
      createMock.mockResolvedValue({ id: 'x', model: 'anthropic/claude-3.5-sonnet', choices: [{ message: { content: 'ok' } }] });
      const response = await new OpenRouterProvider({ apiKey: 'test-key' }).generate({ content: 'hi' });
      expect(response.metadata?.actualProvider).toBeUndefined();
    });
  });

  describe('observability — cost preference', () => {
    it('prefers gateway-reported cost over a locally configured pricing estimate', async () => {
      createMock.mockResolvedValue({
        id: 'x',
        model: 'anthropic/claude-3.5-sonnet',
        choices: [{ message: { content: 'ok' } }],
        usage: { prompt_tokens: 1_000_000, completion_tokens: 500_000, total_tokens: 1_500_000, cost: 0.0042 },
      });
      const bus = new ObservabilityBus();
      const events: { event: string; metadata?: Record<string, unknown> }[] = [];
      bus.subscribe((e) => events.push(e));
      await new OpenRouterProvider({
        apiKey: 'test-key',
        observability: bus,
        pricing: { inputPricePerMillion: 999, outputPricePerMillion: 999 },
      }).generate({ content: 'hi' });

      const costEvents = events.filter((e) => e.event === 'cost');
      expect(costEvents).toHaveLength(1);
      // Must use the same `totalCost` key the estimate path below uses —
      // AdminController and every other consumer aggregate cost events by
      // reading `metadata.totalCost` only, so a differently-named key here
      // is silently dropped from every cost total.
      expect(costEvents[0]?.metadata).toMatchObject({ totalCost: 0.0042 });
    });

    it('falls back to CostEstimator when the gateway does not report cost', async () => {
      createMock.mockResolvedValue({
        id: 'x',
        model: 'anthropic/claude-3.5-sonnet',
        choices: [{ message: { content: 'ok' } }],
        usage: { prompt_tokens: 1_000_000, completion_tokens: 500_000, total_tokens: 1_500_000 },
      });
      const bus = new ObservabilityBus();
      const events: { event: string; metadata?: Record<string, unknown> }[] = [];
      bus.subscribe((e) => events.push(e));
      await new OpenRouterProvider({
        apiKey: 'test-key',
        observability: bus,
        pricing: { inputPricePerMillion: 2, outputPricePerMillion: 4 },
      }).generate({ content: 'hi' });

      const costEvent = events.find((e) => e.event === 'cost');
      expect(costEvent?.metadata).toMatchObject({ inputCost: 2, outputCost: 2, totalCost: 4 });
    });
  });

  describe('getCapabilities()', () => {
    it('reports text-generation, model-routing, and provider-routing as supported', () => {
      expect(new OpenRouterProvider({ apiKey: 'test-key' }).getCapabilities()).toEqual({
        'text-generation': true,
        'structured-output': false,
        'image-generation': false,
        'image-understanding': false,
        embeddings: false,
        streaming: false,
        'tool-calling': false,
        'function-calling': false,
        'json-output': false,
        'multimodal-input': false,
        'model-routing': true,
        'provider-routing': true,
      });
    });
  });

  describe('error translation', () => {
    it('translates a 429 APIError into ProviderRateLimitError', async () => {
      const OpenAIModule = await import('openai');
      createMock.mockRejectedValue(new OpenAIModule.default.APIError(429, { message: 'slow down' }, 'slow down', undefined));
      await expect(
        new OpenRouterProvider({ apiKey: 'test-key' }).generate({ content: 'hi' })
      ).rejects.toBeInstanceOf(ProviderRateLimitError);
    });

    it('never translates our own AbortedError', async () => {
      const controller = new AbortController();
      controller.abort();
      await expect(
        new OpenRouterProvider({ apiKey: 'test-key' }).generate({ content: 'hi' }, { signal: controller.signal })
      ).rejects.not.toBeInstanceOf(ProviderRateLimitError);
    });
  });

  describe('observability — failure paths', () => {
    it('records a provider(success:false)/duration/error event when routing validation fails, without calling the SDK', async () => {
      const bus = new ObservabilityBus();
      const events: { event: string; metadata?: Record<string, unknown> }[] = [];
      bus.subscribe((e) => events.push(e));

      await expect(
        new OpenRouterProvider({
          apiKey: 'test-key',
          observability: bus,
          routing: { mode: 'specific' },
        }).generate({ content: 'hi' })
      ).rejects.toBeInstanceOf(InvalidRoutingConfigError);

      expect(createMock).not.toHaveBeenCalled();
      const eventNames = events.map((e) => e.event);
      expect(eventNames).toEqual(expect.arrayContaining(['provider', 'duration', 'error']));

      const providerEvent = events.find((e) => e.event === 'provider');
      expect(providerEvent?.metadata).toMatchObject({ provider: 'openrouter', success: false });

      const errorEvent = events.find((e) => e.event === 'error');
      expect(errorEvent?.metadata?.error).toBeInstanceOf(InvalidRoutingConfigError);
    });

    it('includes the requested model in provider/duration/error events when the SDK call itself fails', async () => {
      const OpenAIModule = await import('openai');
      createMock.mockRejectedValue(new OpenAIModule.default.APIError(429, { message: 'slow down' }, 'slow down', undefined));
      const bus = new ObservabilityBus();
      const events: { event: string; metadata?: Record<string, unknown> }[] = [];
      bus.subscribe((e) => events.push(e));

      await expect(
        new OpenRouterProvider({
          apiKey: 'test-key',
          model: 'openai/gpt-5-nano',
          observability: bus,
        }).generate({ content: 'hi' })
      ).rejects.toBeInstanceOf(ProviderRateLimitError);

      const providerEvent = events.find((e) => e.event === 'provider');
      expect(providerEvent?.metadata).toMatchObject({ model: 'openai/gpt-5-nano', success: false });

      const durationEvent = events.find((e) => e.event === 'duration');
      expect(durationEvent?.metadata).toMatchObject({ model: 'openai/gpt-5-nano' });

      const errorEvent = events.find((e) => e.event === 'error');
      expect(errorEvent?.metadata).toMatchObject({ model: 'openai/gpt-5-nano' });
    });
  });

  describe('secret safety', () => {
    it('never includes the apiKey in a translated error message', async () => {
      const SECRET = 'TEST_SECRET_SHOULD_NEVER_APPEAR';
      const OpenAIModule = await import('openai');
      createMock.mockRejectedValue(new OpenAIModule.default.APIError(401, { message: 'bad key' }, 'bad key', undefined));
      const error = await new OpenRouterProvider({ apiKey: SECRET })
        .generate({ content: 'hi' })
        .catch((e: unknown) => e);
      expect(String((error as Error).message)).not.toContain(SECRET);
      expect(JSON.stringify(error, Object.getOwnPropertyNames(error))).not.toContain(SECRET);
    });
  });
});
