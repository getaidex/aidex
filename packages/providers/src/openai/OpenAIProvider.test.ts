import { beforeEach, describe, expect, it, vi } from 'vitest';

const createMock = vi.fn();

vi.mock('openai', async (importOriginal) => {
  const actual = await importOriginal<typeof import('openai')>();
  // `OpenAI.APIError` is a static property on the real default-exported
  // class, not a separate named export — replacing `default` wholesale
  // would silently drop it, breaking `instanceof OpenAI.APIError` in
  // errors.ts and this file's own `new OpenAIModule.default.APIError(...)`
  // calls. Reattach it explicitly onto the mock constructor.
  const MockedOpenAI = vi.fn().mockImplementation((config: { apiKey?: string; baseURL?: string }) => ({
    __config: config,
    chat: { completions: { create: createMock } },
  })) as unknown as typeof actual.default;
  MockedOpenAI.APIError = actual.default.APIError;
  return { ...actual, default: MockedOpenAI };
});

const { OpenAIProvider } = await import('./OpenAIProvider.js');
const OpenAI = (await import('openai')).default;
const { ObservabilityBus } = await import('@aidex/observability');
const { ProviderAuthenticationError, ProviderUnavailableError } = await import('../shared/errors.js');

describe('OpenAIProvider', () => {
  beforeEach(() => {
    createMock.mockReset();
    vi.mocked(OpenAI).mockClear();
  });

  describe('construction', () => {
    it('exposes the "openai" name', () => {
      expect(new OpenAIProvider({ apiKey: 'test-key' }).name).toBe('openai');
    });

    it('passes apiKey and baseURL straight to the SDK client on first use', async () => {
      createMock.mockResolvedValue({ id: 'x', model: 'gpt-5-nano', choices: [{ message: { content: 'ok' } }] });
      await new OpenAIProvider({ apiKey: 'test-key', baseURL: 'https://compat.example.com/v1' }).generate({ content: 'hi' });
      expect(OpenAI).toHaveBeenCalledWith({
        apiKey: 'test-key',
        baseURL: 'https://compat.example.com/v1',
      });
    });

    it('does not construct the SDK client (and does not throw) until generate() is called', () => {
      expect(() => new OpenAIProvider()).not.toThrow();
      expect(OpenAI).not.toHaveBeenCalled();
    });

    it('does not require config at all', () => {
      expect(() => new OpenAIProvider()).not.toThrow();
    });
  });

  describe('generate() — request translation', () => {
    it('sends the default model when none is configured', async () => {
      createMock.mockResolvedValue({ id: 'x', model: 'gpt-5-nano', choices: [{ message: { content: 'ok' } }] });
      await new OpenAIProvider({ apiKey: 'test-key' }).generate({ content: 'hi' });
      expect(createMock).toHaveBeenCalledWith(
        expect.objectContaining({ model: 'gpt-5-nano' }),
        expect.anything()
      );
    });

    it('uses the configured model instead of the default', async () => {
      createMock.mockResolvedValue({ id: 'x', model: 'gpt-4o', choices: [{ message: { content: 'ok' } }] });
      await new OpenAIProvider({ apiKey: 'test-key', model: 'gpt-4o' }).generate({ content: 'hi' });
      expect(createMock).toHaveBeenCalledWith(expect.objectContaining({ model: 'gpt-4o' }), expect.anything());
    });
  });

  describe('generate() — response mapping', () => {
    it('maps the response content and reports requestedModel/actualModel', async () => {
      createMock.mockResolvedValue({
        id: 'x',
        model: 'gpt-5-nano',
        choices: [{ message: { content: 'hi back' }, finish_reason: 'stop' }],
      });
      const response = await new OpenAIProvider({ apiKey: 'test-key' }).generate({ content: 'hi' });
      expect(response.content).toBe('hi back');
      expect(response.metadata).toMatchObject({
        provider: 'openai',
        requestedModel: 'gpt-5-nano',
        actualModel: 'gpt-5-nano',
      });
    });
  });

  describe('generate() — error handling', () => {
    it('translates a 401 APIError into ProviderAuthenticationError', async () => {
      const OpenAIModule = await import('openai');
      createMock.mockRejectedValue(new OpenAIModule.default.APIError(401, { message: 'bad key' }, 'bad key', undefined));
      await expect(
        new OpenAIProvider({ apiKey: 'test-key' }).generate({ content: 'hi' })
      ).rejects.toBeInstanceOf(ProviderAuthenticationError);
    });

    it('never translates our own AbortedError', async () => {
      const controller = new AbortController();
      controller.abort();
      await expect(
        new OpenAIProvider({ apiKey: 'test-key' }).generate({ content: 'hi' }, { signal: controller.signal })
      ).rejects.not.toBeInstanceOf(ProviderUnavailableError);
    });
  });

  describe('observability integration', () => {
    it('records provider/duration/tokens on a successful call', async () => {
      createMock.mockResolvedValue({
        id: 'x',
        model: 'gpt-5-nano',
        choices: [{ message: { content: 'ok' } }],
        usage: { prompt_tokens: 10, completion_tokens: 20, total_tokens: 30 },
      });
      const bus = new ObservabilityBus();
      const events: { event: string; metadata?: Record<string, unknown> }[] = [];
      bus.subscribe((e) => events.push(e));
      await new OpenAIProvider({ apiKey: 'test-key', observability: bus }).generate({ content: 'hi' });
      expect(events.map((e) => e.event)).toEqual(expect.arrayContaining(['provider', 'duration', 'tokens']));

      const providerEvent = events.find((e) => e.event === 'provider');
      expect(providerEvent?.metadata).toMatchObject({
        provider: 'openai',
        model: 'gpt-5-nano',
        requestedModel: 'gpt-5-nano',
        actualModel: 'gpt-5-nano',
        success: true,
      });
    });

    it('records cost only when both usage and pricing are configured', async () => {
      createMock.mockResolvedValue({
        id: 'x',
        model: 'gpt-5-nano',
        choices: [{ message: { content: 'ok' } }],
        usage: { prompt_tokens: 1_000_000, completion_tokens: 500_000, total_tokens: 1_500_000 },
      });
      const bus = new ObservabilityBus();
      const events: { event: string; metadata?: Record<string, unknown> }[] = [];
      bus.subscribe((e) => events.push(e));
      await new OpenAIProvider({
        apiKey: 'test-key',
        observability: bus,
        pricing: { inputPricePerMillion: 2, outputPricePerMillion: 4 },
      }).generate({ content: 'hi' });
      const cost = events.find((e) => e.event === 'cost');
      expect(cost?.metadata).toMatchObject({ inputCost: 2, outputCost: 2, totalCost: 4 });
    });
  });

  describe('getCapabilities()', () => {
    it('reports only text-generation as supported', () => {
      expect(new OpenAIProvider({ apiKey: 'test-key' }).getCapabilities()).toEqual({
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
        'model-routing': false,
        'provider-routing': false,
      });
    });
  });

  describe('getModalityCapabilities()', () => {
    it('reports inline+url image and inline PDF file support, matching mapping.ts', () => {
      const provider = new OpenAIProvider({ apiKey: 'test-key' });

      expect(provider.getModalityCapabilities()).toEqual({
        text: { supported: true },
        image: { supported: true, mimeTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] },
        file: { supported: true, mimeTypes: ['application/pdf'] },
      });
    });
  });

  describe('secret safety', () => {
    it('never includes the apiKey in a translated error message', async () => {
      const SECRET = 'TEST_SECRET_SHOULD_NEVER_APPEAR';
      const OpenAIModule = await import('openai');
      createMock.mockRejectedValue(new OpenAIModule.default.APIError(401, { message: 'bad key' }, 'bad key', undefined));
      const error = await new OpenAIProvider({ apiKey: SECRET })
        .generate({ content: 'hi' })
        .catch((e: unknown) => e);
      expect(String((error as Error).message)).not.toContain(SECRET);
      expect(JSON.stringify(error, Object.getOwnPropertyNames(error))).not.toContain(SECRET);
    });
  });
});
