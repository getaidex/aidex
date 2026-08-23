export interface PackageJsonAddition {
  readonly packageName: string;
  readonly version: string;
}

export interface AppliedResult {
  readonly kind: 'applied';
  readonly path: string;
  readonly additions: readonly PackageJsonAddition[];
}

/** Nothing was written — every candidate was already installed, transitive, or the input list was empty. */
export interface NoChangesResult {
  readonly kind: 'no-changes';
}

export interface WriteFailedResult {
  readonly kind: 'write-failed';
  readonly path: string;
  readonly error: string;
}

export type ApplyResult = AppliedResult | NoChangesResult | WriteFailedResult;

export type PackageManagerName = 'pnpm' | 'npm' | 'yarn' | 'bun';

export interface PackageManagerDetection {
  readonly manager: PackageManagerName | 'unknown';
  readonly installCommand: string;
}
