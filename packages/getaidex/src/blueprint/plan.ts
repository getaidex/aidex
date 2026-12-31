import { createHash } from 'node:crypto';
import { planProject } from '../../../catalog/src/resources/blueprints.js';
import type { ProjectRequirements, ResourceStack } from '../../../catalog/src/resources/contracts.js';
import type { ResourceCatalog } from '../../../catalog/src/resources/ResourceCatalog.js';
import { fields, requireCondition, validId, validText } from '../../../catalog/src/resources/validation.js';
import { detectFrameworkFromManifest } from '../detect/detectFramework.js';
import { loadPackageManifest, mergeDependencies } from '../detect/package-json.js';
import { STUDIO_RECIPES } from './studioRecipes.generated.js';

const dimensions = ['users', 'objectives', 'frontend', 'backend', 'languages', 'databases', 'storage', 'platforms',
  'runtimes', 'deployment', 'resourceConstraints', 'licensingConstraints'] as const;
const integrations = ['native', 'protocol', 'blueprint-only'] as const;
const frameworkNames = new Map([['react', 'React'], ['angular', 'Angular'], ['vue', 'Vue'], ['web-components', 'Web Components']]);
const documentedTechnologies = new Set(['Angular', 'React', 'Vue', 'Web Components', 'Next.js', 'JavaScript',
  'TypeScript', 'Python', 'Node.js', 'browser', 'Linux', 'macOS', 'Windows']);
const conditionalGuidance = new Map([
  ['ai-control', 'Use Aidex AI Control Center only after confirming an applicable SDK or provider integration.'],
  ['observability', 'Bind relevant Aidex workflow or gateway events to the existing observability boundary.'],
  ['shield', 'Use host-owned Shield permissions and independently approved exact artifacts for protected execution.'],
  ['security-center', 'Use the existing headless Security Center for tenant-scoped security evidence, when applicable.'],
]);

type Requirements = Record<typeof dimensions[number], readonly string[]> & {
  readonly name: string;
  readonly description: string;
  readonly capabilities: ProjectRequirements['capabilities'];
};
export type DetectedProject = ReturnType<typeof inspectProject>;
export type BlueprintRecord = ReturnType<typeof createBlueprint>;

