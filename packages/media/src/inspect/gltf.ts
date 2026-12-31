/**
 * Structural inspection of glTF 2.0 / GLB assets: counts, budgets and
 * before/after comparison. Reads the JSON document only; binary buffers are
 * never decoded and nothing is fetched or executed.
 *
 * This is NOT validation. Use the Khronos glTF Validator (see
 * `@aidex/media/server`) to decide whether an asset conforms to the spec.
 */

export class GltfInspectionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GltfInspectionError';
  }
}

export interface GltfInspectionOptions {
  /** Largest accepted file. Default 256 MiB. */
  readonly maxBytes?: number;
  /** Largest accepted JSON document. Default 16 MiB. */
  readonly maxJsonBytes?: number;
}

export interface GltfAnimationSummary {
  readonly name: string;
  readonly channels: number;
  /** Seconds, from sampler input accessor `max`; null when the asset omits it. */
  readonly duration: number | null;
}

export interface GltfMetrics {
  readonly bytes: number;
  readonly nodes: number;
  readonly meshes: number;
  readonly primitives: number;
  /** Triangles in mesh definitions. */
  readonly triangles: number;
  /** Triangles counted once per node that uses a mesh (GPU instancing extensions excluded). */
  readonly instancedTriangles: number;
  readonly vertices: number;
  readonly materials: number;
  readonly textures: number;
  readonly images: number;
  readonly skins: number;
  /** Distinct nodes used as joints. */
  readonly joints: number;
  readonly animations: number;
  readonly morphTargets: number;
  readonly externalUris: number;
}

export interface GltfInspection {
  readonly format: 'glb' | 'gltf';
  readonly metrics: GltfMetrics;
  readonly animations: readonly GltfAnimationSummary[];
  readonly jointNames: readonly string[];
  /** One entry per mesh that has morph targets. */
  readonly morphs: readonly { readonly mesh: string; readonly targets: number; readonly names: readonly string[] }[];
  readonly extensionsUsed: readonly string[];
  readonly extensionsRequired: readonly string[];
  /** Data that could not be counted; non-empty means the metrics are incomplete. */
  readonly problems: readonly string[];
}

export type GltfBudget = Partial<Readonly<Record<keyof GltfMetrics, number>>>;

export interface GltfBudgetViolation {
  readonly metric: keyof GltfMetrics;
  readonly limit: number;
  readonly actual: number;
}

export interface GltfComparison {
  readonly deltas: Readonly<Record<keyof GltfMetrics, number>>;
  readonly removedAnimations: readonly string[];
  readonly removedJoints: readonly string[];
  readonly removedMorphTargets: readonly string[];
  readonly addedExtensions: readonly string[];
  readonly removedExtensions: readonly string[];
}

const MAX_ITEMS = 100_000;
const MAX_VALUES = 2_000_000;
const MAX_PROBLEMS = 50;
const GLB_MAGIC = 0x46546c67;
const JSON_CHUNK = 0x4e4f534a;

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json => value !== null && typeof value === 'object' && !Array.isArray(value);
const isCount = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;

function objects(owner: Json, key: string): Json[] {
  const value = owner[key];
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > MAX_ITEMS || !value.every(isObject)) {
    throw new GltfInspectionError(`"${key}" must be an array of at most ${MAX_ITEMS} objects`);
  }
  return value;
}

function strings(owner: Json, key: string): string[] {
  const value = owner[key];
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > MAX_ITEMS || !value.every((item) => typeof item === 'string')) {
    throw new GltfInspectionError(`"${key}" must be an array of strings`);
  }
  return [...(value as string[])].sort();
}

const label = (item: Json, kind: string, index: number): string =>
  typeof item.name === 'string' && item.name ? item.name : `${kind}#${index}`;

function limit(value: number | undefined, fallback: number, name: string): number {
  if (value === undefined) return fallback;
  if (!isCount(value)) throw new GltfInspectionError(`${name} must be a non-negative integer`);
  return value;
}

