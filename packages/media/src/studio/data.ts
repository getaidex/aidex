/**
 * `@aidex/media/creative-data`: the recipe cards and public resource catalog,
 * so applications do not need the Aidex repository. The catalog is reference
 * data, not an approval to run anything.
 */
import { ResourceCatalog } from '@aidex/catalog';
import { parseCreativeRecipe, type CreativeRecipe } from '../creative/CreativeRecipe.js';
import { CATALOG_SHA256, CATALOG_SNAPSHOT, RECIPE_LINES } from './data.generated.js';

export { CATALOG_SHA256, CATALOG_SNAPSHOT };
export const CREATIVE_DATA_SCHEMA = 1;

export function loadCreativeRecipes(): CreativeRecipe[] {
  return RECIPE_LINES.map((line) => parseCreativeRecipe(JSON.parse(line)));
}

export function getCreativeRecipe(id: string): CreativeRecipe | undefined {
  return loadCreativeRecipes().find((recipe) => recipe.id === id);
}

export interface CreativeRecipeSummary {
  readonly id: string;
  readonly purpose: string;
  /** `library`: runs with registered functions. `advisory`: a guide for people, agents and external tools. */
  readonly execution: 'library' | 'advisory';
  readonly evidence: CreativeRecipe['evidence'];
  readonly inputs: CreativeRecipe['inputs'];
  readonly capabilities: readonly string[];
}

export function listCreativeRecipes(): CreativeRecipeSummary[] {
  return loadCreativeRecipes().map(({ id, purpose, evidence, inputs, steps }) => ({
    id, purpose, evidence, inputs,
    execution: evidence === 'validated' && steps.some((step) => step.action === 'library')
      && steps.every((step) => step.action !== 'protected') ? 'library' : 'advisory',
    capabilities: [...new Set(steps.map((step) => step.capability))],
  }));
}

export function loadCreativeCatalog(): Promise<ResourceCatalog> {
  return ResourceCatalog.open(CATALOG_SNAPSHOT, CATALOG_SHA256);
}
