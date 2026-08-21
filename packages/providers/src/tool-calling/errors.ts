import { ProviderError } from '../shared/errors.js';

/**
 * Thrown when a provider's tool/function call arguments cannot be parsed
 * as JSON. Currently only reachable through OpenAI: its
 * `function.arguments` is a JSON-encoded string the model produced, unlike
 * Gemini's `FunctionCall.args`/Claude's `ToolUseBlock.input`, which the SDK
 * already returns as parsed objects. Non-retryable — the same malformed
 * arguments would come back on retry against the same candidate. The raw
 * arguments string is never attached (it's model-produced, not something
 * this error should propagate as-is), only the tool name.
 */
export class ToolCallArgumentsParseError extends ProviderError {
  readonly toolName: string;

  constructor(provider: string, toolName: string, cause?: unknown) {
    super(`${provider}: tool call "${toolName}" returned arguments that are not valid JSON`, provider, cause, false);
    this.name = 'ToolCallArgumentsParseError';
    this.toolName = toolName;
    Object.setPrototypeOf(this, ToolCallArgumentsParseError.prototype);
  }
}
