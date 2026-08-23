import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type {
  DependencySource,
  InvalidPackageJsonResult,
  MissingPackageJsonResult,
  PackageManifest,
} from './types.js';

export type DependencyMap = ReadonlyMap<string, { readonly version: string; readonly source: DependencySource }>;

const SECTION_PRECEDENCE: readonly DependencySource[] = ['dependencies', 'devDependencies', 'peerDependencies'];

/**
 * Merges dependencies/devDependencies/peerDependencies into one lookup. A
 * package listed in more than one section resolves to a single source,
 * preferring `dependencies` over `devDependencies` over `peerDependencies`
 * — a deterministic tie-break, not a claim about which section is "more
 * correct" in the caller's project.
 */
export function mergeDependencies(manifest: PackageManifest): DependencyMap {
  const merged = new Map<string, { version: string; source: DependencySource }>();
  for (const source of SECTION_PRECEDENCE) {
    const section = manifest[source];
    if (!section) continue;
    for (const [name, version] of Object.entries(section)) {
      if (!merged.has(name)) {
        merged.set(name, { version, source });
      }
    }
  }
  return merged;
}

export type LoadManifestResult =
  | { readonly kind: 'ok'; readonly path: string; readonly manifest: PackageManifest }
  | MissingPackageJsonResult
  | InvalidPackageJsonResult;

export function loadPackageManifest(projectRoot: string): LoadManifestResult {
  const path = join(projectRoot, 'package.json');

  let raw: string;
  try {
    raw = readFileSync(path, 'utf8');
  } catch {
    return { kind: 'missing-package-json', path };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    return {
      kind: 'invalid-package-json',
      path,
      reason: error instanceof Error ? error.message : 'Unknown JSON parse error',
    };
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { kind: 'invalid-package-json', path, reason: 'package.json does not contain a JSON object' };
  }

  return { kind: 'ok', path, manifest: parsed as PackageManifest };
}
