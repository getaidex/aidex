import type { CatalogEvidence, CatalogResource, ResourceCatalog, ResourceStack } from '@aidex/catalog';
import { creativeCheck, parseCreativeRecipe, validateCreativeStack, type CreativeRecipe } from './CreativeRecipe.js';

export type CreativeBlocker =
  | 'manual-review' | 'no-candidate' | 'compatibility-unresolved' | 'incompatible'
  | 'recipe-evidence-unverified' | 'source-evidence-unverified' | 'runtime-evidence-unverified' | 'artifact-identity-unpinned';

export interface CreativePlanStep {
  readonly id: string;
  readonly resource?: CatalogResource;
  readonly blockers: readonly CreativeBlocker[];
}

export interface CreativePlan {
  readonly recipe: CreativeRecipe;
  readonly catalog: { readonly version: string; readonly sha256: string };
  readonly assessedAt: string;
  /**
   * `host-preflight-required`: eligible only for host authorization and preflight, never a runtime acceptance claim.
   * `library-ready`: only `library` and `review` steps and nothing unresolved; `runCreativePlan` still requires
   * every function to be registered and every review to be approved.
   */
  readonly mode: 'advisory' | 'host-preflight-required' | 'library-ready';
  readonly steps: readonly CreativePlanStep[];
}

const stackKeys = ['frameworks', 'languages', 'platforms', 'runtimes'] as const;

function compatibility(required: ResourceStack, actual: ResourceStack): CreativeBlocker[] {
  const blockers = new Set<CreativeBlocker>();
  for (const dimension of stackKeys) {
    const values = required[dimension];
    if (!values?.length) continue;
    const available = actual[dimension];
    if (!available?.length) blockers.add('compatibility-unresolved');
    else if (!values.some((value) => available.includes(value))) blockers.add('incompatible');
  }
  return [...blockers];
}

function current(evidence: CatalogEvidence, assessedAt: string): boolean {
  return evidence.status === 'verified' && !!evidence.assessedAt && evidence.assessedAt <= assessedAt
    && (!evidence.reassessAt || evidence.reassessAt > assessedAt);
}

/** Recipe lookup over existing catalog resources. No runtime or approval store. */
export class SharedContentStudio {
  constructor(private readonly catalog: ResourceCatalog) {}

  plan(input: unknown, stack: ResourceStack, assessedAt: string): CreativePlan {
    const recipe = parseCreativeRecipe(input);
    validateCreativeStack(stack);
    creativeCheck(typeof assessedAt === 'string' && Number.isFinite(Date.parse(assessedAt))
      && new Date(assessedAt).toISOString() === assessedAt, 'Invalid creative assessment timestamp');
    const steps = recipe.steps.map((step): CreativePlanStep => {
      const candidates = step.resources.map((id) => {
        const resource = this.catalog.find(id);
        creativeCheck(resource && resource.capabilities.includes(step.capability), 'Invalid recipe resource or capability reference');
        return resource;
      }).filter((item) => item.disposition === 'candidate' && item.cost === 'zero-fee' && item.commercialUse === 'allowed');
      const options = candidates.map((resource) => {
        const blockers = new Set(compatibility(recipe.compatibility, stack));
        compatibility(resource.compatibility, stack).forEach((blocker) => blockers.add(blocker));
        if (!current(resource.sourceEvidence, assessedAt)) blockers.add('source-evidence-unverified');
        if (!current(resource.runtimeEvidence, assessedAt)) blockers.add('runtime-evidence-unverified');
        if (!resource.source || !resource.revision || !resource.artifactSha256) blockers.add('artifact-identity-unpinned');
        return { resource, blockers: [...blockers] };
      });
      const selected = options.find((item) => !item.blockers.length)
        ?? options.find((item) => !item.blockers.includes('incompatible')) ?? options[0];
      const blockers: CreativeBlocker[] = [...(selected?.blockers ?? compatibility(recipe.compatibility, stack))];
      // A review stage may use references or a human on existing tooling.
      if (!selected && step.action === 'protected') blockers.push('no-candidate');
      if (step.action === 'review') blockers.push('manual-review');
      if (recipe.evidence !== 'validated') blockers.push('recipe-evidence-unverified');
      return { id: step.id, resource: selected?.resource, blockers };
    });
    const actions = new Set(recipe.steps.map((step) => step.action));
    const clear = steps.every((step, index) => step.blockers.every((blocker) =>
      actions.has('library') && recipe.steps[index].action === 'review' && blocker === 'manual-review'));
    const mode = !clear ? 'advisory' : !actions.has('library') ? 'host-preflight-required'
      : actions.has('protected') ? 'advisory' : 'library-ready';
    return { recipe, assessedAt, catalog: { version: this.catalog.version, sha256: this.catalog.sha256 }, mode, steps };
  }
}
