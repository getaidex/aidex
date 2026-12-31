import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, realpath, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { catalogDigest, ResourceCatalog, serializeCatalogSnapshot, type CatalogResource } from '@aidex/catalog';
import type { ProtectedExecutionHost } from '@aidex/capabilities-runtime';
import { describe, expect, it, vi } from 'vitest';
import { parseCreativeRecipe, SharedContentStudio } from '../index.js';
import { CreativeEngine, type CreativeStepBinding } from '../server.js';

const time = '2026-12-30T00:00:00.000Z';
const sha = (value: string) => createHash('sha256').update(value).digest('hex');
const resource = { id: 'check-glb', source: 'https://example.org/validator', revision: 'test', sha256: 'a'.repeat(64) };
const permissions = ['filesystem:read'];
const evidence = { status: 'verified', assessedAt: time, references: ['fixtures/glb.md'] } as const;
const entry: CatalogResource = {
  id: resource.id, source: resource.source, revision: resource.revision, artifactSha256: resource.sha256,
  name: 'Fixture validator', type: 'validator', capabilities: ['asset.validate'],
  compatibility: { platforms: ['test-worker'] }, dependencies: [], requirements: [], commercialUse: 'allowed',
  cost: 'zero-fee', sourceEvidence: evidence, runtimeEvidence: evidence, securityFindings: [], disposition: 'candidate',
  alternatives: [], overlaps: [], recipes: [],
};
const recipe = {
  schemaVersion: 1, id: 'fixture.recipe', version: '1', purpose: 'Certify one GLB', evidence: 'validated',
  evidenceRefs: ['fixtures/glb.md'], compatibility: {}, inputs: { source: 'glb' }, outputs: { report: 'report' },
  steps: [{ id: 'validate', capability: 'asset.validate', action: 'protected', input: 'source', output: 'report',
    resources: [resource.id], permissions, instruction: 'Run the approved validator' }],
  requirements: [], gates: { structural: ['Validator result'], visual: ['Human review'] }, performance: [], limitations: [],
};
const stack = { platforms: ['test-worker'] };
const input = { assetId: 'asset', kind: 'glb', sha256: sha('glTF-fixture') } as const;

async function catalog(resources = [entry]) {
  const text = serializeCatalogSnapshot({ schemaVersion: 1, version: 'fixtures', resources });
  return ResourceCatalog.open(text, await catalogDigest(text));
}

