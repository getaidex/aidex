import type { AidexOptions, Prompt, Provider, ProviderResponse } from '@aidex/core';
import { ExecutionMetrics, type ObservabilityBus } from '@aidex/observability';
import Anthropic from '@anthropic-ai/sdk';
import { AbortedError, rejectOnAbort, throwIfAborted, withTimeoutSignal } from '../shared/withAbort.js';
import type { ProviderResponseMetadata } from '../shared/ProviderResponseMetadata.js';
import { translateClaudeError } from './errors.js';
import { fromClaudeResponse, fromClaudeToolResponse, toClaudeRequest, toClaudeToolsRequest } from './mapping.js';
import {
  ProviderCapability,
  createProviderCapabilities,
  type ProviderCapabilities,
  type CapableProvider,
  type ModalityAwareProvider,
  type ModalityCapabilities,
} from '../capabilities/index.js';
import type { ConversationTurn, ToolCallingProvider, ToolDeclaration } from '../tool-calling/types.js';

export interface ClaudePricing {
  readonly inputPricePerMillion: number;
  readonly outputPricePerMillion: number;
}

export interface ClaudeProviderConfig {
  apiKey?: string;
  model?: string;
  /** Anthropic's API requires max_tokens on every request (no vendor default) — defaults to 1024 here. */
  maxOutputTokens?: number;
  pricing?: ClaudePricing;
  observability?: ObservabilityBus;
}

const DEFAULT_MODEL = 'claude-haiku-4-5-20251001';
const DEFAULT_MAX_OUTPUT_TOKENS = 1024;

export class ClaudeProvider implements Provider, CapableProvider, ModalityAwareProvider, ToolCallingProvider {
  readonly name = 'claude';

  private readonly client: Anthropic;
  private readonly model: string;
  private readonly maxOutputTokens: number;
  private readonly pricing?: ClaudePricing;
  private readonly observability?: ObservabilityBus;
  // FunctionCalling (never ToolCalling, which means a provider's own
  // built-in/agentic tools) is set because generateWithTools() genuinely
  // translates caller-supplied ToolDeclarations into Claude's tools/
  // input_schema shape and parses tool_use blocks back — see
  // tool-calling/types.ts.
  private readonly capabilities = createProviderCapabilities([
    ProviderCapability.TextGeneration,
    ProviderCapability.FunctionCalling,
  ]);
  // Mirrors what toClaudeRequest()/mapping.ts actually accept.
  private readonly modalityCapabilities: ModalityCapabilities = {
    text: { supported: true },
    image: { supported: true, mimeTypes: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'] },
    file: { supported: true, mimeTypes: ['application/pdf'] },
  };

  constructor(config: ClaudeProviderConfig = {}) {
    this.client = new Anthropic({ apiKey: config.apiKey });
    this.model = config.model ?? DEFAULT_MODEL;
    this.maxOutputTokens = config.maxOutputTokens ?? DEFAULT_MAX_OUTPUT_TOKENS;
    this.pricing = config.pricing;
    this.observability = config.observability;
  }

  async generate(prompt: Prompt, options?: AidexOptions): Promise<ProviderResponse> {
    const signal = withTimeoutSignal(options?.timeout, options?.signal);
    throwIfAborted(signal);

    const request = toClaudeRequest(prompt, this.model, this.maxOutputTokens);
    const metrics = new ExecutionMetrics();
    metrics.recordStart();

    let sdkResponse: Anthropic.Message;
    try {
      sdkResponse = await rejectOnAbort(this.client.messages.create(request, { signal }), signal);
    } catch (error) {
      metrics.recordEnd();
      this.recordFailure(metrics, error, options?.executionId);
      // Our own cancellation is not a vendor error — leave it untranslated.
      // TimeoutError extends AbortedError, so this catches both.
      throw error instanceof AbortedError ? error : translateClaudeError(error, this.name);
    }

    metrics.recordEnd();
    const response = fromClaudeResponse(sdkResponse, prompt, this.name, this.model);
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

    const request = toClaudeToolsRequest(turns, tools, this.model, this.maxOutputTokens);
    const metrics = new ExecutionMetrics();
    metrics.recordStart();

    let sdkResponse: Anthropic.Message;
    try {
      sdkResponse = await rejectOnAbort(this.client.messages.create(request, { signal }), signal);
    } catch (error) {
      metrics.recordEnd();
      this.recordFailure(metrics, error, options?.executionId);
      throw error instanceof AbortedError ? error : translateClaudeError(error, this.name);
    }

    metrics.recordEnd();
    const response = fromClaudeToolResponse(sdkResponse, this.name, this.model);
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
