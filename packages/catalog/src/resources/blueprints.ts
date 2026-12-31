import type { CatalogEvidence, IntegrationLevel, ProjectBlueprint, ProjectRequirements, ResourceStack } from './contracts.js';
import type { ResourceCatalog } from './ResourceCatalog.js';
import { validateCandidateSubmission, type CandidateSubmission } from './discovery.js';
import { arrayOf, fields, portableReference, requireCondition, timestamp, validId, validText, validateStack } from './validation.js';

const stackAxes = ['frameworks', 'languages', 'platforms', 'runtimes'] as const;
const integrationLevels: readonly IntegrationLevel[] = ['native', 'protocol', 'blueprint-only'];

function current(evidence: CatalogEvidence, asOf: string): boolean {
  return evidence.status === 'verified' && !!evidence.assessedAt && evidence.assessedAt <= asOf
    && (!evidence.reassessAt || evidence.reassessAt > asOf);
}

export function planProject(catalog: ResourceCatalog, version: string, project: ProjectRequirements, asOf: string): ProjectBlueprint {
  requireCondition(validId(version) && timestamp(asOf), 'Invalid blueprint version or assessment time');
  fields(project, ['description', 'stack', 'detected', 'capabilities']);
  requireCondition(typeof project.description === 'string' && project.description.trim() && project.description.length <= 16000
    && !project.description.includes('\0'), 'Invalid project description');
  validateStack(project.stack);
  if (project.detected !== undefined) {
    fields(project.detected, ['stack', 'evidence']);
    validateStack(project.detected.stack);
    requireCondition(arrayOf(project.detected.evidence, portableReference), 'Invalid codebase detection evidence');
  }
  requireCondition(arrayOf(project.capabilities, (entry) => {
    const requirement = fields(entry, ['id', 'integration']);
    return validId(requirement.id) && integrationLevels.some((level) => level === requirement.integration);
  }), 'Invalid capability requirements');

  const stack: ResourceStack = { ...project.detected?.stack, ...project.stack };
  const recommendations: ProjectBlueprint['recommendations'][number][] = [];
  const unresolved = new Set<string>();
  const dependencies = new Set<string>();
  const recipes = new Set<string>();
  for (const requirement of [...project.capabilities].sort((a, b) => a.id < b.id ? -1 : Number(a.id > b.id))) {
    const candidate = catalog.findByCapability(requirement.id).find((item) =>
      item.disposition === 'candidate' && item.cost === 'zero-fee' && item.commercialUse === 'allowed'
      && current(item.sourceEvidence, asOf) && item.runtimeEvidence.status !== 'failed'
      && stackAxes.every((axis) => !item.compatibility[axis]?.length || !!stack[axis]?.some((entry) =>
        item.compatibility[axis]?.includes(entry))));
    if (!candidate || requirement.integration !== 'blueprint-only') unresolved.add(requirement.id);
    if (!candidate || recommendations.some((entry) => entry.capability === requirement.id)) continue;
    recommendations.push({ capability: requirement.id, resourceId: candidate.id, integration: 'blueprint-only' });
    candidate.dependencies.forEach((dependency) => dependencies.add(dependency));
    candidate.recipes.forEach((recipe) => recipes.add(recipe));
  }
  return {
    version,
    assessedAt: asOf,
    catalog: { version: catalog.version, sha256: catalog.sha256 },
    project: structuredClone(project),
    recommendations,
    unresolved: [...unresolved],
    architecture: ['Use existing stack and capability boundaries; validate protocol and native adapters separately.'],
    dependencies: [...dependencies].sort(),
    security: ['Resolve Shield trust, permissions and execution approval independently of this blueprint.'],
    implementation: ['Validate each recommendation with an authorized fixture before designing an integration.'],
    recipes: [...recipes].sort(),
  };
}

type ProposalChange =
  | { readonly kind: 'resource-candidate'; readonly candidate: CandidateSubmission }
  | { readonly kind: 'alternative-dependency'; readonly replaces: string; readonly resourceId: string }
  | { readonly kind: 'compatibility-correction'; readonly resourceId: string; readonly compatibility: ResourceStack }
  | { readonly kind: 'architecture-change'; readonly description: string }
  | { readonly kind: 'dependency-change'; readonly description: string }
  | { readonly kind: 'security-requirement'; readonly description: string }
  | { readonly kind: 'capability-requirement'; readonly capability: string; readonly integration: IntegrationLevel }
  | { readonly kind: 'recipe-improvement'; readonly recipe: string; readonly description: string };

