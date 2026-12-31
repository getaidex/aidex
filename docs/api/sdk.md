# `@aidex/sdk` API reference

Version 2.0.0. These exports complement the [package README](https://github.com/getaidex/aidex/tree/main/packages/sdk#readme), which covers installation, the main API and limitations.

| Export | Purpose |
| --- | --- |
| `AidexErrorOptions` | Options of `AidexError` |
| `GatewayExecuteParams` | Arguments of a gateway execution |
| `GatewayExecuteWithGuardrailsResult` | Response plus warnings |
| `GatewayExecutorConfig` | Gateway options for `builder.gateway()` |
| `Plugin` | Kernel plugin contract |
| `PromptTemplate` | A versioned prompt |
| `Provider` | Provider contract |
| `RoutingCandidate` | A `providerType` and `modelId` |
| `Tool` | Tool contract |

## Declarations

```ts
interface AidexErrorOptions {
    code?: string;
    executionId?: string;
    cause?: unknown;
}

interface GatewayExecuteParams {
    readonly candidates: readonly RoutingCandidate[];
    readonly prompt: Prompt;
    readonly options?: AidexOptions;
}

interface GatewayExecuteWithGuardrailsResult {
    readonly response: ProviderResponse;
    readonly warnings: readonly GuardrailWarning[];
}

interface GatewayExecutorConfig {
    readonly retryPolicy: RetryPolicy;
    readonly fallbackPolicy: FallbackPolicy;
    readonly resolveProvider: (candidate: RoutingCandidate) => Provider;
    readonly inputGuardrails?: readonly Guardrail<Prompt['content']>[];
    readonly outputGuardrails?: readonly Guardrail<string>[];
    readonly observability?: ObservabilityBus;
}

interface Plugin {
    readonly name: string;
    onBoot?(context: ExecutionContext): void | Promise<void>;
    onReady?(context: ExecutionContext): void | Promise<void>;
    beforeExecute?(context: ExecutionContext): void | Promise<void>;
    afterExecute?(context: ExecutionContext): void | Promise<void>;
    onShutdown?(context: ExecutionContext): void | Promise<void>;
}

interface PromptTemplate {
    readonly id: string;
    readonly version: string;
    readonly template: string;
    readonly variables?: readonly string[];
    readonly locale?: string;
}

interface Provider {
    readonly name: string;
    generate(prompt: Prompt, options?: AidexOptions): Promise<ProviderResponse>;
}

interface RoutingCandidate {
    readonly providerType: string;
    readonly modelId: string;
}

interface Tool<TInput = unknown, TResult = unknown> {
    readonly id: string;
    readonly name: string;
    readonly description: string;
    readonly permissions?: readonly string[];
    readonly exposure?: 'trusted-host-only';
    readonly inputSchema?: Record<string, unknown>;
    execute(input: TInput): Promise<TResult>;
}
```
