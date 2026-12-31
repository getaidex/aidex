import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { ResourceCatalog } from '../packages/catalog/dist/index.js';
import { SharedContentStudio } from '../packages/media/dist/index.js';
import { creativeContext } from './creative-context.mjs';

test('progressive context returns only the requested capability, recipe and relevant resource', () => {
  assert.equal(creativeContext('L0').index, 'docs/creative/README.md');
  assert.ok(creativeContext('L1', 'asset-certification').recipes.some((recipe) => recipe.id === 'character-glb-certification'));
  assert.equal(creativeContext('L2', 'character-glb-certification').id, 'character-glb-certification');
  assert.equal(creativeContext('L3', 'character-glb-certification', 'khronos-gltf-validator').resource.id, 'khronos-gltf-validator');
  assert.throws(() => creativeContext('L3', 'character-glb-certification', 'vbase-living-page-kit'), /does not belong/);
});

test('every studio recipe resolves against the portable creative catalog and remains advisory', async () => {
  const out = execFileSync(process.execPath, ['scripts/creative-catalog-snapshot.mjs'], { stdio: ['ignore', 'pipe', 'pipe'] }).toString();
  const digest = await import('../packages/catalog/dist/index.js').then((module) => module.catalogDigest(out));
  const studio = new SharedContentStudio(await ResourceCatalog.open(out, digest));
  const recipes = readFileSync('docs/creative/recipes.jsonl', 'utf8').trimEnd().split('\n').map((line) => JSON.parse(line));
  assert.equal(new Set(recipes.map((recipe) => recipe.id)).size, recipes.length);
  for (const recipe of recipes) assert.equal(studio.plan(recipe, {}, '2026-12-30T23:00:00.000Z').mode, 'advisory', recipe.id);
});
