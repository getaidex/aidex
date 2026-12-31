# `@aidex/providers` API reference

Version 2.0.0. These exports complement the [package README](https://github.com/getaidex/aidex/tree/main/packages/providers#readme), which covers installation, the main API and limitations.

| Export | Purpose |
| --- | --- |
| `AbortedError` | The request was cancelled |
| `ClaudePricing` | Prices for cost estimates |
| `ClaudeProviderConfig` | Constructor options of `ClaudeProvider` |
| `GeminiPricing` | Prices for cost estimates |
| `GeminiProviderConfig` | Constructor options of `GeminiProvider` |
| `HealthCheckableProvider` | A provider that can report health |
| `InvalidRoutingConfigError` | A routing configuration is invalid |
| `JsonSchema` | Supported JSON Schema shape |
| `JsonSchemaType` | Schema type names |
| `ModalityAwareProvider` | A provider that reports input modalities |
| `ModalityCapabilities` | Supported input and output modalities |
| `ModalityInputSupport` | Support details for one modality |
| `OpenAIPricing` | Prices for cost estimates |
| `OpenAIProviderConfig` | Constructor options of `OpenAIProvider` |
| `OpenRouterPricing` | Prices for cost estimates |
| `OpenRouterProviderConfig` | Constructor options of `OpenRouterProvider` |
| `OpenRouterProviderPreferences` | Upstream vendor preferences |
| `ProviderHealth` | Health check result |
| `ProviderHealthState` | Health state |
| `ProviderResponseMetadata` | Model, usage and routing data on a response |
| `RoutingConfig` | Gateway model routing settings |
| `RoutingMode` | How a model was routed |
| `RoutingStrategy` | Routing strategy |
| `SchemaValidationIssue` | One schema mismatch |
| `StructuredOutputGenerationError` | Structured output could not be generated |
| `StructuredOutputOptions` | Options for structured output |
| `StructuredOutputProvider` | A provider with structured output |
| `StructuredOutputRequest` | Prompt and schema |
| `StructuredOutputResult` | Parsed value and response |
| `StructuredOutputStrategy` | Strategy for structured output |
| `StructuredOutputUnsupportedError` | The provider or model cannot do it |
| `StructuredOutputValidationError` | The output does not match the schema |
| `StubProviderConfig` | Options of `StubProvider` |
| `ToolCallArgumentsParseError` | A model returned unreadable tool arguments |
| `ToolCallingProvider` | A provider with `generateWithTools` |
| `ToolDeclaration` | A tool as described to a model |
| `isHealthCheckableProvider` | Type guard |
| `isStructuredOutputProvider` | Type guard |
| `isToolCallingProvider` | Type guard |
| `resolveRouting` | Resolves routing settings for a request |

## Declarations

```ts
class AbortedError extends AidexError {
    constructor(message?: string);
}

interface ClaudePricing {
    readonly inputPricePerMillion: number;
    readonly outputPricePerMillion: number;
}

interface ClaudeProviderConfig {
    apiKey?: string;
    model?: string;
    maxOutputTokens?: number;
    pricing?: ClaudePricing;
    observability?: ObservabilityBus;
}

interface GeminiPricing {
    readonly inputPricePerMillion: number;
    readonly outputPricePerMillion: number;
}

interface GeminiProviderConfig {
    apiKey?: string;
    model?: string;
    pricing?: GeminiPricing;
    observability?: ObservabilityBus;
}

interface HealthCheckableProvider extends Provider {
    checkHealth(options?: {
        signal?: AbortSignal;
    }): Promise<ProviderHealth>;
}

class InvalidRoutingConfigError extends ProviderError {
    constructor(providerName: string, reason: string);
}

interface JsonSchema {
    type?: JsonSchemaType | readonly JsonSchemaType[];
    description?: string;
    enum?: readonly (string | number)[];
    properties?: Record<string, JsonSchema>;
    required?: readonly string[];
    additionalProperties?: boolean;
    items?: JsonSchema;
    minItems?: number;
    maxItems?: number;
    minimum?: number;
    maximum?: number;
    anyOf?: readonly JsonSchema[];
    [key: string]: unknown;
}

type JsonSchemaType = 'string' | 'number' | 'integer' | 'boolean' | 'object' | 'array' | 'null';

interface ModalityAwareProvider extends Provider {
    getModalityCapabilities(): ModalityCapabilities;
}

interface ModalityCapabilities {
    readonly text: {
        readonly supported: true;
    };
    readonly image?: ModalityInputSupport;
    readonly file?: ModalityInputSupport;
    readonly audio?: ModalityInputSupport;
    readonly video?: ModalityInputSupport;
    readonly imageOutput?: {
        readonly supported: boolean;
    };
}

interface ModalityInputSupport {
    readonly supported: boolean;
    readonly mimeTypes?: readonly string[];
    readonly maxBytes?: number;
}

interface OpenAIPricing {
    readonly inputPricePerMillion: number;
    readonly outputPricePerMillion: number;
}

interface OpenAIProviderConfig {
    apiKey?: string;
    model?: string;
    baseURL?: string;
    pricing?: OpenAIPricing;
    observability?: ObservabilityBus;
}

interface OpenRouterPricing {
    readonly inputPricePerMillion: number;
    readonly outputPricePerMillion: number;
}

interface OpenRouterProviderConfig {
    apiKey?: string;
    model?: string;
    routing?: RoutingStrategy;
    providerPreferences?: OpenRouterProviderPreferences;
    pricing?: OpenRouterPricing;
    observability?: ObservabilityBus;
}

interface OpenRouterProviderPreferences {
    readonly order?: readonly string[];
    readonly allowFallbacks?: boolean;
}

interface ProviderHealth {
    readonly state: ProviderHealthState;
    readonly detail?: string;
    readonly checkedAt: string;
}

type ProviderHealthState = 'healthy' | 'degraded' | 'rate_limited' | 'unavailable' | 'auth_failure' | 'config_failure' | 'unknown';

interface ProviderResponseMetadata {
    readonly provider: string;
    readonly model?: string;
    readonly requestedModel?: string;
    readonly actualModel?: string;
    readonly actualProvider?: string;
    readonly routingMode?: RoutingMode;
    readonly finishReason?: string;
    readonly usage?: {
        readonly inputTokens?: number;
        readonly outputTokens?: number;
        readonly totalTokens?: number;
    };
    readonly [key: string]: unknown;
}

interface RoutingConfig {
    readonly model?: string;
    readonly routing?: RoutingStrategy;
}

type RoutingMode = 'specific' | 'auto' | 'free' | 'fallback';

type RoutingStrategy = {
    readonly mode: 'specific';
} | {
    readonly mode: 'auto';
} | {
    readonly mode: 'free';
} | {
    readonly mode: 'fallback';
    readonly models: readonly string[];
};

interface SchemaValidationIssue {
    readonly path: string;
    readonly message: string;
}

class StructuredOutputGenerationError extends AidexError {
    readonly provider: string;
    constructor(provider: string, reason: string, executionId?: string, cause?: unknown);
}

interface StructuredOutputOptions extends AidexOptions {
    schema: JsonSchema;
}

interface StructuredOutputProvider extends Provider {
    generateStructured<T = unknown>(prompt: Prompt, request: StructuredOutputRequest, options?: AidexOptions): Promise<StructuredOutputResult<T>>;
}

interface StructuredOutputRequest {
    readonly schema: JsonSchema;
}

interface StructuredOutputResult<T = unknown> {
    readonly data: T;
    readonly raw?: unknown;
    readonly metadata?: Metadata;
}

class StructuredOutputStrategy<TResult = unknown> implements Strategy<TResult> {
    readonly name = "structured-output";
    readonly version = "1.0.0";
    execute(request: AidexRequest, context: ExecutionContext): Promise<TResult>;
}

class StructuredOutputUnsupportedError extends AidexError {
    readonly provider: string;
    constructor(provider: string, executionId?: string);
}

class StructuredOutputValidationError extends AidexError {
    readonly provider: string;
    readonly issues: readonly SchemaValidationIssue[];
    constructor(provider: string, issues: readonly SchemaValidationIssue[], executionId?: string);
}

interface StubProviderConfig {
    name?: string;
}

class ToolCallArgumentsParseError extends ProviderError {
    readonly toolName: string;
    constructor(provider: string, toolName: string, cause?: unknown);
}

interface ToolCallingProvider extends Provider {
    generateWithTools(turns: readonly ConversationTurn[], tools: readonly ToolDeclaration[], options?: AidexOptions): Promise<ProviderResponse>;
}

interface ToolDeclaration {
    readonly name: string;
    readonly description?: string;
    readonly parameters: JsonSchema;
}

function isHealthCheckableProvider(provider: Provider): provider is HealthCheckableProvider;

function isStructuredOutputProvider(provider: Provider): provider is StructuredOutputProvider;

function isToolCallingProvider(provider: Provider): provider is ToolCallingProvider;

function resolveRouting(config: RoutingConfig): RoutingStrategy;
```
