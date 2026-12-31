# `@aidex/admin` API reference

Version 2.0.0. These exports complement the [package README](https://github.com/getaidex/aidex/tree/main/packages/admin#readme), which covers installation, the main API and limitations.

| Export | Purpose |
| --- | --- |
| `AIControlState` | Global and per-feature enabled flags |
| `AdminAttemptRecord` | One provider attempt within a routed execution |
| `AdminControllerConfig` | Constructor options of `AdminController` |
| `AdminGuardrailDenial` | A guardrail denial: stage and code |
| `AdminHealthStatus` | Derived health value of a snapshot |
| `AdminRoutingRecord` | Candidates, selection and attempts of a routed execution |
| `CapabilitySummary` | A recorded deterministic capability execution |
| `Connection` | A connection as listed, without its secrets |
| `GuardrailDenialStage` | `input` or `output` |
| `ObservabilitySummary` | Totals for tokens, cost, errors and executions |
| `ProviderCapabilities` | A boolean per provider capability |
| `ProviderSummary` | A connection with its provider type and capabilities |
| `RegisterConnectionInput` | Arguments to register a connection |
| `RoutingMode` | How a gateway provider routed a model |
| `SecurityCard` | One card of the Security Center |
| `SecurityCenterRecord` | Evidence-backed record from the host |
| `SecurityCenterSnapshot` | Security Center state in a snapshot |
| `SecurityDomain` | One area of `SECURITY_DOMAINS` |
| `SecurityEvidenceKind` | Kind of evidence behind a record |
| `SecurityFinding` | One finding |
| `SecurityOverviewCard` | Card of the overview section |
| `SecurityScope` | What a record applies to |
| `SecuritySection` | Section of the Security Center |
| `SecurityStatus` | Assessment status, including unknown and not assessed |
| `UpdateConnectionInput` | Arguments to update a connection |

## Declarations

```ts
interface AIControlState {
    readonly enabled: boolean;
    readonly features: Readonly<Record<string, boolean>>;
}

interface AdminAttemptRecord {
    readonly candidate: RoutingCandidateInfo;
    readonly outcome: AttemptOutcome;
    readonly errorType?: string;
    readonly retryable?: boolean;
    readonly durationMs: number;
    readonly startedAt: string;
    readonly attempt?: number;
}

interface AdminControllerConfig {
    connectionManager: ConnectionManager;
    aiControl: AIFeatureControl;
    observability?: ObservabilityBus;
    capabilities?: readonly CapabilitySummary[];
    securityCenter?: SecurityCenterSource;
}

interface AdminGuardrailDenial {
    readonly stage: GuardrailDenialStage;
    readonly code?: string;
}

type AdminHealthStatus = 'ok' | 'ai-disabled' | 'no-enabled-connections';

interface AdminRoutingRecord {
    readonly candidatesConsidered: readonly RoutingCandidateInfo[];
    readonly selected?: RoutingCandidateInfo;
    readonly attempts: readonly AdminAttemptRecord[];
}

interface CapabilitySummary {
    readonly id: string;
    readonly version: string;
    readonly enabled: boolean;
    readonly available: boolean;
}

interface Connection {
    readonly id: string;
    readonly providerType: string;
    readonly enabled: boolean;
    readonly metadata?: Metadata;
}

type GuardrailDenialStage = 'input' | 'output';

interface ObservabilitySummary {
    readonly totalTokens?: number;
    readonly totalCostUsd?: number;
    readonly errorCount: number;
    readonly lastEventAt?: string;
}

type ProviderCapabilities = Readonly<Record<ProviderCapability, boolean>>;

interface ProviderSummary {
    readonly connectionId: string;
    readonly providerType: string;
    readonly enabled: boolean;
    readonly capabilities?: ProviderCapabilities;
    readonly resolutionError?: string;
}

interface RegisterConnectionInput {
    id: string;
    providerType: string;
    config: Record<string, unknown>;
    enabled?: boolean;
    metadata?: Metadata;
}

type RoutingMode = 'specific' | 'auto' | 'free' | 'fallback';

type SecurityCard = 'securityProfile' | 'runtimePolicy' | 'resourceIntegrity' | 'releaseReadiness';

interface SecurityCenterRecord {
    readonly tenantId: string;
    readonly section: SecuritySection;
    readonly domain: SecurityDomain;
    readonly card: SecurityCard;
    readonly status: SecurityStatus;
    readonly assessedAt?: string;
    readonly evidenceKind?: SecurityEvidenceKind;
}

interface SecurityCenterSnapshot {
    readonly overview: Readonly<Record<SecurityCard, SecurityOverviewCard>>;
    readonly domains: Readonly<Record<SecurityDomain, SecurityStatus>>;
    readonly findings: readonly SecurityFinding[];
    readonly policies: readonly SecurityFinding[];
    readonly resources: readonly SecurityFinding[];
    readonly auditLogs: readonly SecurityFinding[];
}

type SecurityDomain = typeof SECURITY_DOMAINS[number];

type SecurityEvidenceKind = 'production' | 'local' | 'simulated' | 'unknown';

interface SecurityFinding {
    readonly id: string;
    readonly domain: SecurityDomain;
    readonly status: SecurityStatus;
    readonly assessedAt?: string;
    readonly evidence: SecurityEvidenceKind;
    readonly remediation: string;
}

interface SecurityOverviewCard {
    readonly status: SecurityStatus;
    readonly assessedAt?: string;
    readonly limitations: readonly string[];
}

interface SecurityScope {
    readonly principalId: string;
    readonly tenantId: string;
}

type SecuritySection = 'overview' | 'policies' | 'resources' | 'auditLogs';

type SecurityStatus = 'passed' | 'failed' | 'partial' | 'unknown' | 'not-assessed' | 'not-applicable';

interface UpdateConnectionInput {
    config?: Record<string, unknown>;
    enabled?: boolean;
    metadata?: Metadata;
}
```
