import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import * as checks from '../../../design/src/checks/index.js';
import * as layout from '../../../design/src/layout/index.js';
import * as documents from '../../../document/src/inspect/index.js';
import { parseCreativeRecipe, type CreativeArtifact, type CreativeArtifactKind, type CreativeRecipe } from '../creative/CreativeRecipe.js';
import { SharedContentStudio } from '../creative/SharedContentStudio.js';
import { CreativeEngine } from '../server.js';
import { getCreativeRecipe, listCreativeRecipes, loadCreativeCatalog, loadCreativeRecipes } from './data.js';
import {
  createAssetQualityFunctions, createCollectionFunctions, createCreativeLibrary, createDocumentFunctions,
  createMemoryArtifactStore, createPrintFunctions, parseCreativeBrief, runCreativePlan,
  type CreativeApproval, type CreativeLibraryFunction, type CreativeRunOptions,
} from './index.js';

const assessedAt = '2026-12-31T00:00:00.000Z';
const catalog = await loadCreativeCatalog();
const functions = [
  ...createAssetQualityFunctions(), ...createPrintFunctions(layout),
  ...createCollectionFunctions(layout, checks), ...createDocumentFunctions(documents),
];
const library = createCreativeLibrary(functions);
const brief = {
  schemaVersion: 1, id: 'brief-1', title: 'Studio cards', content: { name: 'Asha Rao', role: 'Print Designer', contact: ['asha@example.com'] },
  style: { id: 'blue', version: '1', colors: { accent: '#1d4ed8', ink: '#111827', paper: '#ffffff' } },
};
const gltf = (clips: string[]) => JSON.stringify({
  asset: { version: '2.0' }, nodes: [{ name: 'hips' }], skins: [{ joints: [0] }],
  animations: clips.map((name) => ({ name, channels: [], samplers: [] })),
});

async function setup(id: string, contents: Record<string, [CreativeArtifactKind, string]>) {
  const store = createMemoryArtifactStore();
  const inputs: Record<string, CreativeArtifact> = {};
  for (const [name, [kind, content]] of Object.entries(contents)) inputs[name] = await store.put(kind, content);
  const options: CreativeRunOptions = { recipe: getCreativeRecipe(id), catalog, library, store, inputs, assessedAt };
  const json = async (artifact: CreativeArtifact) => JSON.parse(new TextDecoder().decode(await store.read(artifact)));
  return { store, options, json };
}
const printSetup = () => setup('print-production', { brief: ['brief', JSON.stringify(brief)] });
const collectionSetup = () => setup('coordinated-collection', { brief: ['brief', JSON.stringify(brief)] });

