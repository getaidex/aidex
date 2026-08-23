import type { DependencyMap } from './package-json.js';
import type { FrameworkSignal } from './types.js';

export function detectVue(deps: DependencyMap): readonly FrameworkSignal[] {
  const vue = deps.get('vue');
  if (!vue) return [];

  return [{ package: 'vue', version: vue.version, source: vue.source }];
}
