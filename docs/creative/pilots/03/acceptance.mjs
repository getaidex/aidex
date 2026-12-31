// Four Creative Studio acceptance examples using only what runs today.
// No provider, network or external tool. From the repository root:
//   pnpm run build
//   node scripts/creative-catalog-snapshot.mjs > /tmp/catalog.json
//   node docs/creative/pilots/03/acceptance.mjs /tmp/catalog.json
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const load = (path) => import(new URL(`../../../../packages/${path}`, import.meta.url));
const { ResourceCatalog, catalogDigest } = await load('catalog/dist/index.js');
const { SharedContentStudio } = await load('media/dist/index.js');
const { inspectGltf, checkGltfBudget, preflightPrint } = await load('media/dist/inspect/index.js');
const { businessCardLayout, renderLayoutSvg, toPrintPreflight } = await load('design/dist/layout/index.js');
const { contrastRatio } = await load('design/dist/checks/index.js');
const { assessDocumentQuality, traceFields } = await load('document/dist/inspect/index.js');

const snapshot = readFileSync(process.argv[2], 'utf8');
const studio = new SharedContentStudio(await ResourceCatalog.open(snapshot, await catalogDigest(snapshot)));
const recipes = readFileSync(new URL('../../recipes.jsonl', import.meta.url), 'utf8').trim().split('\n').map(JSON.parse);
const plan = (id) => studio.plan(recipes.find((recipe) => recipe.id === id),
  { frameworks: ['React', 'Three.js'], languages: ['JavaScript'], platforms: ['browser'] }, '2026-12-31T00:00:00.000Z');
const show = (title, done, external) => console.log(`\n## ${title}\nran: ${done}\nexternal or missing: ${external}`);

// 1. Character and cinematic story: plan the recipes, budget-check an exported asset.
const rig = plan('developer-character-rig');
const story = plan('scroll-sequenced-story');
assert.equal(rig.mode, 'advisory');
assert.equal(story.mode, 'advisory');
const gltf = new TextEncoder().encode(JSON.stringify({
  asset: { version: '2.0' }, nodes: [{ name: 'hips' }], skins: [{ joints: [0] }],
}));
const character = inspectGltf(gltf);
assert.equal(checkGltfBudget(character, { joints: 0 }).length, 1);
show('Character and cinematic story', `2 advisory plans; glTF joints=${character.metrics.joints}, budget violation reported (synthetic asset)`,
  'modelling, rigging, animation and camera work in Blender or Three.js; Khronos validation; visual review');

// 2. Personalised print with coordinated pieces: one palette and data, two sizes.
const content = { name: 'Asha Rao', role: 'Print Designer', contact: ['asha@example.com'] };
const style = { accent: '#1d4ed8', ink: '#111827', paper: '#ffffff' };
const pieces = [
  businessCardLayout(content, style),
  businessCardLayout(content, { ...style, size: { unit: 'mm', width: 100, height: 60, bleed: 3, safeMargin: 4 } }),
];
for (const piece of pieces) {
  const { spec, layout } = toPrintPreflight(piece);
  assert.deepEqual(preflightPrint(spec, layout).findings, []);
  assert.equal(renderLayoutSvg(piece).mimeType, 'image/svg+xml');
}
assert.ok(contrastRatio(style.ink, style.paper) >= 4.5);
show('Personalised print', 'two coordinated card SVGs, preflight clean, ink contrast at least 4.5',
  'other product templates, text wrapping, font embedding, PDF, CMYK, proofing');

// 3. Procedural event scene: planning only. There is no scene composer.
const scene = plan('scene-camera-and-light');
assert.equal(scene.mode, 'advisory');
show('Procedural event scene', `advisory plan with ${scene.steps.length} steps and its blockers`,
  'all scene building (Three.js or Blender), asset licensing, visual and device review');

// 4. Document to print: pages and fields are supplied, as an OCR provider would return them.
const pages = [{ pageNumber: 1, text: 'Name: Asha Rao\nRole: Print Designer\nasha@example.com' }];
assert.deepEqual(assessDocumentQuality(pages, { expectedPageCount: 1 }).findings, []);
const fields = { name: 'Asha Rao', role: 'Print Designer' };
const traces = traceFields(fields, pages);
assert.ok(Object.values(traces).every((trace) => trace.status === 'found'));
const printed = renderLayoutSvg(businessCardLayout(fields));
show('Document to print', `quality check, fields traced to page 1, ${printed.content.length}-character SVG`,
  'OCR or extraction provider, human review of fields, PDF input and output');
