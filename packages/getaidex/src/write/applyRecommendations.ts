import { projectDirectory, publishProjectFile, readProjectFile } from './projectFiles.js';
import { join } from 'node:path';
import { mergeDependencies } from '../detect/package-json.js';
import type { PackageManifest } from '../detect/types.js';
import type { PackageRecommendation } from '../recommend/types.js';
import type { ApplyResult, PackageJsonAddition } from './types.js';

function detectIndent(raw: string): string {
  const match = raw.match(/\n([ \t]+)"/);
  return match ? match[1] : '  ';
}

function hasTrailingNewline(raw: string): boolean {
  return raw.endsWith('\n');
}

/**
 * The one place package.json is ever written. Re-derives the safe subset
 * of `recommendations` itself (direct-install, not already installed)
 * rather than trusting the caller already filtered — a caller passing the
 * full recommendation list (transitive @aidex/admin included) must still
 * never see it written. Re-reads package.json fresh from disk rather than
 * reusing an earlier-loaded manifest, so a package installed by something
 * else between detection and confirmation is still caught as "already
 * installed" and skipped.
 */
export function applyRecommendations(
  projectRoot: string,
  recommendations: readonly PackageRecommendation[],
  version: string,
  expected?: string
): ApplyResult {
  const candidates = recommendations.filter((rec) => rec.directInstall && !rec.alreadyInstalled);
  if (candidates.length === 0) {
    return { kind: 'no-changes' };
  }

  let path = join(projectRoot, 'package.json');
  let previous: ReturnType<typeof readProjectFile>;
  try {
    path = join(projectDirectory(projectRoot, []), 'package.json');
    previous = readProjectFile(path);
  } catch {
    return { kind: 'write-failed', path, error: 'Cannot safely read package.json' };
  }
  const raw = previous.text;
  if (expected !== undefined && raw !== expected) {
    return { kind: 'write-failed', path, error: 'package.json changed after preview. Run init again.' };
  }

  let manifest: PackageManifest;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return { kind: 'write-failed', path, error: 'package.json does not contain a JSON object' };
    }
    manifest = parsed as PackageManifest;
  } catch {
    return { kind: 'write-failed', path, error: 'Invalid package.json' };
  }

  if (manifest.dependencies !== undefined && (!manifest.dependencies || typeof manifest.dependencies !== 'object' || Array.isArray(manifest.dependencies))) {
    return { kind: 'write-failed', path, error: 'Expected an object in package.json dependencies' };
  }

  const dependencies: Record<string, string> = { ...manifest.dependencies };
  const existing = mergeDependencies(manifest);
  const versionRange = `^${version}`;
  const additions: PackageJsonAddition[] = [];

  for (const rec of candidates) {
    if (existing.has(rec.packageName) || rec.packageName in dependencies) continue; // already present on disk — never duplicated, never downgraded
    dependencies[rec.packageName] = versionRange;
    additions.push({ packageName: rec.packageName, version: versionRange });
  }

  if (additions.length === 0) {
    return { kind: 'no-changes' };
  }

  const updatedManifest = { ...manifest, dependencies };
  const serialized = JSON.stringify(updatedManifest, null, detectIndent(raw)) + (hasTrailingNewline(raw) ? '\n' : '');

  try {
    publishProjectFile(path, serialized, previous);
  } catch {
    return { kind: 'write-failed', path, error: 'Cannot safely update package.json' };
  }

  return { kind: 'applied', path, additions };
}
