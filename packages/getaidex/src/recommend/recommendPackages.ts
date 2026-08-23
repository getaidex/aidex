import { mergeDependencies } from '../detect/package-json.js';
import type { DependencyMap } from '../detect/package-json.js';
import type { DetectionResult, PackageManifest } from '../detect/types.js';
import { ADAPTERS, BASE_ADMIN_PACKAGE, THEME_PACKAGE, THEME_REASON, baseAdminReason, frameworkSignalSummary } from './matrix.js';
import type { PackageRecommendation, RecommendationResult } from './types.js';

function toRecommendation(
  packageName: string,
  reason: string,
  directInstall: boolean,
  deps: DependencyMap
): PackageRecommendation {
  const installed = deps.get(packageName);
  return {
    packageName,
    reason,
    directInstall,
    alreadyInstalled: installed !== undefined,
    ...(installed ? { installedVersion: installed.version, installedFrom: installed.source } : {}),
  };
}

/**
 * Consumes a DetectionResult already produced by `detectFramework`/
 * `detectFrameworkFromManifest` — this function never re-detects the
 * framework itself. `manifest` is only used to check which of the
 * recommended packages are already installed; it's optional because a
 * `missing-package-json`/`invalid-package-json`/`unknown` detection has
 * nothing to recommend regardless of what's passed.
 */
export function recommendPackages(detection: DetectionResult, manifest?: PackageManifest): RecommendationResult {
  if (detection.kind === 'unknown') {
    return { kind: 'no-recommendation', reason: 'unknown-project' };
  }
  if (detection.kind === 'missing-package-json') {
    return { kind: 'no-recommendation', reason: 'missing-package-json' };
  }
  if (detection.kind === 'invalid-package-json') {
    return { kind: 'no-recommendation', reason: 'invalid-package-json' };
  }

  const deps = mergeDependencies(manifest ?? {});
  const adapter = ADAPTERS[detection.kind];
  const signalSummary = frameworkSignalSummary(detection.signals);

  const recommendations: readonly PackageRecommendation[] = [
    toRecommendation(adapter.adapterPackage, `Detected via ${signalSummary}. ${adapter.adapterReason}`, true, deps),
    toRecommendation(THEME_PACKAGE, THEME_REASON, true, deps),
    toRecommendation(BASE_ADMIN_PACKAGE, baseAdminReason(adapter.adapterPackage), false, deps),
  ];

  return {
    kind: 'recommendations',
    framework: detection.kind,
    signals: detection.signals,
    recommendations,
  };
}
