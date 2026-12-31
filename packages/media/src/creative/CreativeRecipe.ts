import type { ResourceStack } from '@aidex/catalog';

export const CREATIVE_ARTIFACT_KINDS = [
  'brief', 'reference', 'scene', 'rig', 'motion', 'glb', 'prototype', 'component',
  'image', 'video', 'audio', 'print', 'solid', 'report',
] as const;

export type CreativeArtifactKind = typeof CREATIVE_ARTIFACT_KINDS[number];
export type CreativeRecipeEvidence = 'validated' | 'historical' | 'advisory' | 'experimental';

export interface CreativeArtifact {
  /** Opaque host-issued asset ID. Never a path or arbitrary URL. */
  readonly assetId: string;
  readonly kind: CreativeArtifactKind;
  readonly sha256: string;
}

export interface CreativeStep {
  readonly id: string;
  readonly capability: string;
  /** `library` (schema 2) runs a function the host registered; see `@aidex/media/studio`. */
  readonly action: 'review' | 'protected' | 'library';
  readonly input: string;
  /** Schema 2 only: further artifact slots the step reads, after `input`. */
  readonly with?: readonly string[];
  readonly output: string;
  readonly resources: readonly string[];
  readonly permissions: readonly string[];
  readonly instruction: string;
}

export interface CreativeRecipe {
  readonly schemaVersion: 1 | 2;
  readonly id: string;
  readonly version: string;
  readonly purpose: string;
  readonly evidence: CreativeRecipeEvidence;
  readonly evidenceRefs: readonly string[];
  readonly compatibility: ResourceStack;
  readonly inputs: Readonly<Record<string, CreativeArtifactKind>>;
  readonly outputs: Readonly<Record<string, CreativeArtifactKind>>;
  readonly steps: readonly CreativeStep[];
  readonly requirements: readonly string[];
  readonly gates: { readonly structural: readonly string[]; readonly visual: readonly string[] };
  readonly performance: readonly string[];
  readonly limitations: readonly string[];
}

export function creativeCheck(value: unknown, message: string): asserts value {
  if (!value) throw new Error(message);
}

export function creativeFields(value: unknown, allowed?: readonly string[]): Record<string, unknown> {
  creativeCheck(value && typeof value === 'object' && !Array.isArray(value)
    && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)
    && (!allowed || Reflect.ownKeys(value).every((key) => typeof key === 'string' && allowed.includes(key))), 'Invalid creative object');
  return value as Record<string, unknown>;
}

const id = (value: unknown): value is string => typeof value === 'string' && /^[a-z0-9][a-z0-9._:-]{0,95}$/.test(value);
const text = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0
  && value.length <= 600 && !/[\x00-\x1f\x7f]/.test(value);