function readDocument(bytes: Uint8Array, maxJsonBytes: number): { format: 'glb' | 'gltf'; document: Json } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let json = bytes;
  let format: 'glb' | 'gltf' = 'gltf';
  if (bytes.byteLength >= 4 && view.getUint32(0, true) === GLB_MAGIC) {
    format = 'glb';
    if (bytes.byteLength < 20 || view.getUint32(4, true) !== 2) throw new GltfInspectionError('Unsupported or truncated GLB header');
    if (view.getUint32(8, true) !== bytes.byteLength) throw new GltfInspectionError('GLB length does not match the data');
    const length = view.getUint32(12, true);
    if (view.getUint32(16, true) !== JSON_CHUNK || length > bytes.byteLength - 20) {
      throw new GltfInspectionError('GLB must start with a complete JSON chunk');
    }
    json = bytes.subarray(20, 20 + length);
  }
  if (json.byteLength > maxJsonBytes) throw new GltfInspectionError('glTF JSON exceeds the size limit');
  let document: unknown;
  try {
    document = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(json));
  } catch {
    throw new GltfInspectionError('glTF JSON is not valid UTF-8 JSON');
  }
  if (!isObject(document) || !isObject(document.asset) || typeof document.asset.version !== 'string'
    || !document.asset.version.startsWith('2.')) {
    throw new GltfInspectionError('Not a glTF 2.x document');
  }
  return { format, document };
}

function countExternalUris(document: Json): number {
  const pending: unknown[] = [document];
  let external = 0;
  let visited = 0;
  while (pending.length) {
    const value = pending.pop();
    if (++visited > MAX_VALUES) throw new GltfInspectionError('glTF document is too complex to inspect');
    if (Array.isArray(value)) {
      for (const item of value) pending.push(item);
    } else if (isObject(value)) {
      if (typeof value.uri === 'string' && !value.uri.startsWith('data:')) external += 1;
      for (const child of Object.values(value)) pending.push(child);
    }
  }
  return external;
}

export function inspectGltf(input: Uint8Array | ArrayBuffer, options: GltfInspectionOptions = {}): GltfInspection {
  if (!(input instanceof Uint8Array) && !(input instanceof ArrayBuffer)) {
    throw new GltfInspectionError('Input must be a Uint8Array or ArrayBuffer');
  }
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.byteLength > limit(options.maxBytes, 256 * 1024 * 1024, 'maxBytes')) {
    throw new GltfInspectionError('glTF asset exceeds the size limit');
  }
  const { format, document } = readDocument(bytes, limit(options.maxJsonBytes, 16 * 1024 * 1024, 'maxJsonBytes'));

  const problems: string[] = [];
  const problem = (message: string) => { if (problems.length < MAX_PROBLEMS) problems.push(message); };
  const accessors = objects(document, 'accessors');
  const nodes = objects(document, 'nodes');
  const meshes = objects(document, 'meshes');
  const skins = objects(document, 'skins');

  const accessorCount = (index: unknown, where: string): number => {
    const accessor = isCount(index) ? accessors[index] : undefined;
    if (accessor && isCount(accessor.count)) return accessor.count;
    problem(`${where}: missing or invalid accessor`);
    return 0;
  };

  let primitives = 0;
  let vertices = 0;
  let morphTargets = 0;
  let parts = 0;
  const morphs: { mesh: string; targets: number; names: string[] }[] = [];
  const positions = new Set<unknown>();
  const meshTriangles = meshes.map((mesh, meshIndex) => {
    const name = label(mesh, 'mesh', meshIndex);
    let triangles = 0;
    let targets = 0;
    for (const primitive of objects(mesh, 'primitives')) {
      if (++parts > MAX_ITEMS) throw new GltfInspectionError('Too many mesh primitives');
      primitives += 1;
      const attributes = isObject(primitive.attributes) ? primitive.attributes : {};
      const position = attributes.POSITION;
      const points = accessorCount(position, name);
      if (!positions.has(position)) { positions.add(position); vertices += points; }
      const count = primitive.indices === undefined ? points : accessorCount(primitive.indices, name);
      const mode = primitive.mode ?? 4;
      if (mode === 4) {
        if (count % 3 !== 0) problem(`${name}: triangle index count is not a multiple of 3`);
        triangles += Math.floor(count / 3);
      } else if (mode === 5 || mode === 6) {
        triangles += Math.max(0, count - 2);
      }
      targets = Math.max(targets, objects(primitive, 'targets').length);
    }
    if (targets > 0) {
      const extras = isObject(mesh.extras) ? mesh.extras : {};
      const names = Array.isArray(extras.targetNames) ? extras.targetNames : [];
      morphTargets += targets;
      morphs.push({ mesh: name, targets, names: Array.from({ length: targets }, (_, i) =>
        typeof names[i] === 'string' && names[i] ? (names[i] as string) : `target#${i}`) });
    }
    return triangles;
  });

  let instancedTriangles = 0;
  nodes.forEach((node, index) => {
    if (node.mesh === undefined) return;
    const triangles = isCount(node.mesh) ? meshTriangles[node.mesh] : undefined;
    if (triangles === undefined) problem(`${label(node, 'node', index)}: missing mesh`);
    else instancedTriangles += triangles;
  });

  const joints = new Set<number>();
  let jointReferences = 0;
  skins.forEach((skin, index) => {
    if (!Array.isArray(skin.joints)) { problem(`skin#${index}: no joints`); return; }
    jointReferences += skin.joints.length;
    if (jointReferences > MAX_ITEMS) throw new GltfInspectionError('Too many skin joints');
    for (const joint of skin.joints) {
      if (isCount(joint) && nodes[joint]) joints.add(joint);
      else problem(`skin#${index}: joint refers to a missing node`);
    }
  });

  let channelTotal = 0;
  const animations = objects(document, 'animations').map((animation, index): GltfAnimationSummary => {
    const name = label(animation, 'animation', index);
    const channels = objects(animation, 'channels').length;
    const samplers = objects(animation, 'samplers');
    channelTotal += channels + samplers.length;
    if (channelTotal > MAX_ITEMS) throw new GltfInspectionError('Too many animation channels');
    let duration: number | null = 0;
    for (const sampler of samplers) {
      const accessor = isCount(sampler.input) ? accessors[sampler.input] : undefined;
      const end: unknown = accessor && Array.isArray(accessor.max) ? accessor.max[0] : undefined;
      if (typeof end !== 'number' || !Number.isFinite(end)) { duration = null; break; }
      duration = Math.max(duration ?? 0, end);
    }
    if (duration === null || samplers.length === 0) { duration = null; problem(`${name}: duration unknown`); }
    return { name, channels, duration };
  });

  const metrics: GltfMetrics = {
    bytes: bytes.byteLength,
    nodes: nodes.length,
    meshes: meshes.length,
    primitives,
    triangles: meshTriangles.reduce((sum, value) => sum + value, 0),
    instancedTriangles,
    vertices,
    materials: objects(document, 'materials').length,
    textures: objects(document, 'textures').length,
    images: objects(document, 'images').length,
    skins: skins.length,
    joints: joints.size,
    animations: animations.length,
    morphTargets,
    externalUris: countExternalUris(document),
  };

  return {
    format,
    metrics,
    animations,
    jointNames: [...joints].map((index) => label(nodes[index], 'node', index)).sort(),
    morphs,
    extensionsUsed: strings(document, 'extensionsUsed'),
    extensionsRequired: strings(document, 'extensionsRequired'),
    problems,
  };
}

