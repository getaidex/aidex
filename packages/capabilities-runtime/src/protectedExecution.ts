import { randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import { stageAsset, type StagingPolicy } from './assetStaging.js';
import { isResourceApproved, type ResourceIdentity, type ResourceTrustRecord } from './resourceTrust.js';

export interface AuthenticatedPrincipal {
  readonly principalId: string;
  readonly tenantId: string;
}

export interface CapabilityGrant extends AuthenticatedPrincipal {
  readonly id: string;
  readonly capabilityId: string;
  readonly assetId: string;
  readonly resource: ResourceIdentity;
  readonly permissions: readonly string[];
  readonly expiresAt: number;
}

export interface ProtectedCapability {
  readonly id: string;
  readonly resource: ResourceIdentity;
  readonly permissions: readonly string[];
  /** Fixed host-approved arguments. The backend appends its sandbox path for the staged input. */
  readonly args: readonly string[];
  readonly timeoutMs: number;
  readonly maxOutputBytes: number;
}

export interface IsolatedResult {
  readonly exitCode: number;
  readonly stdout: Uint8Array;
  readonly stderr: Uint8Array;
}

export interface IsolatedJob {
  readonly result: Promise<IsolatedResult>;
  /** Idempotent. Resolves only after all descendants have exited and mounts are released. */
  terminateTree(): Promise<void>;
}

/**
 * Trusted host integration. The backend must attest its enforcement and check the artifact
 * digest at launch. It must bound execution and output independently of the caller.
 * A start failure must leave no worker, mount or descendant running.
 */
export interface IsolationBackend {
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

export interface RuntimeSecurityEvent {
  readonly id: string;
  readonly domain: 'runtime-isolation' | 'tool-authorization' | 'resource-trust';
  readonly severity: 'info' | 'warning' | 'error';
  readonly status: 'confirmed' | 'unknown' | 'not-assessed';
  readonly evidence: string;
  readonly remediation: string;
  readonly assessedAt: string;
  readonly executionId: string;
}

export interface ProtectedExecutionHost {
  readonly staging: StagingPolicy;
  readonly backend?: IsolationBackend;
  resolveAsset(tenantId: string, assetId: string): Promise<{ tenantId: string; sourcePath: string } | undefined>;
  getTrust(resource: Readonly<ResourceIdentity>): Promise<ResourceTrustRecord | undefined>;
  /** Atomically reserve this grant ID for its single execution across all bindings. */
  claimGrant(grant: Readonly<CapabilityGrant>): Promise<boolean>;
  isGrantActive(grant: Readonly<CapabilityGrant>): Promise<boolean>;
  record(event: RuntimeSecurityEvent): void;
}

const decisions = {
  'invalid-input': ['tool-authorization', 'Pass only an asset identifier.'],
  'grant-denied': ['tool-authorization', 'Obtain a current host-issued grant for this capability, resource and asset.'],
  'tenant-denied': ['tool-authorization', 'Select an asset from the authenticated tenant.'],
  'resource-denied': ['resource-trust', 'Review the exact resource identity, digest and requested permissions.'],
  'resource-revoked': ['resource-trust', 'Choose a currently approved resource.'],
  'integrity-mismatch': ['resource-trust', 'Restore the approved artifact and verify its digest.'],
  'isolation-unavailable': ['runtime-isolation', 'Configure and verify an operating-system isolation backend.'],
  'staging-denied': ['runtime-isolation', 'Use a stable authorized source and an approved input type within budget.'],
  'execution-limit': ['runtime-isolation', 'Check the timeout and output budgets and the cancellation signal.'],
  'cleanup-failed': ['runtime-isolation', 'Quarantine the worker and staging directory until process cleanup is verified.'],
  'execution-failed': ['runtime-isolation', 'Check the protected execution host.'],
  'execution-authorized': ['tool-authorization', ''],
  'execution-complete': ['runtime-isolation', ''],
} as const;

type Decision = keyof typeof decisions;

export class ProtectedExecutionError extends Error {
  constructor(readonly code: Exclude<Decision, 'execution-complete' | 'execution-authorized'>) {
    super(`Protected capability: ${code}`);
    this.name = 'ProtectedExecutionError';
  }
}

function assetIdFrom(input: unknown): string {
  if (!input || typeof input !== 'object' || Array.isArray(input) || Reflect.ownKeys(input).length !== 1
    || !Object.hasOwn(input, 'assetId') || !('assetId' in input) || typeof input.assetId !== 'string'
    || !/^[\w-]{1,128}$/.test(input.assetId)) throw new ProtectedExecutionError('invalid-input');
  return input.assetId;
}

function waitForResult(job: IsolatedJob, signal: AbortSignal): Promise<IsolatedResult> {
  return new Promise((resolve, reject) => {
    const remove = () => signal.removeEventListener('abort', abort);
    const abort = () => {
      remove();
      reject(new ProtectedExecutionError('execution-limit'));
    };
    signal.addEventListener('abort', abort, { once: true });
    job.result.then((result) => { remove(); resolve(result); }, (error) => { remove(); reject(error); });
    if (signal.aborted) abort();
  });
}

/**
 * Create a one-use handler from host-authenticated session state. Register the handler
 * as the Tool's execute callback, including when adapting it to MCP.
 */
export function bindProtectedExecution(
  host: ProtectedExecutionHost,
  principal: AuthenticatedPrincipal,
  grant: CapabilityGrant,
  definition: ProtectedCapability,
  cancellation?: AbortSignal
): (input: unknown) => Promise<IsolatedResult> {
  const identity = Object.freeze({ ...principal });
  const grantSnapshot = Object.freeze({ ...grant, resource: Object.freeze({ ...grant.resource }), permissions: Object.freeze([...grant.permissions]) });
  const capability = Object.freeze({ ...definition, resource: Object.freeze({ ...definition.resource }),
    args: Object.freeze([...definition.args]), permissions: Object.freeze([...definition.permissions]) });
  const staging = Object.freeze({ ...host.staging, sourceRoots: Object.freeze([...host.staging.sourceRoots]),
    inputTypes: Object.freeze({ ...host.staging.inputTypes }) });
  const backend = host.backend;
  let consumed = false;

  return async (input) => {
    const executionId = randomUUID();
    const emit = (id: Decision) => {
      const [domain, remediation] = decisions[id];
      try {
        host.record({ id, domain, remediation, executionId, assessedAt: new Date().toISOString(),
          status: id === 'isolation-unavailable' ? 'unknown' : 'confirmed',
          severity: id === 'execution-complete' || id === 'execution-authorized' ? 'info' : 'error', evidence: id });
      } catch {
        throw new ProtectedExecutionError('execution-failed');
      }
    };
    const deny = (code: Exclude<Decision, 'execution-complete' | 'execution-authorized'>): never => { throw new ProtectedExecutionError(code); };
    const checkGrant = async (assetId: string) => {
      const expected = capability.resource;
      const actual = grantSnapshot.resource;
      if (!capability.permissions.includes('filesystem:read') || !identity.principalId || !identity.tenantId || identity.principalId !== grantSnapshot.principalId
        || identity.tenantId !== grantSnapshot.tenantId || capability.id !== grantSnapshot.capabilityId
        || assetId !== grantSnapshot.assetId || !Number.isSafeInteger(grantSnapshot.expiresAt) || grantSnapshot.expiresAt <= Date.now()
        || actual.id !== expected.id || actual.source !== expected.source || actual.revision !== expected.revision || actual.sha256 !== expected.sha256
        || capability.permissions.length !== grantSnapshot.permissions.length
        || new Set(capability.permissions).size !== capability.permissions.length
        || !capability.permissions.every((permission) => grantSnapshot.permissions.includes(permission))
        || !await host.isGrantActive(grantSnapshot)) deny('grant-denied');
    };
    const checkTrust = async () => {
      const trust = await host.getTrust(capability.resource);
      if (trust?.revokedAt !== undefined || trust?.stage === 'revoked') deny('resource-revoked');
      if (!trust || !isResourceApproved(trust, capability.resource, capability.permissions)) deny('resource-denied');
    };
    try {
      const assetId = assetIdFrom(input);
      if (consumed) deny('grant-denied');
      consumed = true;
      await checkGrant(assetId);
      await checkTrust();
      if (!backend || !backend.verifyIsolation()) throw new ProtectedExecutionError('isolation-unavailable');
      const limits = [staging.maxInputBytes, capability.maxOutputBytes, capability.timeoutMs];
      if (limits.some((value) => !Number.isSafeInteger(value) || value <= 0)
        || staging.maxInputBytes > 64 * 1024 * 1024 || capability.maxOutputBytes > 64 * 1024 * 1024 || capability.timeoutMs > 2_147_483_647
        || capability.args.some((value) => value.includes('\0'))) deny('execution-limit');
      if (cancellation?.aborted) deny('execution-limit');
      if (!await host.claimGrant(grantSnapshot)) deny('grant-denied');
      const timeoutMs = Math.min(capability.timeoutMs, grantSnapshot.expiresAt - Date.now());
      if (timeoutMs <= 0) deny('grant-denied');
      const controller = new AbortController();
      const deadline = performance.now() + timeoutMs;
      const timeout = setTimeout(() => controller.abort(), timeoutMs);
      const signal = cancellation ? AbortSignal.any([controller.signal, cancellation]) : controller.signal;
      let directory: string | undefined;
      let job: IsolatedJob | undefined;
      let result: IsolatedResult;
      try {
        const asset = await host.resolveAsset(identity.tenantId, assetId);
        if (!asset || asset.tenantId !== identity.tenantId) throw new ProtectedExecutionError('tenant-denied');
        const staged = await stageAsset(asset.sourcePath, staging, signal).catch(() => deny(signal.aborted ? 'execution-limit' : 'staging-denied'));
        directory = staged.directory;
        if (!await backend.verifyArtifact(capability.resource)) deny('integrity-mismatch');
        await checkTrust();
        await checkGrant(assetId);
        const remaining = Math.floor(deadline - performance.now());
        if (signal.aborted || remaining <= 0) deny('execution-limit');
        if (!backend.verifyIsolation()) deny('isolation-unavailable');
        emit('execution-authorized');
        job = backend.start({ resource: capability.resource, arguments: capability.args, stagedInput: staged.inputPath,
          maxOutputBytes: capability.maxOutputBytes, timeoutMs: remaining, signal, env: Object.freeze({}),
          filesystem: 'staged-input-only', network: 'disabled' });
        result = await waitForResult(job, signal);
        if (signal.aborted || !(result.stdout instanceof Uint8Array) || !(result.stderr instanceof Uint8Array)
          || result.stdout.byteLength + result.stderr.byteLength > capability.maxOutputBytes) deny('execution-limit');
      } finally {
        clearTimeout(timeout);
        try {
          if (job) await job.terminateTree();
          if (directory) await rm(directory, { recursive: true, force: true });
        } catch {
          deny('cleanup-failed');
        }
      }
      await checkGrant(assetId);
      await checkTrust();
      if (signal.aborted || performance.now() >= deadline) deny('execution-limit');
      emit('execution-complete');
      return result;
    } catch (error) {
      const failure = error instanceof ProtectedExecutionError ? error : new ProtectedExecutionError('execution-failed');
      emit(failure.code);
      throw failure;
    }
  };
}