const ref = (value: unknown) => text(value) && /^[a-zA-Z0-9][a-zA-Z0-9_./#:-]*$/.test(value) && !value.includes('..');
const kind = (value: unknown): value is CreativeArtifactKind => CREATIVE_ARTIFACT_KINDS.some((entry) => entry === value);
const list = (value: unknown, check: (item: unknown) => boolean): boolean => Array.isArray(value) && value.length <= 32 && Array.from(value).every(check);
const stackKeys = ['frameworks', 'languages', 'platforms', 'runtimes'] as const;

export function validateCreativeStack(value: unknown): asserts value is ResourceStack {
  const stack = creativeFields(value, stackKeys);
  creativeCheck(Object.values(stack).every((value) => list(value, text)), 'Invalid creative compatibility');
}

export function parseCreativeRecipe(value: unknown): CreativeRecipe {
  const recipe = creativeFields(value, ['schemaVersion', 'id', 'version', 'purpose', 'evidence', 'evidenceRefs', 'compatibility',
    'inputs', 'outputs', 'steps', 'requirements', 'gates', 'performance', 'limitations']);
  creativeCheck((recipe.schemaVersion === 1 || recipe.schemaVersion === 2) && id(recipe.id) && id(recipe.version) && text(recipe.purpose), 'Invalid creative recipe identity');
  creativeCheck(['validated', 'historical', 'advisory', 'experimental'].some((state) => state === recipe.evidence)
    && list(recipe.evidenceRefs, ref), 'Invalid creative recipe evidence');
  if (recipe.evidence === 'validated' || recipe.evidence === 'historical') {
    creativeCheck((recipe.evidenceRefs as unknown[]).length, 'Recipe evidence reference required');
  }
  validateCreativeStack(recipe.compatibility);
  for (const key of ['requirements', 'performance', 'limitations']) {
    creativeCheck(list(recipe[key], text), 'Invalid creative recipe requirements');
  }
  const gates = creativeFields(recipe.gates, ['structural', 'visual']);
  creativeCheck(list(gates.structural, text) && (gates.structural as unknown[]).length > 0
    && list(gates.visual, text), 'Invalid creative quality gates');
  const inputs = creativeFields(recipe.inputs);
  const outputs = creativeFields(recipe.outputs);
  for (const slots of [inputs, outputs]) {
    creativeCheck(Object.keys(slots).length > 0 && Object.keys(slots).length <= 32
      && Object.entries(slots).every(([key, value]) => id(key) && kind(value)), 'Invalid artifact slot');
  }

  creativeCheck(Array.isArray(recipe.steps) && recipe.steps.length > 0 && recipe.steps.length <= 32, 'Invalid creative steps');
  const available = new Set(Object.keys(inputs));
  const steps = new Set<string>();
  for (const value of recipe.steps) {
    const version2 = recipe.schemaVersion === 2;
    const step = creativeFields(value, ['id', 'capability', 'action', 'input', 'output', 'resources', 'permissions', 'instruction',
      ...(version2 ? ['with'] : [])]);
    const extra = step.with ?? [];
    creativeCheck(list(extra, id) && (extra as string[]).every((slot) => available.has(slot) && slot !== step.input)
      && new Set(extra as string[]).size === (extra as string[]).length, 'Invalid additional step inputs');
    creativeCheck(id(step.id) && !steps.has(step.id) && id(step.capability) && text(step.instruction)
      && id(step.input) && available.has(step.input) && id(step.output)
      && Object.hasOwn(outputs, step.output) && !available.has(step.output), 'Invalid creative step or artifact order');
    creativeCheck((step.action === 'review' || step.action === 'protected' || (version2 && step.action === 'library'))
      && list(step.resources, id) && list(step.permissions, id), 'Invalid creative step policy');
    const permissions = step.permissions as string[];
    creativeCheck(new Set(permissions).size === permissions.length
      && (step.action !== 'protected' || (permissions.includes('filesystem:read') && (step.resources as unknown[]).length > 0)),
    'Protected step requires resources and read permission');
    creativeCheck(step.action !== 'library' || (!(step.resources as unknown[]).length && !permissions.length),
      'Library steps take no resources or permissions');
    steps.add(step.id);
    available.add(step.output);
  }
  creativeCheck(Object.keys(outputs).every((output) => available.has(output) && !Object.hasOwn(inputs, output)), 'Unproduced creative artifact');
  return structuredClone(recipe) as unknown as CreativeRecipe;
}

export function parseCreativeArtifact(value: unknown, expectedKind: CreativeArtifactKind): CreativeArtifact {
  const artifact = creativeFields(value, ['assetId', 'kind', 'sha256']);
  creativeCheck(typeof artifact.assetId === 'string' && /^[\w-]{1,128}$/.test(artifact.assetId)
    && artifact.kind === expectedKind && typeof artifact.sha256 === 'string' && /^[a-f0-9]{64}$/.test(artifact.sha256),
  'Invalid creative artifact');
  return { assetId: artifact.assetId, kind: expectedKind, sha256: artifact.sha256 };
}
