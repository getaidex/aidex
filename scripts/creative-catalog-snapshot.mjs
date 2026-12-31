import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { catalogDigest, canonicalResourceSource, serializeCatalogSnapshot } from '../packages/catalog/dist/index.js';

const read = (path) => readFileSync(new URL(`../docs/creative/${path}`, import.meta.url), 'utf8');
const index = JSON.parse(read('resource-index.json'));
const coverage = JSON.parse(read('capabilities.json')).capabilityMap;
// Rows marked private describe the owner's own projects and never enter the public catalog.
const rows = read('resources.jsonl').trimEnd().split('\n').map((line) => JSON.parse(line))
  .filter((row) => row.visibility !== 'private');
const recipes = read('recipes.jsonl').trimEnd().split('\n').map((line) => JSON.parse(line));
const day = index.assessedAt;
const candidates = new Set(['primary', 'complementary', 'experimental', 'deferred']);
const compatibility = {
  'three-js': { languages: ['JavaScript'], platforms: ['browser'] },
  'react-three-fiber': { frameworks: ['React'], platforms: ['browser'] },
  'camera-controls': { frameworks: ['Three.js'], platforms: ['browser'] },
  'ez-tree': { frameworks: ['Three.js'], platforms: ['browser'] },
  'vite-plugin-singlefile': { frameworks: ['Vite'] },
};

const resources = rows.map((row) => {
  const link = `docs/creative/resources.jsonl#${row.id}`;
  const identityChecked = ['official-terms', 'official-identity'].includes(row.phaseReview);
  const official = identityChecked && row.source?.startsWith('https://') ? canonicalResourceSource(row.source) : undefined;
  // Keep historical URL keys on blocked rows without upgrading their evidence.
  const historicalBlock = ['rejected', 'quarantined'].includes(row.selection) && row.historicalSource?.startsWith('https://')
    ? canonicalResourceSource(row.historicalSource) : undefined;
  const capabilities = Object.entries(coverage).filter(([, map]) => map.resources.includes(row.id)
    || map.alternatives?.includes(row.id));
  const assessedAt = row.assessedAt ? `${row.assessedAt}T00:00:00.000Z` : undefined;
  return {
    id: row.id,
    name: row.name ?? row.lead,
    source: official ?? historicalBlock,
    type: row.category,
    capabilities: [...new Set([
      ...capabilities.map(([id]) => id),
      ...recipes.flatMap((recipe) => recipe.steps.filter((step) => step.resources.includes(row.id)).map((step) => step.capability)),
    ])].sort(),
    revision: row.revision ?? undefined,
    compatibility: compatibility[row.id] ?? {},
    dependencies: [],
    requirements: row.scopeAndRequirements ? [row.scopeAndRequirements] : [],
    license: row.licenseAssessment ?? row.historicalEvidence?.licence,
    commercialUse: row.zeroFeeCommercial === 'eligible-local-workflow' && identityChecked ? 'allowed' : 'unknown',
    cost: row.zeroFeeCommercial === 'eligible-local-workflow' && identityChecked ? 'zero-fee' : 'unknown',
    sourceEvidence: { status: official ? 'verified' : 'unknown', assessedAt, references: official ? [link, official] : [link] },
    runtimeEvidence: { status: 'not-assessed', references: [link] },
    securityFindings: [],
    disposition: row.selection === 'rejected' || row.selection === 'quarantined' ? row.selection
      : candidates.has(row.selection) && official ? 'candidate' : 'reference',
    alternatives: [...new Set(capabilities.flatMap(([, map]) => map.alternatives ?? []).filter((id) => id !== row.id))].sort(),
    overlaps: row.aliasOf ? [row.aliasOf] : [],
    recipes: [...new Set(capabilities.map(([, map]) => map.recipe))].sort().map((name) => `toolkit:recipes/${name}`),
  };
});

export const snapshot = serializeCatalogSnapshot({ schemaVersion: 1, version: `creative-${day}-04`, resources });
export const snapshotSha256 = await catalogDigest(snapshot);

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.stderr.write(`sha256 ${snapshotSha256}\n`);
  process.stdout.write(snapshot);
}
