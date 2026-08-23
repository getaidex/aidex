export type DependencySource = 'dependencies' | 'devDependencies' | 'peerDependencies';

export interface FrameworkSignal {
  readonly package: string;
  readonly version: string;
  readonly source: DependencySource;
}

export type Framework = 'react' | 'angular' | 'vue' | 'web-components';

export interface FrameworkDetectionResult {
  readonly kind: Framework;
  readonly signals: readonly FrameworkSignal[];
}

export interface UnknownProjectResult {
  readonly kind: 'unknown';
}

export interface MissingPackageJsonResult {
  readonly kind: 'missing-package-json';
  readonly path: string;
}

export interface InvalidPackageJsonResult {
  readonly kind: 'invalid-package-json';
  readonly path: string;
  readonly reason: string;
}

export type DetectionResult =
  | FrameworkDetectionResult
  | UnknownProjectResult
  | MissingPackageJsonResult
  | InvalidPackageJsonResult;

export interface PackageManifest {
  readonly dependencies?: Readonly<Record<string, string>>;
  readonly devDependencies?: Readonly<Record<string, string>>;
  readonly peerDependencies?: Readonly<Record<string, string>>;
  readonly [key: string]: unknown;
}
