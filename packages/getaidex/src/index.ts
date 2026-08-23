export const VERSION = '1.2.0';

export { detectFramework, detectFrameworkFromManifest } from './detect/detectFramework.js';
export type {
  DependencySource,
  DetectionResult,
  Framework,
  FrameworkDetectionResult,
  FrameworkSignal,
  InvalidPackageJsonResult,
  MissingPackageJsonResult,
  PackageManifest,
  UnknownProjectResult,
} from './detect/types.js';

export { recommendPackages } from './recommend/recommendPackages.js';
export type {
  FrameworkRecommendationResult,
  NoRecommendationResult,
  PackageRecommendation,
  RecommendationResult,
} from './recommend/types.js';
