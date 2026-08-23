import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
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

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown error';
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
  version: string
): ApplyResult {
  const candidates = recommendations.filter((rec) => rec.directInstall && !rec.alreadyInstalled);
  if (candidates.length === 0) {
    return { kind: 'no-changes' };
  }

  const path = join(projectRoot, 'package.json');

  let raw: string;
  try {
    raw = readFileSync(path, 'utf8');
  } catch (error) {
    return { kind: 'write-failed', path, error: errorMessage(error) };
  }

  let manifest: PackageManifest;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return { kind: 'write-failed', path, error: 'package.json does not contain a JSON object' };
    }
    manifest = parsed as PackageManifest;
  } catch (error) {
    return { kind: 'write-failed', path, error: errorMessage(error) };
  }

  const dependencies: Record<string, string> = { ...manifest.dependencies };
  const versionRange = `^${version}`;
  const additions: PackageJsonAddition[] = [];

  for (const rec of candidates) {
    if (rec.packageName in dependencies) continue; // already present on disk — never duplicated, never downgraded
    dependencies[rec.packageName] = versionRange;
    additions.push({ packageName: rec.packageName, version: versionRange });
  }

  if (additions.length === 0) {
    return { kind: 'no-changes' };
  }

  const updatedManifest = { ...manifest, dependencies };
  const serialized = JSON.stringify(updatedManifest, null, detectIndent(raw)) + (hasTrailingNewline(raw) ? '\n' : '');

  try {
    writeFileSync(path, serialized, 'utf8');
  } catch (error) {
    return { kind: 'write-failed', path, error: errorMessage(error) };
  }

  return { kind: 'applied', path, additions };
}
