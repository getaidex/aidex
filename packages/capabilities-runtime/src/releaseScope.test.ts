import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { bindProtectedExecution, type ProtectedExecutionHost } from './index.js';

// Backs the disabled protected execution statement in docs/release/2.0.0-release-scope.md. It does not verify isolation.
describe('release scope: protected execution is disabled', () => {
  const resource = { id: 'tool', source: 'local-fixture', revision: '1', sha256: 'a'.repeat(64) };
  const permissions = ['filesystem:read'];
  const principal = { principalId: 'person', tenantId: 'tenant' };
  const grant = { ...principal, id: 'one', capabilityId: 'run', assetId: 'asset', resource, permissions, expiresAt: Date.now() + 60_000 };
  const start = vi.fn();
  const claimGrant = vi.fn(async () => true);

  it.each([
    ['no backend', undefined],
    ['an unverified backend', { verifyIsolation: () => false, verifyArtifact: async () => true, start }],
  ])('refuses an approved request with %s', async (_, backend) => {
    const host: ProtectedExecutionHost = {
      backend, claimGrant, isGrantActive: async () => true, record: vi.fn(), resolveAsset: async () => undefined,
      staging: { sourceRoots: [], stagingRoot: '/unused', maxInputBytes: 1, inputTypes: {} },
      getTrust: async () => ({ ...resource, stage: 'approved', license: 'verified', requestedPermissions: permissions,
        approval: { ...resource, authority: 'reviewer', permissions }, evidence: ['test'], assessedAt: new Date().toISOString() }),
    };
    const run = bindProtectedExecution(host, principal, grant,
      { id: 'run', resource, permissions, args: [], timeoutMs: 1000, maxOutputBytes: 16 });
    await expect(run({ assetId: 'asset' })).rejects.toMatchObject({ code: 'isolation-unavailable' });
    expect(start).not.toHaveBeenCalled();
    expect(claimGrant).not.toHaveBeenCalled();
  });

  it('bundles no isolation backend in any package', () => {
    const packages = fileURLToPath(new URL('../../', import.meta.url));
    const sources = readdirSync(packages, { withFileTypes: true }).filter((entry) => entry.isDirectory()).flatMap(({ name }) =>
      readdirSync(join(packages, name, 'src'), { recursive: true, encoding: 'utf8' })
        .filter((file) => /\.[cm]?tsx?$/.test(file) && !/\.test\./.test(file)).map((file) => join(name, 'src', file)));
    expect(sources.sort().filter((file) => readFileSync(join(packages, file), 'utf8').includes('verifyIsolation')))
      // The contract itself, and CreativeEngine, which only wraps the backend its host supplies.
      .toEqual([join('capabilities-runtime', 'src', 'protectedExecution.ts'), join('media', 'src', 'creative', 'CreativeEngine.ts')]);
  });
});
