# `@aidex/capabilities-runtime` API reference

Version 2.0.0. These exports complement the [package README](https://github.com/getaidex/aidex/tree/main/packages/capabilities-runtime#readme), which covers installation, the main API and limitations.

| Export | Purpose |
| --- | --- |
| `AuthenticatedPrincipal` | Principal and tenant that your host authenticated |
| `CapabilityExecutionError` | A trusted process failed, timed out or exceeded a limit |
| `CapabilityGrant` | Permission for one principal, capability, asset and resource, with expiry |
| `CapabilityManifest` | Description of a capability |
| `CapabilitySecurityError` | A path or policy check refused the request |
| `GltfValidation` | Result of `validateGltf` |
| `IsolatedJob` | A running isolated job your backend returns |
| `IsolatedResult` | Exit code and output of an isolated job |
| `IsolationBackend` | Contract a host implements to run protected work. None is bundled |
| `MediaInspection` | Result of `inspectMedia` |
| `ProcessPolicy` | Executable, roots, time and size limits for a trusted process |
| `ProcessResult` | Exit code, output and duration |
| `ProtectedCapability` | A host-approved capability with fixed arguments |
| `ProtectedExecutionError` | Protected execution was refused or failed |
| `ProtectedExecutionHost` | Host hooks that `bindProtectedExecution` needs |
| `ResourceApproval` | Approval bound to a resource identity and permissions |
| `ResourceIdentity` | Id, source, revision and SHA-256 |
| `ResourceTrustRecord` | Review state of a resource |
| `ResourceTrustStage` | Stage from discovered to approved or revoked |
| `RuntimeSecurityEvent` | Event emitted by protected execution |
| `StagingPolicy` | Where input may come from and how it is staged |

## Declarations

```ts
interface AuthenticatedPrincipal {
    readonly principalId: string;
    readonly tenantId: string;
}

class CapabilityExecutionError extends Error {
    readonly result?: Partial<ProcessResult> | undefined;
    constructor(message: string, result?: Partial<ProcessResult> | undefined);
}

interface CapabilityGrant extends AuthenticatedPrincipal {
    readonly id: string;
    readonly capabilityId: string;
    readonly assetId: string;
    readonly resource: ResourceIdentity;
    readonly permissions: readonly string[];
    readonly expiresAt: number;
}

interface CapabilityManifest {
    readonly id: string;
    readonly version: string;
    readonly runtime?: 'node';
    readonly permissions?: readonly string[];
    readonly inputSchema?: Record<string, unknown>;
    readonly outputSchema?: Record<string, unknown>;
}

class CapabilitySecurityError extends Error {
    constructor(message: string);
}

interface GltfValidation {
    readonly issues: readonly Record<string, unknown>[];
    readonly errors: number;
    readonly warnings: number;
    readonly infos: number;
    readonly reportFormat?: 'issues-array' | 'khronos' | 'toolkit';
}

interface IsolatedJob {
    readonly result: Promise<IsolatedResult>;
    terminateTree(): Promise<void>;
}

interface IsolatedResult {
    readonly exitCode: number;
    readonly stdout: Uint8Array;
    readonly stderr: Uint8Array;
}

interface IsolationBackend {
    verifyIsolation(): boolean;
    verifyArtifact(resource: Readonly<ResourceIdentity>): Promise<boolean>;
    start(job: {
        readonly resource: Readonly<ResourceIdentity>;
        readonly arguments: readonly string[];
        readonly stagedInput: string;
        readonly timeoutMs: number;
        readonly maxOutputBytes: number;
        readonly signal: AbortSignal;
        readonly env: Readonly<Record<string, never>>;
        readonly filesystem: 'staged-input-only';
        readonly network: 'disabled';
    }): IsolatedJob;
}

interface MediaInspection {
    readonly format?: Record<string, unknown>;
    readonly streams?: readonly Record<string, unknown>[];
    readonly findings: readonly string[];
}

interface ProcessPolicy {
    readonly executable: string;
    readonly prefixArgs?: readonly string[];
    readonly authorizedRoots?: readonly string[];
    readonly timeoutMs?: number;
    readonly maxInputBytes?: number;
    readonly maxOutputBytes?: number;
    readonly env?: Readonly<Record<string, string>>;
    readonly cwd?: string;
    readonly inheritPath?: boolean;
    readonly ffprobeFormats?: readonly string[];
}

interface ProcessResult {
    readonly code: number | null;
    readonly signal: NodeJS.Signals | null;
    readonly stdout: string;
    readonly stderr: string;
    readonly durationMs: number;
}

interface ProtectedCapability {
    readonly id: string;
    readonly resource: ResourceIdentity;
    readonly permissions: readonly string[];
    readonly args: readonly string[];
    readonly timeoutMs: number;
    readonly maxOutputBytes: number;
}

class ProtectedExecutionError extends Error {
    readonly code: Exclude<Decision, 'execution-complete' | 'execution-authorized'>;
    constructor(code: Exclude<Decision, 'execution-complete' | 'execution-authorized'>);
}

interface ProtectedExecutionHost {
    readonly staging: StagingPolicy;
    readonly backend?: IsolationBackend;
    resolveAsset(tenantId: string, assetId: string): Promise<{
        tenantId: string;
        sourcePath: string;
    } | undefined>;
    getTrust(resource: Readonly<ResourceIdentity>): Promise<ResourceTrustRecord | undefined>;
    claimGrant(grant: Readonly<CapabilityGrant>): Promise<boolean>;
    isGrantActive(grant: Readonly<CapabilityGrant>): Promise<boolean>;
    record(event: RuntimeSecurityEvent): void;
}

interface ResourceApproval extends ResourceIdentity {
    readonly authority: string;
    readonly permissions: readonly string[];
}

interface ResourceIdentity {
    readonly id: string;
    readonly source: string;
    readonly revision: string;
    readonly sha256: string;
}

interface ResourceTrustRecord extends ResourceIdentity {
    readonly stage: ResourceTrustStage;
    readonly license: 'verified' | 'unknown' | 'rejected';
    readonly requestedPermissions: readonly string[];
    readonly evidence: readonly string[];
    readonly assessedAt: string;
    readonly approval?: ResourceApproval;
    readonly revokedAt?: string;
}

type ResourceTrustStage = 'discovered' | 'quarantined' | 'inspected' | 'security-reviewed' | 'sandbox-tested' | 'approved' | 'revoked';

interface RuntimeSecurityEvent {
    readonly id: string;
    readonly domain: 'runtime-isolation' | 'tool-authorization' | 'resource-trust';
    readonly severity: 'info' | 'warning' | 'error';
    readonly status: 'confirmed' | 'unknown' | 'not-assessed';
    readonly evidence: string;
    readonly remediation: string;
    readonly assessedAt: string;
    readonly executionId: string;
}

interface StagingPolicy {
    readonly sourceRoots: readonly string[];
    readonly stagingRoot: string;
    readonly maxInputBytes: number;
    readonly inputTypes: Readonly<Record<string, (bytes: Uint8Array) => boolean>>;
}
```
