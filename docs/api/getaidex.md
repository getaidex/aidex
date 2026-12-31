# `getaidex` API reference

Version 2.0.0. These exports complement the [package README](https://github.com/getaidex/aidex/tree/main/packages/getaidex#readme), which covers installation, the main API and limitations.

| Export | Purpose |
| --- | --- |
| `DependencySource` | The dependency section a signal came from |
| `DetectionResult` | Result of `detectFramework` |
| `FrameworkDetectionResult` | A manifest was read and classified |
| `FrameworkRecommendationResult` | Recommendation for a detected framework |
| `FrameworkSignal` | One dependency that identified a framework |
| `InvalidPackageJsonResult` | `package.json` could not be parsed |
| `MissingPackageJsonResult` | No `package.json` found |
| `NoRecommendationResult` | Nothing to recommend |
| `PackageManifest` | The `package.json` fields that are read |
| `PackageRecommendation` | One recommended package and why |
| `RecommendationResult` | Union of recommendation outcomes |
| `UnknownProjectResult` | No known framework |

## Declarations

```ts
type DependencySource = 'dependencies' | 'devDependencies' | 'peerDependencies';

type DetectionResult = FrameworkDetectionResult | UnknownProjectResult | MissingPackageJsonResult | InvalidPackageJsonResult;

interface FrameworkDetectionResult {
    readonly kind: Framework;
    readonly signals: readonly FrameworkSignal[];
}

interface FrameworkRecommendationResult {
    readonly kind: 'recommendations';
    readonly framework: Framework;
    readonly signals: readonly FrameworkSignal[];
    readonly recommendations: readonly PackageRecommendation[];
}

interface FrameworkSignal {
    readonly package: string;
    readonly version: string;
    readonly source: DependencySource;
}

interface InvalidPackageJsonResult {
    readonly kind: 'invalid-package-json';
    readonly path: string;
    readonly reason: string;
}

interface MissingPackageJsonResult {
    readonly kind: 'missing-package-json';
    readonly path: string;
}

interface NoRecommendationResult {
    readonly kind: 'no-recommendation';
    readonly reason: 'unknown-project' | 'missing-package-json' | 'invalid-package-json';
}

interface PackageManifest {
    readonly dependencies?: Readonly<Record<string, string>>;
    readonly devDependencies?: Readonly<Record<string, string>>;
    readonly peerDependencies?: Readonly<Record<string, string>>;
    readonly [key: string]: unknown;
}

interface PackageRecommendation {
    readonly packageName: string;
    readonly reason: string;
    readonly directInstall: boolean;
    readonly alreadyInstalled: boolean;
    readonly installedVersion?: string;
    readonly installedFrom?: DependencySource;
}

type RecommendationResult = FrameworkRecommendationResult | NoRecommendationResult;

interface UnknownProjectResult {
    readonly kind: 'unknown';
}
```
