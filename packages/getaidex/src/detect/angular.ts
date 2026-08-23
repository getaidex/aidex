import type { DependencyMap } from './package-json.js';
import type { FrameworkSignal } from './types.js';

export function detectAngular(deps: DependencyMap): readonly FrameworkSignal[] {
  const core = deps.get('@angular/core');
  if (!core) return [];

  return [{ package: '@angular/core', version: core.version, source: core.source }];
}
