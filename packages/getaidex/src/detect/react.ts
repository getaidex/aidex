import type { DependencyMap } from './package-json.js';
import type { FrameworkSignal } from './types.js';

export function detectReact(deps: DependencyMap): readonly FrameworkSignal[] {
  const react = deps.get('react');
  if (!react) return [];

  const signals: FrameworkSignal[] = [{ package: 'react', version: react.version, source: react.source }];

  const reactDom = deps.get('react-dom');
  if (reactDom) {
    signals.push({ package: 'react-dom', version: reactDom.version, source: reactDom.source });
  }

  return signals;
}
