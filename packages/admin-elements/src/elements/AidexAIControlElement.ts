import type { AdminSnapshot } from '@aidex/admin';
import { AidexElement } from '../AidexElement.js';
import { el, styleSheet } from '../dom.js';

/**
 * `<aidex-ai-control>` — global AI enabled/disabled toggle plus one
 * enable/disable/clear-override row per feature seen either in
 * `aiControl.features` or `connections[].metadata` isn't read here (Admin
 * itself has no feature-discovery beyond what's already been overridden at
 * least once — mirrors `@aidex/admin-react`'s `AIControl` component).
 */
export class AidexAIControlElement extends AidexElement {
  protected render(snapshot: AdminSnapshot): void {
    const controller = this.controller;
    if (!controller) {
      this.shadow.replaceChildren();
      return;
    }

    const globalToggle = el(
      'button',
      {
        text: snapshot.aiControl.enabled ? 'Disable AI' : 'Enable AI',
        attrs: { 'aria-label': snapshot.aiControl.enabled ? 'Disable AI' : 'Enable AI' },
        onClick: () => controller.setAIEnabled(!snapshot.aiControl.enabled),
      }
    );

    const featureEntries = Object.entries(snapshot.aiControl.features);
    const list = el(
      'ul',
      {},
      featureEntries.map(([feature, enabled]) =>
        el(
          'li',
          { attrs: { 'data-testid': `aidex-ai-control-feature-${feature}` } },
          [
            `${feature}: ${enabled ? 'enabled' : 'disabled'}`,
            el('button', {
              text: enabled ? 'Disable' : 'Enable',
              attrs: { 'aria-label': `${enabled ? 'Disable' : 'Enable'} feature ${feature}` },
              onClick: () => controller.setFeatureEnabled(feature, !enabled),
            }),
            el('button', {
              text: 'Clear override',
              attrs: { 'aria-label': `Clear override for feature ${feature}` },
              onClick: () => controller.clearFeatureOverride(feature),
            }),
          ]
        )
      )
    );

    this.shadow.replaceChildren(
      styleSheet(),
      el('h2', { text: 'AI Control' }),
      el('p', { text: `Global: ${snapshot.aiControl.enabled ? 'enabled' : 'disabled'}` }, [globalToggle]),
      list
    );
  }
}

if (!customElements.get('aidex-ai-control')) {
  customElements.define('aidex-ai-control', AidexAIControlElement);
}
