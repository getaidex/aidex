import type { AidexOptions, ContentPart, Prompt, Provider, ProviderResponse } from '@aidex/core';
import {
  ProviderCapability,
  createProviderCapabilities,
  type ProviderCapabilities,
  type CapableProvider,
} from '../capabilities/index.js';
import type { JsonSchema } from '../structured-output/JsonSchema.js';
import { generateSampleValue } from '../structured-output/sampleFromSchema.js';
import { parseAndValidateStructuredOutput } from '../structured-output/parseAndValidateStructuredOutput.js';
import type {
  StructuredOutputProvider,
  StructuredOutputRequest,
  StructuredOutputResult,
} from '../structured-output/types.js';
import type { ConversationTurn, ToolCallingProvider, ToolDeclaration } from '../tool-calling/types.js';

export interface StubProviderConfig {
  name?: string;
}

/**
 * A stub has no real vision/document model to run, so non-text parts
 * collapse to a `[type]` marker — deterministic and enough to prove
 * multimodal content actually reached generate(), without pretending to
 * "read" the image/file.
 */
function extractText(content: Prompt['content']): string {
  if (typeof content === 'string') {
    return content;
  }
  return content.map((part) => (part.type === 'text' ? part.text : `[${part.type}]`)).join(' ');
}

export class StubProvider implements Provider, CapableProvider, StructuredOutputProvider, ToolCallingProvider {
  readonly name: string;

  /** prompt.content containing this deterministically triggers unparseable JSON, for testing StructuredOutputGenerationError. */
  static readonly INVALID_JSON_TRIGGER = '__aidex_stub_invalid_json__';
  /**
   * prompt.content containing this deterministically returns `{}` instead
   * of a schema-conformant value, for testing StructuredOutputValidationError.
   * Only guaranteed to violate schemas that declare at least one required
   * property — pair it with a schema that has a non-empty `required` array.
   */
  static readonly SCHEMA_MISMATCH_TRIGGER = '__aidex_stub_schema_mismatch__';

  /** The deterministic `tool_use.id` StubProvider's generateWithTools() assigns to the one call it ever requests per round trip. */
  static readonly STUB_TOOL_CALL_ID = 'stub-call-1';

  // Reflects what generate()/generateStructured()/generateWithTools() below
  // actually do, not what a "real" model could theoretically do — flip a
  // capability to true only once the matching implementation genuinely
  // exists.
  private readonly capabilities = createProviderCapabilities([
    ProviderCapability.TextGeneration,
    ProviderCapability.StructuredOutput,
    ProviderCapability.FunctionCalling,
  ]);

  constructor(config: StubProviderConfig = {}) {
    this.name = config.name ?? 'stub';
  }

  async generate(prompt: Prompt, options?: AidexOptions): Promise<ProviderResponse> {
    return {
      // content: the one field every caller can rely on — a pure,
      // deterministic function of prompt.content, standing in for "the model's
      // answer" without ever calling a model.
      content: `stub:${extractText(prompt.content)}`,
      // metadata: propagate whatever the Prompt carried in, plus this
      // provider's own identity — the shape a real provider uses to surface
      // its own diagnostics (e.g. { model, tokenCount }) alongside the
      // caller's original trace/tagging data.
      metadata: { ...prompt.metadata, provider: this.name },
      // raw: the escape hatch a real provider fills with its vendor SDK's
      // untyped native response. There is no SDK here, so this echoes the
      // exact prompt/options generate() received — enough to prove the field
      // is wired end-to-end without inventing a fake vendor payload shape.
      raw: { prompt, options: options ?? null },
    };
  }

  async generateStructured<T = unknown>(
    prompt: Prompt,
    request: StructuredOutputRequest,
    options?: AidexOptions
  ): Promise<StructuredOutputResult<T>> {
    const rawText = this.buildStructuredContent(extractText(prompt.content), request.schema);
    const data = parseAndValidateStructuredOutput<T>(
      this.name,
      rawText,
      request.schema,
      options?.executionId
    );

    return {
      data,
      metadata: { ...prompt.metadata, provider: this.name },
      raw: { prompt, options: options ?? null },
    };
  }

  /**
   * Deterministic, no-network stand-in for a real vendor's tool-calling
   * round trip — one caller-driven turn at a time, never a loop: if the
   * conversation's last turn doesn't yet carry a `tool_result`, requests
   * the first declared tool (a fixed, empty-input call, `id` =
   * `STUB_TOOL_CALL_ID`); once a `tool_result` is present, responds with
   * deterministic text acknowledging it instead. Mirrors real providers'
   * own convention (`content: ''` when returning a tool call, populated
   * only for the final text response).
   */
  async generateWithTools(
    turns: readonly ConversationTurn[],
    tools: readonly ToolDeclaration[],
    _options?: AidexOptions
  ): Promise<ProviderResponse> {
    const lastTurn = turns[turns.length - 1];
    const hasToolResult = lastTurn?.content.some((part) => part.type === 'tool_result');

    if (hasToolResult || tools.length === 0) {
      return {
        content: `stub:${extractText(lastTurn?.content ?? [])}`,
        metadata: { provider: this.name },
        raw: { turns, tools },
      };
    }

    const toolUse: ContentPart = {
      type: 'tool_use',
      id: StubProvider.STUB_TOOL_CALL_ID,
      name: tools[0].name,
      input: {},
    };
    return {
      content: '',
      toolCalls: [toolUse],
      metadata: { provider: this.name },
      raw: { turns, tools },
    };
  }

  getCapabilities(): ProviderCapabilities {
    return this.capabilities;
  }

  // Deterministic, pure function of prompt.content — no randomness, no
  // network — standing in for "the model's structured answer."
  private buildStructuredContent(promptContent: string, schema: JsonSchema): string {
    if (promptContent.includes(StubProvider.INVALID_JSON_TRIGGER)) {
      return '{not valid json';
    }
    if (promptContent.includes(StubProvider.SCHEMA_MISMATCH_TRIGGER)) {
      return '{}';
    }
    return JSON.stringify(generateSampleValue(schema));
  }
}
