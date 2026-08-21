import type { AidexOptions, Prompt, Provider, ProviderResponse } from '@aidex/core';
import { ExecutionMetrics, type ObservabilityBus } from '@aidex/observability';
import OpenAI from 'openai';
import { AbortedError, rejectOnAbort, throwIfAborted, withTimeoutSignal } from '../shared/withAbort.js';
import type { ProviderResponseMetadata } from '../shared/ProviderResponseMetadata.js';
import { translateOpenAIError } from './errors.js';
import { fromOpenAIResponse, fromOpenAIToolResponse, toOpenAIRequest, toOpenAIToolsRequest } from './mapping.js';
import {
  ProviderCapability,
  createProviderCapabilities,
  type ProviderCapabilities,
  type CapableProvider,
  type ModalityAwareProvider,
  type ModalityCapabilities,
} from '../capabilities/index.js';
import type { ConversationTurn, ToolCallingProvider, ToolDeclaration } from '../tool-calling/types.js';

export interface OpenAIPricing {
  readonly inputPricePerMillion: number;
  readonly outputPricePerMillion: number;
}

export interface OpenAIProviderConfig {
  apiKey?: string;
  model?: string;
  /** Overrides the API base URL — the full extent of this package's "OpenAI-compatible endpoint" support (Groq/Together/local-vLLM-style gateways). Does not change actualProvider reporting: pointing baseURL at a third party never causes this provider to claim actualProvider = "OpenAI" or anything else. */
  baseURL?: string;
  pricing?: OpenAIPricing;
  observability?: ObservabilityBus;
}

const DEFAULT_MODEL = 'gpt-5-nano';

export class OpenAIProvider implements Provider, CapableProvider, ModalityAwareProvider, ToolCallingProvider {
  readonly name = 'openai';

  private client?: OpenAI;
  private readonly openAIConfig: { apiKey?: string; baseURL?: string };
  private readonly model: string;
  private readonly pricing?: OpenAIPricing;
  private readonly observability?: ObservabilityBus;
  // FunctionCalling (never ToolCalling, which means a provider's own
  // built-in/agentic tools) is set because generateWithTools() genuinely
  // translates caller-supplied ToolDeclarations into OpenAI's tools/
  // function schema and parses tool_calls responses back — see
  // tool-calling/types.ts.
  private readonly capabilities = createProviderCapabilities([
    ProviderCapability.TextGeneration,
    ProviderCapability.FunctionCalling,
  ]);
  // Mirrors what toOpenAIRequest()/mapping.ts actually accept.
  private readonly modalityCapabilities: ModalityCapabilities = {
    text: { supported: true },
    image: { supported: true, mimeTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] },
    file: { supported: true, mimeTypes: ['application/pdf'] },
  };

  constructor(config: OpenAIProviderConfig = {}) {
    this.openAIConfig = { apiKey: config.apiKey, baseURL: config.baseURL };
    this.model = config.model ?? DEFAULT_MODEL;
    this.pricing = config.pricing;
    this.observability = config.observability;
  }

  private getClient(): OpenAI {
    if (!this.client) {
      this.client = new OpenAI(this.openAIConfig);
    }
    return this.client;
  }

  async generate(prompt: Prompt, options?: AidexOptions): Promise<ProviderResponse> {
    const signal = withTimeoutSignal(options?.timeout, options?.signal);
    throwIfAborted(signal);

    const request = toOpenAIRequest(prompt, this.model);
    const metrics = new ExecutionMetrics();
    metrics.recordStart();

    let sdkResponse: OpenAI.Chat.Completions.ChatCompletion;
    try {
      sdkResponse = await rejectOnAbort(this.getClient().chat.completions.create(request, { signal }), signal);
    } catch (error) {
      metrics.recordEnd();
      this.recordFailure(metrics, error, options?.executionId);
      // Our own cancellation is not a vendor error — leave it untranslated.
      // TimeoutError extends AbortedError, so this catches both.
      throw error instanceof AbortedError ? error : translateOpenAIError(error, this.name);
    }

    metrics.recordEnd();
    const response = fromOpenAIResponse(sdkResponse, prompt, this.name, this.model);
    this.recordSuccess(metrics, response, options?.executionId);

    return response;
  }

  async generateWithTools(
    turns: readonly ConversationTurn[],
    tools: readonly ToolDeclaration[],
    options?: AidexOptions
  ): Promise<ProviderResponse> {
    const signal = withTimeoutSignal(options?.timeout, options?.signal);
    throwIfAborted(signal);

    const request = toOpenAIToolsRequest(turns, tools, this.model);
    const metrics = new ExecutionMetrics();
    metrics.recordStart();

    let sdkResponse: OpenAI.Chat.Completions.ChatCompletion;
    try {
      sdkResponse = await rejectOnAbort(this.getClient().chat.completions.create(request, { signal }), signal);
    } catch (error) {
      metrics.recordEnd();
      this.recordFailure(metrics, error, options?.executionId);
      throw error instanceof AbortedError ? error : translateOpenAIError(error, this.name);
    }

    metrics.recordEnd();
    const response = fromOpenAIToolResponse(sdkResponse, this.name, this.model);
    this.recordSuccess(metrics, response, options?.executionId);

    return response;
  }

  getCapabilities(): ProviderCapabilities {
    return this.capabilities;
  }

  getModalityCapabilities(): ModalityCapabilities {
    return this.modalityCapabilities;
  }

  private recordSuccess(metrics: ExecutionMetrics, response: ProviderResponse, executionId?: string): void {
    const bus = this.observability;
    if (!bus) {
      return;
    }
    const metadata = response.metadata as ProviderResponseMetadata | undefined;
    const usage = metadata?.usage;

    bus.trackProvider({
      provider: this.name,
      model: this.model,
      requestedModel: metadata?.requestedModel,
      actualModel: metadata?.actualModel,
      success: true,
      executionId,
    });
    bus.trackDurationFromMetrics(metrics, { provider: this.name, model: this.model, executionId });

    if (usage) {
      bus.trackTokens({ provider: this.name, model: this.model, ...usage, executionId });
      if (this.pricing && usage.inputTokens !== undefined && usage.outputTokens !== undefined) {
        bus.trackCostFromEstimate(
          {
            inputTokens: usage.inputTokens,
            outputTokens: usage.outputTokens,
            inputPricePerMillion: this.pricing.inputPricePerMillion,
            outputPricePerMillion: this.pricing.outputPricePerMillion,
          },
          { provider: this.name, model: this.model, executionId }
        );
      }
    }
  }

  private recordFailure(metrics: ExecutionMetrics, error: unknown, executionId?: string): void {
    const bus = this.observability;
    if (!bus) {
      return;
    }
    bus.trackProvider({ provider: this.name, model: this.model, success: false, executionId });
    bus.trackDurationFromMetrics(metrics, { provider: this.name, model: this.model, executionId });
    bus.trackError({ provider: this.name, model: this.model, error, executionId });
  }
}