export interface BlueprintProposal {
  readonly schemaVersion: 1;
  readonly blueprintVersion: string;
  readonly catalogSha256: string;
  /** Reported identity is untrusted; the host authenticates an accepting developer separately. */
  readonly provenance: { readonly agent: string; readonly submittedAt: string };
  readonly changes: readonly ProposalChange[];
}

function parseChange(value: unknown, blueprint: ProjectBlueprint, catalog: ResourceCatalog): ProposalChange {
  const kind = value && typeof value === 'object' && 'kind' in value ? value.kind : undefined;
  const knownResource = (id: unknown) => validId(id) && catalog.find(id) !== undefined;
  switch (kind) {
    case 'resource-candidate': {
      const entry = fields(value, ['kind', 'candidate']);
      const candidate = validateCandidateSubmission(entry.candidate);
      requireCondition(candidate.provenance.channel === 'agent-proposal', 'Expected agent proposal provenance');
      return { kind, candidate };
    }
    case 'alternative-dependency': {
      const entry = fields(value, ['kind', 'replaces', 'resourceId']);
      requireCondition(knownResource(entry.replaces) && knownResource(entry.resourceId) && entry.replaces !== entry.resourceId, 'Unknown or identical resource reference');
      return { kind, replaces: entry.replaces as string, resourceId: entry.resourceId as string };
    }
    case 'compatibility-correction': {
      const entry = fields(value, ['kind', 'resourceId', 'compatibility']);
      requireCondition(knownResource(entry.resourceId), 'Unknown resource reference');
      validateStack(entry.compatibility);
      return { kind, resourceId: entry.resourceId as string, compatibility: structuredClone(entry.compatibility) };
    }
    case 'architecture-change':
    case 'dependency-change':
    case 'security-requirement': {
      const entry = fields(value, ['kind', 'description']);
      requireCondition(validText(entry.description), 'Invalid descriptive proposal change');
      return { kind, description: entry.description };
    }
    case 'capability-requirement': {
      const entry = fields(value, ['kind', 'capability', 'integration']);
      requireCondition(validId(entry.capability) && integrationLevels.some((level) => entry.integration === level), 'Invalid proposed capability');
      return { kind, capability: entry.capability, integration: entry.integration as IntegrationLevel };
    }
    case 'recipe-improvement': {
      const entry = fields(value, ['kind', 'recipe', 'description']);
      requireCondition(portableReference(entry.recipe) && blueprint.recipes.includes(entry.recipe)
        && validText(entry.description), 'Unknown recipe or invalid proposal');
      return { kind, recipe: entry.recipe, description: entry.description };
    }
    default: throw new Error('Unsupported proposal change');
  }
}

export function validateBlueprintProposal(input: unknown, blueprint: ProjectBlueprint, catalog: ResourceCatalog): BlueprintProposal {
  const data = fields(input, ['schemaVersion', 'blueprintVersion', 'catalogSha256', 'provenance', 'changes']);
  requireCondition(data.schemaVersion === 1 && data.blueprintVersion === blueprint.version
    && data.catalogSha256 === blueprint.catalog.sha256 && catalog.sha256 === blueprint.catalog.sha256
    && Array.isArray(data.changes) && data.changes.length > 0 && data.changes.length <= 64, 'Invalid proposal or stale blueprint');
  const { agent, submittedAt } = fields(data.provenance, ['agent', 'submittedAt']);
  requireCondition(validId(agent) && typeof submittedAt === 'string' && timestamp(submittedAt), 'Invalid proposal provenance');
  return { schemaVersion: 1, blueprintVersion: blueprint.version, catalogSha256: catalog.sha256,
    provenance: { agent, submittedAt }, changes: Array.from(data.changes, (change) => parseChange(change, blueprint, catalog)) };
}

/** Returns an authorized local review record. Does not apply or execute proposals. */
export function acceptBlueprintProposal(
  input: unknown, blueprint: ProjectBlueprint, catalog: ResourceCatalog,
  authorize: (proposal: BlueprintProposal) => string | undefined
) {
  const proposal = validateBlueprintProposal(input, blueprint, catalog);
  const developer = authorize(structuredClone(proposal));
  requireCondition(validId(developer), 'Developer authorization required');
  return { proposal, developer, scope: 'local-project' as const };
}