export function digestText(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

export function readRequirements(input: unknown): Requirements {
  const data = fields(input, ['name', 'description', 'capabilities', ...dimensions]);
  requireCondition(validText(data.name) && data.name.length <= 160 && typeof data.description === 'string'
    && data.description.trim() && data.description.length <= 16000 && !data.description.includes('\0'),
  'Provide a project name and a non-empty description');
  const options = Object.fromEntries(dimensions.map((key) => {
    const values = data[key] ?? [];
    requireCondition(Array.isArray(values) && values.length <= 32 && values.every((value) => validText(value) && value.length <= 240),
      `Invalid project requirement list: ${key}`);
    return [key, [...new Set<string>(values)]];
  })) as Record<typeof dimensions[number], string[]>;
  const capabilities = data.capabilities ?? [];
  requireCondition(Array.isArray(capabilities) && capabilities.length <= 128, 'Invalid capability list');
  const seen = new Set<string>();
  const parsed = capabilities.map((value) => {
    const entry = fields(typeof value === 'string' ? { id: value } : value, ['id', 'integration']);
    const integration = integrations.find((level) => level === (entry.integration ?? 'blueprint-only'));
    requireCondition(validId(entry.id) && integration && !seen.has(entry.id), 'Invalid or duplicate capability ID or integration');
    seen.add(entry.id);
    return { id: entry.id, integration };
  });
  return { name: data.name, description: data.description, ...options, capabilities: parsed };
}

const dependencySections = ['dependencies', 'devDependencies', 'peerDependencies'] as const;

export function inspectProject(root: string) {
  const result = loadPackageManifest(root, 2 * 1024 * 1024);
  if (result.kind !== 'ok') return { status: result.kind, stack: {}, dependencies: [] };
  const manifest = result.manifest;
  for (const section of dependencySections) {
    const entries = manifest[section];
    requireCondition(entries === undefined || (entries && typeof entries === 'object' && !Array.isArray(entries)
      && Object.values(entries).every((entry) => typeof entry === 'string')), 'Invalid dependency declarations');
  }
  const framework = detectFrameworkFromManifest(manifest);
  const frameworks = framework.kind === 'unknown' ? [] : [frameworkNames.get(framework.kind)!];
  const dependencies = [...mergeDependencies(manifest)].sort(([left], [right]) => left < right ? -1 : Number(left > right))
    .filter(([name]) => /^(?:@[a-z0-9_.-]+\/)?[a-z0-9_.-]+$/i.test(name))
    .slice(0, 256)
    .map(([name, { version, source }]) => ({
      name, source,
      version: /^(?:(?:workspace:)?[~^*0-9.xX<>=| +\-]+)$/.test(version) ? version : 'non-registry or complex declaration (omitted)',
    }));
  const stack: ResourceStack = {
    ...(frameworks.length ? { frameworks } : {}),
    ...(manifest.engines && typeof manifest.engines === 'object' && 'node' in manifest.engines ? { runtimes: ['Node.js'] } : {}),
  };
  return { status: 'package.json', stack, dependencies };
}

export function advisoryRecipes(catalog: ResourceCatalog, capability: string) {
  return catalog.findByCapability(capability)
    .filter((record) => record.disposition === 'candidate' || record.disposition === 'reference')
    .flatMap((record) => record.recipes);
}

/**
 * Creative Studio recipes bundled with this getaidex release that match a capability. They do not come from the
 * reviewed catalog, are not part of the blueprint record, and nothing here runs them.
 */
export function studioRecipes(capabilities: readonly string[]) {
  return STUDIO_RECIPES.filter((recipe) => recipe.capabilities.some((id) => capabilities.includes(id)));
}

export function createBlueprint(catalog: ResourceCatalog, input: unknown, asOf: string, detected?: DetectedProject) {
  const requirements = readRequirements(input);
  const { frontend, backend, languages, platforms, runtimes, capabilities, description } = requirements;
  const frameworks = [...new Set([...frontend, ...backend])];
  const stack: ResourceStack = {
    ...(frameworks.length ? { frameworks } : {}),
    ...(languages.length ? { languages } : {}),
    ...(platforms.length ? { platforms } : {}),
    ...(runtimes.length ? { runtimes } : {}),
  };
  const version = 'project-' + digestText(JSON.stringify([requirements, detected ?? null, asOf, catalog.sha256]));
  const baseline = planProject(catalog, version, {
    description, stack, capabilities,
    ...(detected?.status === 'package.json' ? { detected: { stack: detected.stack, evidence: ['package.json'] } } : {}),
  }, asOf);
  const recommendations = baseline.recommendations.map((entry) => {
    const { id, name, source, compatibility, sourceEvidence, runtimeEvidence, license, commercialUse, cost, dependencies,
      alternatives, requirements, securityFindings, shieldRef, recipes } = catalog.find(entry.resourceId)!;
    return { ...entry, id, name, source, compatibility, sourceEvidence, runtimeEvidence, license: license ?? 'unknown',
      licensingEvidence: 'Independent license verification is not encoded in this snapshot. Confirm current terms.',
      commercialUse, cost, dependencies, alternatives: alternatives.map((alternative) => {
        const item = catalog.find(alternative);
        return { id: alternative, disposition: item?.disposition ?? 'unknown', source: item?.source };
      }), requirements, securityFindings, shieldRef, recipes };
  });
  const resolution = capabilities.map(({ id, integration }) => {
    const recommendation = recommendations.find((entry) => entry.capability === id);
    return { id, requested: integration, integration: recommendation ? 'blueprint-only' : 'unknown',
      ...(integration !== 'blueprint-only' ? { unresolved: `No verified ${integration} integration evidence` }
        : !recommendation ? { unresolved: 'No eligible compatible catalog record at the assessment time' } : {}) };
  });
  const customTechnologies = [...new Set([...frameworks, ...languages, ...platforms, ...runtimes])]
    .filter((value) => !documentedTechnologies.has(value));
  const guidance = capabilities.flatMap(({ id }) => conditionalGuidance.get(id) ?? []);
  const creativeRecipes = [...new Set(capabilities.flatMap(({ id }) => advisoryRecipes(catalog, id)))].sort();
  const decisions = [
    ...resolution.flatMap((entry) => entry.unresolved ? [`${entry.id}: ${entry.unresolved}`] : []),
    ...customTechnologies.map((value) => `${value}: custom technology; compatibility requires developer verification.`),
    ...(detected && detected.status !== 'package.json' ? ['No usable package.json signals. Confirm the existing stack manually.'] : []),
    ...(detected?.stack.frameworks?.length && frameworks.length && !detected.stack.frameworks.some((value) => frameworks.includes(value))
      ? ['Declared frontend/backend choices differ from detected frontend signals. Confirm the boundary before making changes.'] : []),
    'Review ambiguous prose and user constraints manually. Licensing, dependency and deployment constraints are recorded for review.',
  ];
  const architecture = [
    ...Object.entries({ Frontend: frontend, Backend: backend, Data: [...requirements.databases, ...requirements.storage],
      Deployment: requirements.deployment }).flatMap(([layer, choices]) =>
      choices.length ? [`${layer}: retain the declared choices (${choices.join(', ')}).`] : []),
    ...baseline.architecture,
  ];
  const installation = [
    ...(detected?.status === 'package.json' ? ['Keep existing dependency declarations and lockfiles. Review any proposed additions separately.'] : []),
    ...recommendations.map((entry) => `Verify ${entry.name} and its dependency requirements before proposing an installation.`),
    'Preview any package or tool changes and obtain separate developer approval.',
  ];
  const implementation = [
    'Confirm unresolved requirements and the boundaries between declared project components.',
    ...baseline.implementation,
    'Implement in approved increments. Verify compatibility, licensing and security before adopting a resource.',
  ];
  const security = [
    'Verify permissions, data-handling requirements and dependency security for the proposed integration.',
    ...(recommendations.some((entry) => entry.shieldRef) || capabilities.some(({ id }) => id === 'shield') ? baseline.security : []),
  ];
  const blueprint = { ...baseline, architecture, security, implementation };
  return { schemaVersion: 1 as const, requirements, ...(detected ? { detected } : {}), blueprint, resolution,
    recommendations, creativeRecipes, guidance, decisions, installation };
}
