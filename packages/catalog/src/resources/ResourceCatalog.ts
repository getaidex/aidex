import type { CatalogResource, CatalogSnapshot } from './contracts.js';
import { arrayOf, canonicalResourceSource, fields, portableReference, requireCondition, timestamp, validId, validText, validateStack } from './validation.js';

const maxSnapshotLength = 4 * 1024 * 1024;
const digestPattern = /^[a-f0-9]{64}$/;

function evidence(value: unknown) {
  const entry = fields(value, ['status', 'assessedAt', 'reassessAt', 'references']);
  requireCondition(['verified', 'failed', 'unknown', 'not-assessed'].some((status) => status === entry.status), 'Invalid evidence status');
  requireCondition(arrayOf(entry.references, portableReference), 'Invalid evidence references');
  requireCondition(entry.assessedAt === undefined || timestamp(entry.assessedAt), 'Invalid assessment timestamp');
  requireCondition(entry.reassessAt === undefined || (timestamp(entry.reassessAt) && timestamp(entry.assessedAt)
    && String(entry.reassessAt) >= String(entry.assessedAt)), 'Invalid reassessment timestamp');
  if (entry.status === 'verified' || entry.status === 'failed') {
    requireCondition(timestamp(entry.assessedAt) && (entry.references as unknown[]).length, 'Assessment requires dated evidence');
  }
}

function resource(value: unknown): CatalogResource {
  const entry = fields(value, [
    'id', 'name', 'source', 'type', 'capabilities', 'version', 'revision', 'artifactSha256',
    'compatibility', 'dependencies', 'requirements', 'license', 'commercialUse', 'cost',
    'sourceEvidence', 'runtimeEvidence', 'securityFindings', 'shieldRef', 'disposition',
    'alternatives', 'overlaps', 'recipes',
  ]);
  requireCondition(validId(entry.id) && validText(entry.name) && validId(entry.type), 'Invalid resource identity');
  const source = entry.source;
  requireCondition(source === undefined || typeof source === 'string', 'Invalid resource source');
  for (const key of ['version', 'revision', 'license']) {
    requireCondition(entry[key] === undefined || validText(entry[key]), 'Invalid resource metadata');
  }
  requireCondition(entry.artifactSha256 === undefined || (typeof entry.artifactSha256 === 'string' && digestPattern.test(entry.artifactSha256)), 'Invalid artifact digest');
  requireCondition(entry.shieldRef === undefined || portableReference(entry.shieldRef), 'Invalid Shield reference');
  for (const key of ['capabilities', 'alternatives', 'overlaps']) {
    requireCondition(arrayOf(entry[key], validId), 'Invalid capability or resource references');
  }
  for (const key of ['dependencies', 'requirements']) requireCondition(arrayOf(entry[key], validText), 'Invalid resource requirements');
  for (const key of ['securityFindings', 'recipes']) requireCondition(arrayOf(entry[key], portableReference), 'Invalid resource evidence reference');
  requireCondition(['candidate', 'reference', 'quarantined', 'rejected'].some((state) => state === entry.disposition), 'Invalid catalog disposition');
  requireCondition(['allowed', 'restricted', 'unknown'].some((state) => state === entry.commercialUse), 'Invalid commercial-use evidence');
  requireCondition(['zero-fee', 'paid', 'unknown'].some((state) => state === entry.cost), 'Invalid cost evidence');
  validateStack(entry.compatibility);
  evidence(entry.sourceEvidence);
  evidence(entry.runtimeEvidence);
  const typed = entry as unknown as CatalogResource;
  requireCondition(typed.sourceEvidence.status !== 'verified' || source, 'Verified identity requires a source');
  return source === undefined ? typed : { ...typed, source: canonicalResourceSource(source) };
}

function snapshot(input: unknown): CatalogSnapshot {
  const data = fields(input, ['schemaVersion', 'version', 'resources']);
  requireCondition(data.schemaVersion === 1, 'Unsupported catalog schema version');
  requireCondition(validId(data.version) && Array.isArray(data.resources) && data.resources.length <= 10000, 'Invalid catalog snapshot');
  const resources = Array.from(data.resources, resource);
  const ids = new Set<string>();
  const identities = new Set<string>();
  for (const item of resources) {
    requireCondition(!ids.has(item.id), 'Duplicate catalog ID');
    ids.add(item.id);
    if (!item.source) continue;
    const key = JSON.stringify([item.source, item.revision ?? item.version ?? null]);
    requireCondition(!identities.has(key), 'Duplicate source and revision');
    identities.add(key);
  }
  for (const item of resources) {
    requireCondition([...item.alternatives, ...item.overlaps].every((id) => id !== item.id && ids.has(id)), 'Unknown or self-referencing catalog alternative');
  }
  resources.sort((a, b) => a.id < b.id ? -1 : Number(a.id > b.id));
  return { schemaVersion: 1, version: data.version, resources };
}

function ordered(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(ordered);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a < b ? -1 : Number(a > b))
      .map(([key, item]) => [key, ordered(item)]));
  }
  return value;
}

export function serializeCatalogSnapshot(value: CatalogSnapshot): string {
  const text = JSON.stringify(ordered(snapshot(value))) + '\n';
  encodeSnapshot(text);
  return text;
}

function encodeSnapshot(text: string): Uint8Array<ArrayBuffer> {
  requireCondition(text.length <= maxSnapshotLength, 'Catalog exceeds size limit');
  const utf8 = new TextEncoder().encode(text);
  requireCondition(utf8.byteLength <= maxSnapshotLength, 'Catalog exceeds size limit');
  return utf8;
}

export async function catalogDigest(text: string): Promise<string> {
  requireCondition(globalThis.crypto?.subtle, 'Catalog integrity verification requires Web Crypto');
  const bytes = await globalThis.crypto.subtle.digest('SHA-256', encodeSnapshot(text));
  return Array.from(new Uint8Array(bytes), (value) => value.toString(16).padStart(2, '0')).join('');
}

export class ResourceCatalog {
  private constructor(private readonly data: CatalogSnapshot, readonly sha256: string) {}

  static async open(text: string, expectedSha256: string): Promise<ResourceCatalog> {
    requireCondition(digestPattern.test(expectedSha256) && await catalogDigest(text) === expectedSha256, 'Catalog integrity mismatch');
    const checked = snapshot(JSON.parse(text));
    requireCondition(serializeCatalogSnapshot(checked) === text, 'Catalog snapshot is not canonical');
    return new ResourceCatalog(checked, expectedSha256);
  }

  get version(): string { return this.data.version; }
  list(): CatalogResource[] { return structuredClone(Array.from(this.data.resources)); }
  find(id: string): CatalogResource | undefined {
    const found = this.data.resources.find((item) => item.id === id);
    return found && structuredClone(found);
  }
  findByCapability(id: string): CatalogResource[] {
    return structuredClone(this.data.resources.filter((item) => item.capabilities.includes(id)));
  }
}
