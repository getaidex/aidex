import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const read = (name) => readFileSync(new URL(`../docs/creative/${name}`, import.meta.url), 'utf8');
const rows = (name) => read(name).trimEnd().split('\n').map((line) => JSON.parse(line));
const recipeIndex = 'docs/creative/recipes.jsonl';

export function creativeContext(level, id, resourceId) {
  switch (level) {
    case 'L0':
      return { index: 'docs/creative/README.md',
        context: ['L1 capability ID', 'L2 recipe ID', 'L3 recipe ID and resource ID'] };
    case 'L1': {
      const matching = rows('recipes.jsonl').filter((recipe) => recipe.steps.some((step) => step.capability === id))
        .map(({ id, purpose, evidence }) => ({ id, purpose, evidence }));
      if (!matching.length) throw new Error('Unknown creative capability');
      return { capability: id, recipes: matching, recipeIndex };
    }
    case 'L2':
    case 'L3': {
      const recipe = rows('recipes.jsonl').find((recipe) => recipe.id === id);
      if (!recipe) throw new Error('Unknown creative recipe');
      if (level === 'L2') return recipe;
      if (!recipe.steps.some((step) => step.resources.includes(resourceId))) throw new Error('Resource does not belong to the recipe');
      const record = rows('resources.jsonl').find((entry) => entry.id === resourceId);
      if (!record) throw new Error('Unknown creative resource');
      return { recipe: recipe.id, evidenceRefs: recipe.evidenceRefs, resource: record };
    }
    default:
      throw new Error('Use L0 | L1 CAPABILITY | L2 RECIPE | L3 RECIPE RESOURCE');
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const payload = JSON.stringify(creativeContext(...process.argv.slice(2)), null, 2) + '\n';
    process.stdout.write(payload);
    process.stderr.write(`context bytes: ${Buffer.byteLength(payload)}\n`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
