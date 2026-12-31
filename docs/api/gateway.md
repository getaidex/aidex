# `@aidex/gateway` API reference

Version 2.0.0. These exports complement the [package README](https://github.com/getaidex/aidex/tree/main/packages/gateway#readme), which covers installation, the main API and limitations.

| Export | Purpose |
| --- | --- |
| `AttemptRecord` | One attempt and its outcome |
| `DefaultRetryPolicyConfig` | Options of `DefaultRetryPolicy` |
| `FallbackPolicy` | Contract: when to try the next candidate |
| `GatewayExecuteParams` | `candidates`, `prompt` and options of an execution |
| `GatewayExecuteWithGuardrailsResult` | Response plus guardrail warnings |
| `GatewayExecutorAttempt` | Attempt details reported by the executor |
| `GatewayExecutorConfig` | Constructor options of `GatewayExecutor` |
| `RetryPolicy` | Contract: when to retry the same candidate |
| `RoutingCandidate` | A `providerType` and `modelId` |
| `RoutingOptions` | Routing preferences |
| `RoutingPolicy` | Contract: select candidates |
| `RoutingRequest` | What a routing policy receives |
| `RoutingTrace` | Why candidates were chosen |
| `toAttemptMetadata` | Converts an attempt for observability |
| `toRoutingDecisionMetadata` | Converts a routing decision for observability |

## Declarations

```ts
interface AttemptRecord {
    readonly candidate: RoutingCandidate;
    readonly outcome: 'success' | 'retry' | 'fallback' | 'exhausted';
    readonly errorType?: string;
    readonly retryable?: boolean;
    readonly durationMs: number;
    readonly startedAt: string;
}

interface DefaultRetryPolicyConfig {
    readonly maxAttempts?: number;
    readonly baseDelayMs?: number;
    readonly maxDelayMs?: number;
}

interface FallbackPolicy {
    nextCandidate(failed: RoutingCandidate, remaining: readonly RoutingCandidate[], error: ProviderError): RoutingCandidate | undefined;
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

interface GatewayExecutorAttempt {
    readonly candidate: RoutingCandidate;
    readonly error: ProviderError;
}

interface GatewayExecutorConfig {
    readonly retryPolicy: RetryPolicy;
    readonly fallbackPolicy: FallbackPolicy;
    readonly resolveProvider: (candidate: RoutingCandidate) => Provider;
    readonly inputGuardrails?: readonly Guardrail<Prompt['content']>[];
    readonly outputGuardrails?: readonly Guardrail<string>[];
    readonly observability?: ObservabilityBus;
}

interface RetryPolicy {
    readonly maxAttempts: number;
    shouldRetry(error: ProviderError, attempt: number): boolean;
    nextDelayMs(attempt: number): number;
}

interface RoutingCandidate {
    readonly providerType: string;
    readonly modelId: string;
}

interface RoutingOptions {
    readonly priority?: Readonly<Record<string, number>>;
    readonly acceptableStatuses?: readonly ModelLifecycleStatus[];
}

interface RoutingPolicy {
    selectCandidates(request: RoutingRequest, catalog: ModelCatalog, options?: RoutingOptions): readonly RoutingCandidate[];
}

interface RoutingRequest {
    readonly capabilities?: RoutingCapabilityRequirements;
    readonly allowedProviderTypes?: readonly string[];
}

interface RoutingTrace {
    readonly schemaVersion: 1;
    readonly executionId: string;
    readonly candidatesConsidered: readonly RoutingCandidate[];
    readonly attempts: readonly AttemptRecord[];
    readonly selected?: RoutingCandidate;
}

function toAttemptMetadata(record: AttemptRecord, executionId: string, attempt?: number): AttemptMetadata;

function toRoutingDecisionMetadata(trace: RoutingTrace): RoutingDecisionMetadata;
```