/** Upper limits only. An unknown metric name is an error, so typos cannot silently pass. */
export function checkGltfBudget(inspection: GltfInspection, budget: GltfBudget): GltfBudgetViolation[] {
  return Object.entries(budget).flatMap(([key, max]) => {
    if (!Object.hasOwn(inspection.metrics, key)) throw new GltfInspectionError(`Unknown budget metric "${key}"`);
    if (typeof max !== 'number' || !Number.isFinite(max) || max < 0) {
      throw new GltfInspectionError(`Budget for "${key}" must be a non-negative number`);
    }
    const metric = key as keyof GltfMetrics;
    const actual = inspection.metrics[metric];
    return actual > max ? [{ metric, limit: max, actual }] : [];
  });
}

/** Entries of `before` that have no counterpart in `after`, respecting duplicates. */
function missing(before: readonly string[], after: readonly string[]): string[] {
  const available = new Map<string, number>();
  for (const value of after) available.set(value, (available.get(value) ?? 0) + 1);
  return before.filter((value) => {
    const left = available.get(value) ?? 0;
    available.set(value, left - 1);
    return left <= 0;
  });
}

/** Name-based comparison of two inspections, e.g. before and after optimisation. */
export function compareGltfInspections(before: GltfInspection, after: GltfInspection): GltfComparison {
  const deltas = Object.fromEntries((Object.keys(before.metrics) as (keyof GltfMetrics)[])
    .map((key) => [key, after.metrics[key] - before.metrics[key]])) as Record<keyof GltfMetrics, number>;
  const targets = (value: GltfInspection) => value.morphs.flatMap((m) => m.names.map((name) => `${m.mesh}/${name}`));
  return {
    deltas,
    removedAnimations: missing(before.animations.map((a) => a.name), after.animations.map((a) => a.name)),
    removedJoints: missing(before.jointNames, after.jointNames),
    removedMorphTargets: missing(targets(before), targets(after)),
    addedExtensions: missing(after.extensionsUsed, before.extensionsUsed),
    removedExtensions: missing(before.extensionsUsed, after.extensionsUsed),
  };
}
