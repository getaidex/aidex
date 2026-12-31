import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  acceptBlueprintProposal, canonicalResourceSource, catalogDigest, EngineCatalog, planProject,
  ResourceCatalog, reviewCandidate, serializeCatalogSnapshot, submitCandidate, validateBlueprintProposal,
  type CatalogResource, type CatalogSnapshot,
} from '../index.js';
import { CatalogFileStore } from '../server.js';

const assessedAt = '2026-12-30T12:00:00.000Z';
const unknown = { status: 'unknown', references: [] } as const;
const sample: CatalogResource = {
  id: 'graphics.render', name: 'Renderer', source: 'https://github.com/Example/Renderer.git/',
  type: 'library', capabilities: ['canvas-render', 'diagram'], compatibility: { languages: ['Wasm'] },
  dependencies: ['linear-algebra'], requirements: ['offline'], license: 'MIT', commercialUse: 'allowed', cost: 'zero-fee',
  sourceEvidence: { status: 'verified', assessedAt, references: ['evidence/renderer.md'] },
  runtimeEvidence: unknown, securityFindings: [], disposition: 'candidate', alternatives: [], overlaps: [],
  recipes: ['recipes/render.md'], shieldRef: 'shield:renderer',
};

const make = (resources: CatalogResource[] = [sample]): CatalogSnapshot => ({ schemaVersion: 1, version: 'preview-1', resources });
const submission = { url: 'https://github.com/EXAMPLE/Renderer/', domains: [], provenance: {
  channel: 'manual', contributor: 'dev-1', receivedAt: assessedAt,
} } as const;

async function open(resources?: CatalogResource[]) {
  const text = serializeCatalogSnapshot(make(resources));
  return ResourceCatalog.open(text, await catalogDigest(text));
}

describe('portable resource catalog', () => {
  it('canonically serializes ordering and source identities independently of the engine catalog', async () => {
    const other = { ...sample, id: 'other', source: 'https://example.org/another' };
    expect(serializeCatalogSnapshot(make([other, sample]))).toBe(serializeCatalogSnapshot(make([sample, other])));
    const catalog = await open([other, sample]);
    expect(catalog.find(sample.id)?.source).toBe('https://github.com/example/renderer');
    expect(catalog.findByCapability('diagram')).toHaveLength(2);
    expect(new EngineCatalog().list()).toEqual([]);
    const result = catalog.find(sample.id)!;
    Object.assign(result, { disposition: 'rejected' });
    expect(catalog.find(sample.id)?.disposition).toBe('candidate');
  });

  it('rejects version mismatches, duplicate sources, forged approval and invalid URL credentials', async () => {
    const text = serializeCatalogSnapshot(make());
    await expect(ResourceCatalog.open(text + ' ', await catalogDigest(text))).rejects.toThrow('integrity mismatch');
    const future = text.replace('"schemaVersion":1', '"schemaVersion":2');
    await expect(ResourceCatalog.open(future, await catalogDigest(future))).rejects.toThrow('schema version');
    expect(() => serializeCatalogSnapshot(make([sample, { ...sample, id: 'copy', source: 'https://github.com/example/renderer' }])))
      .toThrow('Duplicate source');
    expect(() => serializeCatalogSnapshot(make([{ ...sample, approval: { authority: 'agent' } } as CatalogResource]))).toThrow('Unknown');
    expect(() => canonicalResourceSource('https://user:secret@example.org/image')).toThrow('credential-free');
    expect(() => serializeCatalogSnapshot(make([{ ...sample, recipes: ['/Users/fixture/recipe.md'] }]))).toThrow('reference');
  });

  it('preserves unknown evidence and excludes quarantined, rejected, stale or incompatible candidates from plans', async () => {
    const catalog = await open([
      sample,
      { ...sample, id: 'blocked', source: undefined, sourceEvidence: unknown, disposition: 'quarantined', capabilities: ['blocked'] },
      { ...sample, id: 'rejected', source: undefined, sourceEvidence: unknown, disposition: 'rejected', capabilities: ['rejected'] },
      { ...sample, id: 'stale', source: 'https://example.org/stale', capabilities: ['stale'],
        sourceEvidence: { ...sample.sourceEvidence, reassessAt: assessedAt } },
    ]);
    const project = { description: 'Existing renderer', stack: { languages: ['Wasm'] }, capabilities: [
      { id: 'canvas-render', integration: 'native' }, { id: 'diagram', integration: 'blueprint-only' },
      { id: 'blocked', integration: 'protocol' }, { id: 'rejected', integration: 'native' },
      { id: 'stale', integration: 'blueprint-only' },
    ] } as const;
    const plan = planProject(catalog, 'project-1', project, assessedAt);
    expect(plan.recommendations.map((entry) => entry.capability)).toEqual(['canvas-render', 'diagram']);
    expect(plan.unresolved).toEqual(['blocked', 'canvas-render', 'rejected', 'stale']);
    expect(plan.catalog.sha256).toBe(catalog.sha256);
    expect(catalog.find('blocked')?.runtimeEvidence.status).toBe('unknown');
    expect(planProject(catalog, 'project-1', { ...project, stack: { languages: ['Go'] } }, assessedAt).recommendations).toEqual([]);
  });
});

