# `@aidex/observability` API reference

Version 2.0.0. These exports complement the [package README](https://github.com/getaidex/aidex/tree/main/packages/observability#readme), which covers installation, the main API and limitations.

| Export | Purpose |
| --- | --- |
| `AttemptMetadata` | Data of an attempt event |
| `CapabilityExecutionRecord` | A recorded capability execution |
| `CapabilityExecutionStatus` | Its status |
| `CostEstimate` | Result of `estimateCost` |
| `CostEstimateInput` | Tokens and prices |
| `GuardrailDenialMetadata` | Data of a guardrail event |
| `ObservabilityEvent` | `event` name and `metadata` |
| `RoutingDecisionMetadata` | Data of a routing event |

## Declarations

```ts
interface AttemptMetadata {
    readonly executionId: string;
    readonly candidate: RoutingCandidateInfo;
    readonly outcome: AttemptOutcome;
    readonly errorType?: string;
    readonly retryable?: boolean;
    readonly durationMs: number;
    readonly startedAt: string;
    readonly attempt?: number;
    readonly [key: string]: unknown;
}

interface CapabilityExecutionRecord {
    readonly executionId: string;
    readonly capabilityId: string;
    readonly capabilityVersion: string;
    readonly status: CapabilityExecutionStatus;
    readonly startedAt: string;
    readonly completedAt: string;
    readonly durationMs: number;
    readonly inputSummary?: unknown;
    readonly outputSummary?: unknown;
    readonly error?: {
        readonly name: string;
        readonly message: string;
    };
    readonly permissionDecision?: {
        readonly granted: readonly string[];
        readonly required: readonly string[];
    };
}

type CapabilityExecutionStatus = 'succeeded' | 'failed' | 'cancelled';

interface CostEstimate {
    readonly inputCost: number;
    readonly outputCost: number;
    readonly totalCost: number;
}

interface CostEstimateInput {
    readonly inputTokens: number;
    readonly outputTokens: number;
    readonly inputPricePerMillion: number;
    readonly outputPricePerMillion: number;
}

interface GuardrailDenialMetadata {
    readonly executionId: string;
    readonly stage: GuardrailDenialStage;
    readonly code?: string;
    readonly [key: string]: unknown;
}

interface ObservabilityEvent {
    readonly event: string;
    readonly metadata?: Record<string, unknown>;
}

interface RoutingDecisionMetadata {
    readonly executionId: string;
    readonly candidatesConsidered: readonly RoutingCandidateInfo[];
    readonly selected?: RoutingCandidateInfo;
    readonly [key: string]: unknown;
}
```