describe('executable recipes', () => {
  it('character asset quality reports budgets, rig, clips and removals', async () => {
    const { options, json } = await setup('character-asset-quality', {
      before: ['glb', gltf(['idle', 'wave'])], candidate: ['glb', gltf(['idle'])],
      requirements: ['brief', JSON.stringify({ budget: { joints: 0 }, requiredClips: ['wave'], requiredJoints: ['hips', 'hand'] })],
    });
    const run = await runCreativePlan(options);
    expect(run.status).toBe('completed');
    const result = await json(run.artifacts.result);
    expect(result.passed).toBe(false);
    expect(result.quality.missingClips).toEqual(['wave']);
    expect(result.quality.missingJoints).toEqual(['hand']);
    expect(result.quality.violations).toHaveLength(1);
    expect(result.comparison.removedAnimations).toEqual(['wave']);
  });

  it('rejects misspelled budget keys instead of passing them', async () => {
    const { options } = await setup('character-asset-quality', {
      before: ['glb', gltf([])], candidate: ['glb', gltf([])], requirements: ['brief', JSON.stringify({ budget: { triangle: 1 } })],
    });
    await expect(runCreativePlan(options)).rejects.toMatchObject({ code: 'step-failed', stepId: 'quality' });
  });

  it('coordinated collection pauses for review and resumes with approval', async () => {
    const { options, json, store } = await collectionSetup();
    const paused = await runCreativePlan(options);
    expect(paused.status).toBe('awaiting-review');
    expect(paused.review?.inputs).toHaveLength(4);
    expect(paused.artifacts.manifest).toBeUndefined();
    expect((await json(paused.artifacts.checks)).findings).toBe(0);
    const approval: CreativeApproval = {
      stepId: 'approve', recipeSha256: paused.review!.recipeSha256, inputSha256: paused.review!.inputSha256,
      decision: 'approved', reviewer: 'owner', artifact: await store.put('report', 'Looks right'),
    };
    const done = await runCreativePlan({ ...options, approvals: [approval] });
    expect(done.status).toBe('completed');
    const manifest = await json(done.artifacts.manifest);
    expect(manifest.items.map((item: { name: string }) => item.name)).toEqual(['card', 'label', 'tag']);
    expect(manifest.items[0].artifact).toEqual(done.artifacts.card);
    expect(done.provenance.map((entry) => entry.step)).toEqual(['card', 'label', 'tag', 'check', 'approve', 'manifest']);

    const rejected = await runCreativePlan({ ...options, approvals: [{ ...approval, decision: 'rejected', artifact: undefined }] });
    expect(rejected.status).toBe('rejected');
    expect(rejected.artifacts.manifest).toBeUndefined();
  });

  it('refuses stale, forged or misdirected approvals', async () => {
    const { options, store } = await collectionSetup();
    const paused = await runCreativePlan(options);
    const good: CreativeApproval = {
      stepId: 'approve', recipeSha256: paused.review!.recipeSha256, inputSha256: paused.review!.inputSha256,
      decision: 'approved', reviewer: 'owner', artifact: await store.put('report', 'ok'),
    };
    const changed = await store.put('brief', JSON.stringify({ ...brief, content: { name: 'Someone Else' } }));
    const bad: Partial<CreativeRunOptions>[] = [
      { inputs: { brief: changed }, approvals: [good] },
      { approvals: [{ ...good, recipeSha256: 'a'.repeat(64) }] },
      { approvals: [{ ...good, stepId: 'card' }] },
      { approvals: [{ ...good, reviewer: ' ' }] },
      { approvals: [good, good] },
    ];
    for (const change of bad) {
      await expect(runCreativePlan({ ...options, ...change })).rejects.toMatchObject({ code: 'invalid-approval' });
    }
    await expect(runCreativePlan({ ...options, approvals: [{ ...good, artifact: undefined }] })).rejects.toMatchObject({ code: 'invalid-input' });
    await expect(runCreativePlan({ ...options, approvals: [{ ...good, artifact: { assetId: 'nope', kind: 'report', sha256: 'b'.repeat(64) } }] }))
      .rejects.toMatchObject({ code: 'invalid-input' });
  });

  it('print production writes SVG, preflight and a delivery manifest', async () => {
    const { options, json, store } = await printSetup();
    const run = await runCreativePlan(options);
    expect(new TextDecoder().decode(await store.read(run.artifacts.artwork))).toMatch(/^<svg xmlns=/);
    expect(await json(run.artifacts.delivery)).toMatchObject({ status: 'ready-for-proof', files: [{ artifact: run.artifacts.artwork }] });
    expect((await runCreativePlan(options)).artifacts).toEqual(run.artifacts);
  });

  it('document quality traces values to pages and flags what needs review', async () => {
    const { options, json } = await setup('document-quality', {
      document: ['reference', JSON.stringify({
        pages: [{ pageNumber: 1, text: 'Invoice number INV-1001' }], expectedPageCount: 2,
        fields: { number: 'INV-1001', total: 'USD 99.00' },
      })],
    });
    const result = await json((await runCreativePlan(options)).artifacts.result);
    expect(result).toMatchObject({ needsReview: true, untraced: 1, qualityFindings: 1 });
    expect(result.provenance.fields.number).toMatchObject({ status: 'found', pages: [1] });
  });
});

