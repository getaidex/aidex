import type { AidexOptions, Prompt, Provider, ProviderResponse } from '@aidex/core';
import { ExecutionMetrics, type ObservabilityBus } from '@aidex/observability';
import OpenAI from 'openai';
import { AbortedError, rejectOnAbort, throwIfAborted, withTimeoutSignal } from '../shared/withAbort.js';
import type { ProviderResponseMetadata } from '../shared/ProviderResponseMetadata.js';
import type { RoutingStrategy } from '../routing/index.js';
import { resolveRouting } from '../routing/index.js';
import { translateOpenRouterError } from './errors.js';
import { fromOpenRouterResponse, toOpenRouterRequest, type OpenRouterResponseBody } from './mapping.js';
import {
  toOpenRouterRoutingFields,
  type OpenRouterProviderPreferences,
  type OpenRouterRoutingFields,
} from './routing.js';
import {
  ProviderCapability,
  createProviderCapabilities,
  type ProviderCapabilities,
  type CapableProvider,
} from '../capabilities/index.js';

export interface OpenRouterPricing {
  readonly inputPricePerMillion: number;
  readonly outputPricePerMillion: number;
}

export interface OpenRouterProviderConfig {
  apiKey?: string;
  model?: string;
  routing?: RoutingStrategy;
  providerPreferences?: OpenRouterProviderPreferences;
  /** Only used as a fallback when the gateway does not report cost itself — see API_CONTRACT.md. */
  pricing?: OpenRouterPricing;
  observability?: ObservabilityBus;
}

const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';

export class OpenRouterProvider implements Provider, CapableProvider {
  readonly name = 'openrouter';

  private client?: OpenAI;
  private readonly openAIConfig: { apiKey?: string; baseURL: string };
  private readonly configuredModel?: string;
  private readonly routing: RoutingStrategy;
  private readonly providerPreferences?: OpenRouterProviderPreferences;
  private readonly pricing?: OpenRouterPricing;
  private readonly observability?: ObservabilityBus;
  private readonly capabilities = createProviderCapabilities([
    ProviderCapability.TextGeneration,
    ProviderCapability.ModelRouting,
    ProviderCapability.ProviderRouting,
  ]);

  constructor(config: OpenRouterProviderConfig = {}) {
    this.openAIConfig = { apiKey: config.apiKey, baseURL: OPENROUTER_BASE_URL };
    this.configuredModel = config.model;
    this.routing = resolveRouting({ model: config.model, routing: config.routing });
    this.providerPreferences = config.providerPreferences;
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

    const metrics = new ExecutionMetrics();
    metrics.recordStart();

    // Routing resolution can throw InvalidRoutingConfigError (e.g. "free"
    // mode with no :free model). That's a real failure, not a pre-flight
    // formality — it must be as visible on the observability bus as a
    // vendor-side failure, so it's tracked here rather than left to escape
    // silently before metrics/recordFailure exist.
    let routingFields: OpenRouterRoutingFields;
    try {
      routingFields = toOpenRouterRoutingFields(
        this.routing,
        this.configuredModel,
        this.providerPreferences,
        this.name
      );
    } catch (error) {
      metrics.recordEnd();
      this.recordFailure(metrics, error, undefined, options?.executionId);
      throw error;
    }

    const request = toOpenRouterRequest(prompt, routingFields);

    let sdkResponse: OpenRouterResponseBody;
    try {
      sdkResponse = (await rejectOnAbort(
        this.getClient().chat.completions.create(request, {
          signal,
          headers: { 'X-OpenRouter-Metadata': 'enabled' },
        }),
        signal
      )) as OpenRouterResponseBody;
    } catch (error) {
      metrics.recordEnd();
      this.recordFailure(metrics, error, routingFields.model, options?.executionId);
      throw error instanceof AbortedError ? error : translateOpenRouterError(error, this.name);
    }

    metrics.recordEnd();
    const response = fromOpenRouterResponse(
      sdkResponse,
      prompt,
      this.name,
      routingFields.model,
      this.routing.mode
    );
    this.recordSuccess(metrics, response, options?.executionId);

    return { content: response.content, metadata: response.metadata, raw: response.raw };
  }

  getCapabilities(): ProviderCapabilities {
    return this.capabilities;
  }

  private recordSuccess(
    metrics: ExecutionMetrics,
    response: ProviderResponse & { gatewayCost?: number },
    executionId?: string
  ): void {
    const bus = this.observability;
    if (!bus) {
      return;
    }
    const metadata = response.metadata as ProviderResponseMetadata | undefined;
    const usage = metadata?.usage;
    const actualModel = metadata?.actualModel;

    bus.trackProvider({
      provider: this.name,
      model: actualModel,
      requestedModel: metadata?.requestedModel,
      actualModel,
      actualProvider: metadata?.actualProvider,
      routingMode: metadata?.routingMode,
      success: true,
      executionId,
    });
    bus.trackDurationFromMetrics(metrics, { provider: this.name, model: actualModel, executionId });

    if (usage) {
      bus.trackTokens({ provider: this.name, model: actualModel, ...usage, executionId });
    }

    if (response.gatewayCost !== undefined) {
      // `totalCost` — not `cost` — matching trackCostFromEstimate()'s
      // CostEstimate shape below, since every cost-event consumer
      // (AdminController, application-level aggregators) reads
      // metadata.totalCost regardless of which branch produced the event.
      bus.trackCost({ provider: this.name, model: actualModel, totalCost: response.gatewayCost, executionId });
    } else if (
      this.pricing &&
      usage?.inputTokens !== undefined &&
      usage?.outputTokens !== undefined
    ) {
      bus.trackCostFromEstimate(
        {
          inputTokens: usage.inputTokens,
          outputTokens: usage.outputTokens,
          inputPricePerMillion: this.pricing.inputPricePerMillion,
          outputPricePerMillion: this.pricing.outputPricePerMillion,
        },
        { provider: this.name, model: actualModel, executionId }
      );
    }
  }

  private recordFailure(
    metrics: ExecutionMetrics,
    error: unknown,
    model: string | undefined,
    executionId?: string
  ): void {
    const bus = this.observability;
    if (!bus) {
      return;
    }
    bus.trackProvider({ provider: this.name, model, success: false, executionId });
    bus.trackDurationFromMetrics(metrics, { provider: this.name, model, executionId });
    bus.trackError({ provider: this.name, model, error, executionId });
  }
}
