import { loadPackageManifest, mergeDependencies } from './package-json.js';
import type { DependencyMap } from './package-json.js';
import { detectReact } from './react.js';
import { detectAngular } from './angular.js';
import { detectVue } from './vue.js';
import { detectWebComponents } from './web-components.js';
import type {
  DetectionResult,
  Framework,
  FrameworkDetectionResult,
  FrameworkSignal,
  PackageManifest,
  UnknownProjectResult,
} from './types.js';

interface Detector {
  readonly kind: Framework;
  readonly detect: (deps: DependencyMap) => readonly FrameworkSignal[];
}

// Priority order: React > Angular > Vue > Web Components. The first
// detector to report a signal wins — a project declaring more than one
// framework's dependency still resolves to exactly one result.
const DETECTORS: readonly Detector[] = [
  { kind: 'react', detect: detectReact },
  { kind: 'angular', detect: detectAngular },
  { kind: 'vue', detect: detectVue },
  { kind: 'web-components', detect: detectWebComponents },
];

export function detectFrameworkFromManifest(
  manifest: PackageManifest
): FrameworkDetectionResult | UnknownProjectResult {
  const deps = mergeDependencies(manifest);

  for (const { kind, detect } of DETECTORS) {
    const signals = detect(deps);
    if (signals.length > 0) {
      return { kind, signals };
    }
  }

  return { kind: 'unknown' };
}

export function detectFramework(projectRoot: string): DetectionResult {
  const loaded = loadPackageManifest(projectRoot);
  if (loaded.kind !== 'ok') {
    return loaded;
  }
  return detectFrameworkFromManifest(loaded.manifest);
}
