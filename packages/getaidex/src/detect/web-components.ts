import type { DependencyMap } from './package-json.js';
import type { FrameworkSignal } from './types.js';

// Recognizing Web Components requires an actual authoring-library signal —
// a project with no framework at all is `unknown`, not `web-components`.
// Lit is the only signal defensible from package metadata alone.
const LIT_PACKAGES = ['lit', 'lit-element', 'lit-html'] as const;

export function detectWebComponents(deps: DependencyMap): readonly FrameworkSignal[] {
  const signals: FrameworkSignal[] = [];

  for (const pkg of LIT_PACKAGES) {
    const entry = deps.get(pkg);
    if (entry) {
      signals.push({ package: pkg, version: entry.version, source: entry.source });
    }
  }

  return signals;
}
