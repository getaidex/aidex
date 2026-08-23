import type { DependencySource, Framework, FrameworkSignal } from '../detect/types.js';

export interface PackageRecommendation {
  readonly packageName: string;
  readonly reason: string;
  /** Whether the user should install this package directly, vs. it arriving transitively through another recommendation. */
  readonly directInstall: boolean;
  readonly alreadyInstalled: boolean;
  readonly installedVersion?: string;
  readonly installedFrom?: DependencySource;
}

export interface FrameworkRecommendationResult {
  readonly kind: 'recommendations';
  readonly framework: Framework;
  readonly signals: readonly FrameworkSignal[];
  readonly recommendations: readonly PackageRecommendation[];
}

export interface NoRecommendationResult {
  readonly kind: 'no-recommendation';
  readonly reason: 'unknown-project' | 'missing-package-json' | 'invalid-package-json';
}

export type RecommendationResult = FrameworkRecommendationResult | NoRecommendationResult;
