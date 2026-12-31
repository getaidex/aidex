import { chmod, mkdir, mkdtemp, readFile, realpath, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  bindProtectedExecution, type CapabilityGrant, type IsolatedResult, type IsolationBackend,
  type ProtectedCapability, type ProtectedExecutionHost, type ResourceTrustRecord,
} from './index.js';

const resource = { id: 'validator', source: 'local-fixture', revision: '1', sha256: 'a'.repeat(64) };
const principal = { principalId: 'person', tenantId: 'tenant' };
const permissions = ['filesystem:read'];
const capability: ProtectedCapability = { id: 'validate', resource, permissions, args: ['--json'], timeoutMs: 1000, maxOutputBytes: 16 };
const good: IsolatedResult = { exitCode: 0, stdout: Buffer.from('{}'), stderr: Buffer.alloc(0) };

describe('protected execution with a simulated supervisor', () => {
  let root: string;
  let source: string;
  let stagingRoot: string;
  let grant: CapabilityGrant;
  let host: ProtectedExecutionHost;
  let trust: ResourceTrustRecord;
  let backend: IsolationBackend;

  beforeEach(async () => {
    root = await realpath(await mkdtemp(join(tmpdir(), 'aidex-protected-')));
    source = join(root, 'source', 'fixture.glb');
    stagingRoot = join(root, 'staging');
    await mkdir(join(root, 'source'));
    await mkdir(stagingRoot, { mode: 0o700 });
    await chmod(stagingRoot, 0o700);
    await writeFile(source, 'glTFfixture');
    grant = { ...principal, id: 'one', capabilityId: capability.id, assetId: 'asset', resource, permissions, expiresAt: Date.now() + 10_000 };
    trust = { ...resource, stage: 'approved', license: 'verified', requestedPermissions: permissions,
      approval: { ...resource, authority: 'reviewer', permissions }, evidence: ['local-test'], assessedAt: new Date().toISOString() };
    backend = { verifyIsolation: () => true, verifyArtifact: async () => true,
      start: vi.fn(() => ({ result: Promise.resolve(good), terminateTree: vi.fn(async () => {}) })) };
    const claimed = new Set<string>();
    host = { backend, staging: { sourceRoots: [join(root, 'source')], stagingRoot, maxInputBytes: 16,
      inputTypes: { '.glb': (bytes) => Buffer.from(bytes).subarray(0, 4).toString() === 'glTF' } },
      resolveAsset: async () => ({ tenantId: principal.tenantId, sourcePath: source }),
      getTrust: async () => trust, claimGrant: async (entry) => !claimed.has(entry.id) && !!claimed.add(entry.id),
      isGrantActive: async () => true, record: vi.fn() };
  });
  afterEach(() => rm(root, { recursive: true, force: true }));

  const execute = (signal?: AbortSignal) => bindProtectedExecution(host, principal, grant, capability, signal)({ assetId: 'asset' });

  it('passes only staged bytes and fixed policy, cleans the tree and denies grant reuse', async () => {
    let staged = '';
    const stop = vi.fn(async () => { expect((await stat(staged)).isFile()).toBe(true); });
    const start: IsolationBackend['start'] = (job) => {
      staged = job.stagedInput;
      expect(staged).not.toBe(source);
      expect(job).toMatchObject({ arguments: ['--json'], env: {}, filesystem: 'staged-input-only', network: 'disabled' });
      return { terminateTree: stop, result: readFile(staged).then((bytes) => {
        expect(bytes.toString()).toBe('glTFfixture');
        return good;
      }) };
    };
    host = { ...host, backend: { ...backend, start } };
    await expect(execute()).resolves.toEqual(good);
    expect(stop).toHaveBeenCalledOnce();
    await expect(stat(staged)).rejects.toMatchObject({ code: 'ENOENT' });
    await expect(execute()).rejects.toMatchObject({ code: 'grant-denied' });
  });

  it('rejects forged claims, cross-tenant assets and escalated grants before launch', async () => {
    await expect(bindProtectedExecution(host, principal, grant, capability)({ assetId: 'asset', tenantId: 'other' }))
      .rejects.toMatchObject({ code: 'invalid-input' });
    await expect(bindProtectedExecution(host, { ...principal, principalId: 'forged' }, grant, capability)({ assetId: 'asset' }))
      .rejects.toMatchObject({ code: 'grant-denied' });
    await expect(bindProtectedExecution(host, principal, { ...grant, permissions: [...permissions, 'network'] }, capability)({ assetId: 'asset' }))
      .rejects.toMatchObject({ code: 'grant-denied' });
    host = { ...host, resolveAsset: async () => ({ tenantId: 'other', sourcePath: source }) };
    await expect(execute()).rejects.toMatchObject({ code: 'tenant-denied' });
    expect(backend.start).not.toHaveBeenCalled();
    expect(JSON.stringify(vi.mocked(host.record).mock.calls)).not.toContain(source);
  });

  it.each(['revoked', 'changed', 'unavailable', 'expired'] as const)('fails closed for %s authorization', async (scenario) => {
    if (scenario === 'revoked') trust = { ...trust, stage: 'revoked' };
    if (scenario === 'changed') host = { ...host, backend: { ...backend, verifyArtifact: async () => false } };
    if (scenario === 'unavailable') host = { ...host, backend: undefined };
    if (scenario === 'expired') grant = { ...grant, expiresAt: Date.now() - 1 };
    const codes = { revoked: 'resource-revoked', changed: 'integrity-mismatch', unavailable: 'isolation-unavailable', expired: 'grant-denied' };
    await expect(execute()).rejects.toMatchObject({ code: codes[scenario] });
    expect(backend.start).not.toHaveBeenCalled();
  });

  it('does not transfer approval to a new revision or changed permission set', async () => {
    trust = { ...trust, approval: { ...trust.approval!, revision: 'older' } };
    await expect(execute()).rejects.toMatchObject({ code: 'resource-denied' });
    trust = { ...trust, approval: { ...resource, authority: 'reviewer', permissions: ['network'] } };
    await expect(execute()).rejects.toMatchObject({ code: 'resource-denied' });
    expect(backend.start).not.toHaveBeenCalled();
  });

  it('withholds output if the grant is revoked while the backend is active', async () => {
    let active = true;
    const stop = vi.fn(async () => {});
    host = { ...host, isGrantActive: async () => active, backend: { ...backend, start: () => {
      active = false;
      return { result: Promise.resolve(good), terminateTree: stop };
    } } };
    await expect(execute()).rejects.toMatchObject({ code: 'grant-denied' });
    expect(stop).toHaveBeenCalledOnce();
  });

  it('quarantines staging if simulated process tree cleanup is unconfirmed', async () => {
    let staged = '';
    host = { ...host, backend: { ...backend, start: (job) => {
      staged = job.stagedInput;
      return { result: Promise.resolve(good), terminateTree: async () => { throw new Error(source); } };
    } } };
    await expect(execute()).rejects.toMatchObject({ code: 'cleanup-failed' });
    expect((await stat(staged)).isFile()).toBe(true);
    expect(JSON.stringify(vi.mocked(host.record).mock.calls)).not.toContain(source);
  });

  it.each(['outside', 'symlink', 'traversal', 'oversized', 'wrong-type'] as const)('rejects %s input during staging', async (scenario) => {
    const outside = join(root, 'fixture.glb');
    await writeFile(outside, 'glTFoutside');
    const actual = source;
    if (scenario === 'oversized') await writeFile(actual, 'glTF'.repeat(10));
    if (scenario === 'wrong-type') await writeFile(actual, 'bad');
    if (scenario === 'outside') source = outside;
    if (scenario === 'traversal') source = `${root}/source/../fixture.glb`;
    if (scenario === 'symlink') {
      source = join(root, 'source', 'link.glb');
      await symlink(outside, source);
    }
    await expect(execute()).rejects.toMatchObject({ code: 'staging-denied' });
    expect(backend.start).not.toHaveBeenCalled();
  });

  it('applies cancellation and output budgets and requests simulated tree cleanup', async () => {
    const cancel = new AbortController();
    const stop = vi.fn(async () => {});
    host = { ...host, backend: { ...backend, start: () => {
      queueMicrotask(() => cancel.abort());
      return { result: new Promise(() => {}), terminateTree: stop };
    } } };
    await expect(execute(cancel.signal)).rejects.toMatchObject({ code: 'execution-limit' });
    expect(stop).toHaveBeenCalledOnce();
    grant = { ...grant, id: 'second' };
    host = { ...host, backend: { ...backend, start: () => ({
      result: Promise.resolve({ ...good, stdout: new Uint8Array(17) }), terminateTree: stop,
    }) } };
    await expect(execute()).rejects.toMatchObject({ code: 'execution-limit' });
    expect(stop).toHaveBeenCalledTimes(2);
  });
});