describe('candidate and blueprint review', () => {
  it('defaults to all domains and deduplicates without promoting reviewed or rejected entries', () => {
    const first = submitCandidate({ schemaVersion: 1, candidates: [] }, submission);
    const rejected = reviewCandidate(first, submission.url, 'rejected', () => true);
    const again = submitCandidate(rejected, { ...submission, url: 'https://github.com/example/renderer.git',
      domains: ['canvas-render'], provenance: { ...submission.provenance, channel: 'public-metadata' } });
    expect(again.candidates).toHaveLength(1);
    expect(again.candidates[0]).toMatchObject({ review: 'rejected', domains: [] });
    expect(again.candidates[0].submissions).toHaveLength(2);
    expect(() => reviewCandidate(first, submission.url, 'reviewing', () => false)).toThrow('not authorized');
    expect(() => submitCandidate(first, { ...submission, review: 'approved' })).toThrow('Unknown');
  });

  it('checks untrusted proposal versions, resource references and developer authorization', async () => {
    const catalog = await open();
    const blueprint = planProject(catalog, 'v1', { description: 'Wasm project', stack: { languages: ['Wasm'] }, capabilities: [
      { id: 'diagram', integration: 'blueprint-only' },
    ] }, assessedAt);
    const proposal = { schemaVersion: 1, blueprintVersion: 'v1', catalogSha256: catalog.sha256,
      provenance: { agent: 'test-agent', submittedAt: assessedAt },
      changes: [{ kind: 'compatibility-correction', resourceId: sample.id, compatibility: { languages: ['Wasm'] } }] };
    expect(() => validateBlueprintProposal({ ...proposal, blueprintVersion: 'older' }, blueprint, catalog)).toThrow('stale');
    expect(() => validateBlueprintProposal({ ...proposal, changes: [{ ...proposal.changes[0], resourceId: 'missing' }] }, blueprint, catalog)).toThrow('Unknown');
    expect(() => validateBlueprintProposal({ ...proposal, changes: [{ kind: 'execute', command: 'fixture' }] }, blueprint, catalog)).toThrow('Unsupported');
    expect(() => acceptBlueprintProposal(proposal, blueprint, catalog, () => undefined)).toThrow('authorization');
    expect(acceptBlueprintProposal(proposal, blueprint, catalog, () => 'developer-1').scope).toBe('local-project');
    expect(catalog.find(sample.id)).toMatchObject({ disposition: 'candidate', shieldRef: 'shield:renderer' });
  });

  it('persists only validated local records and detects corrupted cached bytes', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'aidex-catalog-test-'));
    try {
      const store = await CatalogFileStore.open(directory);
      const text = serializeCatalogSnapshot(make());
      const hash = await catalogDigest(text);
      await store.cacheSnapshot(text, hash);
      expect((await store.readSnapshot(hash)).version).toBe('preview-1');
      await store.submit(submission);
      const loaded = await CatalogFileStore.open(directory);
      const original = await readFile(join(directory, 'inbox.json'), 'utf8');
      expect((await loaded.readInbox()).candidates).toHaveLength(1);
      await expect(loaded.submit({ ...submission, approved: true })).rejects.toThrow('Unknown');
      expect(await readFile(join(directory, 'inbox.json'), 'utf8')).toBe(original);
      await writeFile(join(directory, `catalog-${hash}.json`), 'corrupt');
      await expect(loaded.readSnapshot(hash)).rejects.toThrow('integrity mismatch');
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });
});