describe('runner safety', () => {
  it('runs nothing from advisory recipes', async () => {
    const advisory = loadCreativeRecipes().filter((recipe) => recipe.schemaVersion === 1);
    expect(advisory).toHaveLength(19);
    const { options } = await printSetup();
    for (const recipe of advisory) {
      await expect(runCreativePlan({ ...options, recipe })).rejects.toMatchObject({ code: 'not-executable' });
    }
    expect(listCreativeRecipes().filter((entry) => entry.execution === 'library').map((entry) => entry.id)).toEqual(
      ['character-asset-quality', 'coordinated-collection', 'print-production', 'document-quality']);
  });

  it('rejects unregistered capabilities before running anything, including object member names', async () => {
    const { options } = await printSetup();
    const run = vi.fn();
    const spy = createCreativeLibrary([{ ...library.get('print.render')!, run }]);
    await expect(runCreativePlan({ ...options, library: spy })).rejects.toMatchObject({ code: 'unregistered-capability' });
    expect(run).not.toHaveBeenCalled();
    const recipe = structuredClone(getCreativeRecipe('print-production')!) as { steps: { capability: string }[] } & CreativeRecipe;
    recipe.steps[0].capability = 'constructor';
    await expect(runCreativePlan({ ...options, recipe })).rejects.toMatchObject({ code: 'unregistered-capability' });
  });

  it.each<[string, (step: Record<string, unknown>) => void]>([
    ['unknown actions', (step) => { step.action = 'shell'; }],
    ['extra fields such as a module path', (step) => { step.module = './evil.js'; }],
    ['resources on library steps', (step) => { step.resources = ['three-js']; }],
    ['permissions on library steps', (step) => { step.permissions = ['filesystem:read']; }],
    ['unknown extra inputs', (step) => { step.with = ['missing']; }],
  ])('rejects %s', (_name, change) => {
    const recipe = structuredClone(getCreativeRecipe('print-production')!);
    change(recipe.steps[0] as unknown as Record<string, unknown>);
    expect(() => parseCreativeRecipe(recipe)).toThrow();
  });

  it('keeps schema 1 strict and unchanged', () => {
    const v2 = getCreativeRecipe('print-production')!;
    expect(() => parseCreativeRecipe({ ...v2, schemaVersion: 1 })).toThrow();
    expect(() => parseCreativeRecipe({ ...v2, schemaVersion: 3 })).toThrow();
  });

  it('does not let a library or mixed recipe into the protected engine', async () => {
    const { options } = await printSetup();
    const recipe = getCreativeRecipe('print-production')!;
    expect(new SharedContentStudio(catalog).plan(recipe, {}, assessedAt).mode).toBe('library-ready');
    await expect(new CreativeEngine(catalog).execute(recipe, {}, assessedAt, options.inputs, new Map())).rejects.toThrow('cannot execute');
  });

  it('does not run unvalidated or incompatible recipes', async () => {
    const { options } = await printSetup();
    const recipe = getCreativeRecipe('print-production')!;
    for (const change of [{ evidence: 'experimental' }, { compatibility: { platforms: ['browser'] } }]) {
      await expect(runCreativePlan({ ...options, recipe: { ...recipe, ...change } })).rejects.toMatchObject({ code: 'not-executable' });
    }
  });

  it('checks artifact kind, digest and size', async () => {
    const { options, store } = await printSetup();
    const input = options.inputs.brief;
    await expect(runCreativePlan({ ...options, inputs: { brief: { ...input, kind: 'report' } } })).rejects.toMatchObject({ code: 'invalid-input' });
    const lying = { ...store, read: async () => new TextEncoder().encode('other') };
    await expect(runCreativePlan({ ...options, store: lying })).rejects.toMatchObject({ code: 'invalid-input' });
    await expect(runCreativePlan({ ...options, inputs: {} })).rejects.toMatchObject({ code: 'invalid-input' });
    await expect(runCreativePlan({ ...options, limits: { maxInputBytes: 8 } })).rejects.toMatchObject({ code: 'limit-exceeded' });
    await expect(runCreativePlan({ ...options, limits: { maxOutputBytes: 8 } })).rejects.toMatchObject({ code: 'limit-exceeded' });
  });

  it('cancels, times out and reports failures', async () => {
    const { options } = await printSetup();
    const replace = (run: CreativeLibraryFunction['run']) =>
      createCreativeLibrary(functions.map((entry) => entry.capability === 'print.render' ? { ...entry, run } : entry));
    const hang: CreativeLibraryFunction['run'] = () => new Promise(() => {});
    await expect(runCreativePlan({ ...options, library: replace(hang), limits: { timeoutMs: 20 } })).rejects.toMatchObject({ code: 'timeout' });
    const controller = new AbortController();
    const pending = runCreativePlan({ ...options, library: replace(hang), signal: controller.signal });
    setTimeout(() => controller.abort(), 10);
    await expect(pending).rejects.toMatchObject({ name: 'WorkflowCancelledError' });
    await expect(runCreativePlan({ ...options, signal: controller.signal })).rejects.toMatchObject({ name: 'WorkflowCancelledError' });
    await expect(runCreativePlan({ ...options, library: replace(() => { throw new Error('boom'); }) }))
      .rejects.toMatchObject({ code: 'step-failed', stepId: 'render' });
    await expect(runCreativePlan({ ...options, library: replace(() => ({ bytes: 'x' as never, mimeType: 'text/plain' })) }))
      .rejects.toMatchObject({ code: 'contract-mismatch' });
  });

  it('validates briefs and keeps the shipped executable recipes in step with docs', () => {
    expect(() => parseCreativeBrief({ ...brief, secret: 1 })).toThrow();
    const lines = readFileSync(new URL('../../../../docs/creative/recipes.executable.jsonl', import.meta.url), 'utf8').trim().split('\n');
    expect(lines.map((line) => JSON.parse(line))).toEqual(loadCreativeRecipes().filter((recipe) => recipe.schemaVersion === 2));
  });
});