async function fixture(run: (data: {
  binding: CreativeStepBinding;
  launch: ReturnType<typeof vi.fn<() => void>>;
  cleanup: ReturnType<typeof vi.fn<() => Promise<void>>>;
  backend: NonNullable<ProtectedExecutionHost['backend']>;
}) => Promise<void>) {
  const root = await realpath(await mkdtemp(join(tmpdir(), 'aidex-creative-')));
  try {
    const sourceRoot = join(root, 'sources');
    const stagingRoot = join(root, 'stage');
    await mkdir(sourceRoot);
    await mkdir(stagingRoot, { mode: 0o700 });
    const sourcePath = join(sourceRoot, 'test.glb');
    await writeFile(sourcePath, 'glTF-fixture');
    const launch = vi.fn<() => void>();
    let stagedInput: string;
    const cleanup = vi.fn(async () => { expect((await stat(stagedInput)).isFile()).toBe(true); });
    const backend: NonNullable<ProtectedExecutionHost['backend']> = {
      verifyIsolation: () => true, verifyArtifact: async () => true,
      start: (job) => {
        launch();
        stagedInput = job.stagedInput;
        return { result: readFile(stagedInput).then((data) => {
          expect(data.toString()).toBe('glTF-fixture');
          return { exitCode: 0, stdout: Buffer.from('{}'), stderr: Buffer.alloc(0) };
        }), terminateTree: cleanup };
      },
    };
    const principal = { principalId: 'operator', tenantId: 'tenant' };
    const host: ProtectedExecutionHost = {
      backend,
      staging: { sourceRoots: [sourceRoot], stagingRoot, maxInputBytes: 128, inputTypes: { '.glb': (bytes) => bytes[0] === 0x67 } },
      resolveAsset: async () => ({ tenantId: 'tenant', sourcePath }),
      getTrust: async () => ({ ...resource, stage: 'approved', license: 'verified', requestedPermissions: permissions,
        evidence: ['fixtures/glb.md'], assessedAt: time, approval: { ...resource, permissions, authority: 'operator' } }),
      claimGrant: async () => true, isGrantActive: async () => true, record: vi.fn(),
    };
    await run({ binding: {
      host, principal, grant: { ...principal, id: 'grant', capabilityId: 'asset.validate', assetId: 'asset',
        resource, permissions, expiresAt: Date.now() + 3000 },
      capability: { id: 'asset.validate', resource, permissions, args: [], timeoutMs: 1000, maxOutputBytes: 128 },
      verifyArtifact: async () => ({ assetId: 'report', kind: 'report', sha256: sha('{}') }),
    }, launch, cleanup, backend });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

describe('Creative Engine and Shared Content Studio', () => {
  it('validates recipe order, resource references, and rejects approval fields', async () => {
    expect(() => parseCreativeRecipe({ ...recipe, approved: true })).toThrow('Invalid creative object');
    expect(() => parseCreativeRecipe({ ...recipe, steps: [{ ...recipe.steps[0], input: 'report' }] })).toThrow('artifact order');
    const studio = new SharedContentStudio(await catalog());
    expect(() => studio.plan({ ...recipe, steps: [{ ...recipe.steps[0], resources: ['unlisted'] }] }, stack, time))
      .toThrow('resource or capability reference');
  });

  it('keeps compatibility, historical evidence, and restricted resources advisory', async () => {
    const studio = new SharedContentStudio(await catalog());
    expect(studio.plan(recipe, {}, time).steps[0].blockers).toContain('compatibility-unresolved');
    expect(studio.plan({ ...recipe, evidence: 'historical' }, stack, time).mode).toBe('advisory');
    for (const disposition of ['rejected', 'quarantined'] as const) {
      const restricted = new SharedContentStudio(await catalog([{ ...entry, disposition }]));
      expect(restricted.plan(recipe, stack, time).steps[0].blockers).toContain('no-candidate');
    }
    const unverified = new SharedContentStudio(await catalog([{ ...entry, runtimeEvidence: { status: 'unknown', references: [] } }]));
    expect(unverified.plan(recipe, stack, time).steps[0].blockers).toContain('runtime-evidence-unverified');
  });

  it('uses the workflow lifecycle and emits verified artifact provenance through a simulated worker', async () => {
    const snapshot = await catalog();
    const engine = new CreativeEngine(snapshot);
    await fixture(async ({ binding, launch, cleanup }) => {
      const events = vi.fn();
      const results = await engine.execute(recipe, stack, time, { source: input }, new Map([['validate', binding]]), { onEvent: events });
      expect(launch).toHaveBeenCalledOnce();
      expect(cleanup).toHaveBeenCalledOnce();
      expect(results.report.provenance).toMatchObject({ catalogSha256: snapshot.sha256, inputSha256: input.sha256, resourceSha256: resource.sha256 });
      expect(events.mock.calls.map(([event]) => event.type)).toEqual(['workflow-started', 'step-started', 'step-completed', 'workflow-completed']);
    });
  });

  it('refuses advisory execution, missing isolation, tampered input bytes and wrong artifact types', async () => {
    const engine = new CreativeEngine(await catalog());
    await fixture(async ({ binding, launch }) => {
      const bindings = new Map([['validate', binding]]);
      await expect(engine.execute({ ...recipe, evidence: 'advisory' }, stack, time, { source: input }, bindings)).rejects.toThrow('Advisory');
      await expect(engine.execute(recipe, stack, time, { source: { ...input, kind: 'audio' } }, bindings)).rejects.toThrow('artifact');
      await expect(engine.execute(recipe, stack, time, { source: input }, new Map([
        ['validate', { ...binding, host: { ...binding.host, backend: undefined } }],
      ]))).rejects.toThrow('isolation unavailable');
      await expect(engine.execute(recipe, stack, time, { source: { ...input, sha256: sha('wrong bytes') } }, bindings)).rejects.toThrow('step failed');
      expect(launch).not.toHaveBeenCalled();
    });
  });

  it('checks the entire ordered workflow has matching bindings before launching any step', async () => {
    const engine = new CreativeEngine(await catalog());
    await fixture(async ({ binding, launch }) => {
      const sequence = { ...recipe, outputs: { ...recipe.outputs, qa: 'report' }, steps: [
        ...recipe.steps, { ...recipe.steps[0], id: 'qa', input: 'report', output: 'qa' },
      ] };
      await expect(engine.execute(sequence, stack, time, { source: input }, new Map([['validate', binding]])))
        .rejects.toThrow('Missing protected creative binding');
      expect(launch).not.toHaveBeenCalled();
    });
  });

  it('waits for simulated isolation cleanup before reporting cancellation', async () => {
    const engine = new CreativeEngine(await catalog());
    await fixture(async ({ binding, backend }) => {
      const controller = new AbortController();
      const cleanup = vi.fn(async () => {});
      const scoped: CreativeStepBinding = { ...binding, host: { ...binding.host, backend: {
        ...backend, start: () => {
          queueMicrotask(() => controller.abort());
          return { result: new Promise(() => {}), terminateTree: cleanup };
        },
      } } };
      const events = vi.fn();
      await expect(engine.execute(recipe, stack, time, { source: input }, new Map([['validate', scoped]]),
        { signal: controller.signal, onEvent: events })).rejects.toBeInstanceOf(Error);
      expect(cleanup).toHaveBeenCalledOnce();
      expect(events.mock.calls.at(-1)?.[0]).toMatchObject({ type: 'workflow-cancelled' });
    });
  });
});
