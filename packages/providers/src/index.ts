export { StubProvider } from './stub/StubProvider.js';
export type { StubProviderConfig } from './stub/StubProvider.js';
export { GeminiProvider } from './gemini/GeminiProvider.js';
export type { GeminiProviderConfig, GeminiPricing } from './gemini/GeminiProvider.js';
export { OpenAIProvider } from './openai/OpenAIProvider.js';
export type { OpenAIProviderConfig, OpenAIPricing } from './openai/OpenAIProvider.js';
export { ClaudeProvider } from './claude/ClaudeProvider.js';
export type { ClaudeProviderConfig, ClaudePricing } from './claude/ClaudeProvider.js';
export { OpenRouterProvider } from './openrouter/OpenRouterProvider.js';
export type { OpenRouterProviderConfig, OpenRouterPricing } from './openrouter/OpenRouterProvider.js';
export type { OpenRouterProviderPreferences } from './openrouter/routing.js';
export { InvalidRoutingConfigError } from './openrouter/routing.js';
export { resolveRouting } from './routing/index.js';
export type { RoutingMode, RoutingStrategy, RoutingConfig } from './routing/index.js';
export { ProviderCapability, createProviderCapabilities } from './capabilities/index.js';
export type { ProviderCapabilities, CapableProvider } from './capabilities/index.js';
export type {
  ModalityCapabilities,
  ModalityInputSupport,
  ModalityAwareProvider,
} from './capabilities/index.js';
export type {
  ProviderHealthState,
  ProviderHealth,
  HealthCheckableProvider,
} from './health/HealthCheckableProvider.js';
export { isHealthCheckableProvider } from './health/HealthCheckableProvider.js';
export {
  ProviderError,
  ProviderAuthenticationError,
  ProviderRateLimitError,
  ProviderInvalidRequestError,
  ProviderUnavailableError,
  UnsupportedContentError,
} from './shared/errors.js';
export { AbortedError, TimeoutError } from './shared/withAbort.js';
export type { ProviderResponseMetadata } from './shared/ProviderResponseMetadata.js';
export type { JsonSchema, JsonSchemaType } from './structured-output/JsonSchema.js';
export type {
  StructuredOutputRequest,
  StructuredOutputResult,
  StructuredOutputProvider,
} from './structured-output/types.js';
export { isStructuredOutputProvider } from './structured-output/types.js';
export {
  StructuredOutputUnsupportedError,
  StructuredOutputGenerationError,
  StructuredOutputValidationError,
} from './structured-output/errors.js';
export type { SchemaValidationIssue } from './structured-output/errors.js';
export { StructuredOutputStrategy } from './structured-output/StructuredOutputStrategy.js';
export type { StructuredOutputOptions } from './structured-output/StructuredOutputStrategy.js';
/**
 * The canonical JSON Schema validator — previously internal-only
 * (used by parseAndValidateStructuredOutput.ts for provider-side
 * validation), now public so @aidex/guardrails' SchemaValidatorGuardrail
 * can reuse it directly instead of duplicating validation logic. This is
 * the single source of truth for JSON Schema structural validation
 * anywhere in Aidex — resolves the Milestone 4 schema-validator deferral.
 */
export { validateAgainstSchema } from './structured-output/validateJsonSchema.js';
export type { ToolDeclaration, ConversationTurn, ToolCallingProvider } from './tool-calling/types.js';
export { isToolCallingProvider } from './tool-calling/types.js';
export { ToolCallArgumentsParseError } from './tool-calling/errors.js';
/**
 * The caller-driven round trip's registry-integration step (Row 11):
 * `toToolDeclarations()` turns `@aidex/tools` `Tool`s into what
 * `generateWithTools()` expects; `resolveToolCalls()` executes a model's
 * returned tool calls against a `ToolRegistry` and converts the results
 * back into `tool_result` `ContentPart`s. See this package's README,
 * "Tool calling," for the full round trip and why this integration lives
 * here rather than in `@aidex/tools` itself.
 */
export { toToolDeclarations, resolveToolCalls } from './tool-calling/registryBridge.js';
