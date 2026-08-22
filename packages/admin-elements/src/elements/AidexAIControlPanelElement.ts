import type { AdminSnapshot } from '@aidex/admin';
import { AidexElement } from '../AidexElement.js';
import { el, styleSheet } from '../dom.js';

const EXTRA_STYLE = `
  .aidex-ai-control-panel-empty {
    padding: var(--aidex-space-5, 24px);
    text-align: center;
    color: var(--aidex-text-muted, #7a828e);
    background: var(--aidex-surface-muted, #f1f2f5);
    border-radius: var(--aidex-radius-md, 8px);
  }
  .aidex-ai-control-panel-empty p:first-child {
    color: var(--aidex-text-secondary, #4b515c);
    font-weight: 500;
    margin-bottom: var(--aidex-space-1, 4px);
  }
  .aidex-feature-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--aidex-space-2, 8px);
  }
`;

/**
 * `<aidex-ai-control-panel>` — the Control Center's read-only presentation
 * of `AdminSnapshot.aiControl`. A new, additive element — `<aidex-ai-control>`
 * (the interactive global-toggle + per-feature-checkbox surface, with real
 * `setAIEnabled`/`setFeatureEnabled`/`clearFeatureOverride` commands)
 * remains unchanged and still exported/usable standalone. This panel is
 * deliberately read-only: `AIControlState` (`{ enabled, features }`) has no
 * "recommended action" or "pending change" concept, so there is nothing
 * honest to make interactive here beyond what `<aidex-ai-control>` already
 * does — this panel is a status view, not a second control surface.
 *
 * `features` (`Readonly<Record<string, boolean>>`) holds only *overrides*
 * — a feature id present here has been explicitly set, true or false; a
 * feature with no override simply has no entry. Each entry is rendered as
 * "Enabled (override)"/"Disabled (override)" rather than bare "Enabled"/
 * "Disabled" so it's never confused with the separate, derived "effective"
 * state (`enabled && (override ?? true)`) that `<aidex-ai-control>` computes
 * for its own checkboxes — this panel shows exactly the stored override
 * value, nothing derived or invented. (Row 14P: reworded from the earlier
 * "Override: Enabled"/"Override: Disabled" — same meaning, more natural
 * phrasing; still never implies runtime health, since `AIControlState`
 * carries no such concept.)
 */
export class AidexAIControlPanelElement extends AidexElement {
  protected render(snapshot: AdminSnapshot): void {
    const aiControl = snapshot.aiControl;
    const featureIds = Object.keys(aiControl.features);

    const globalCard = el('div', { className: 'aidex-surface-elevated' }, [
      el('p', { className: 'aidex-eyebrow', text: 'Global AI Control' }),
      el('p', {}, [
        el('span', {
          text: aiControl.enabled ? 'Enabled' : 'Disabled',
          attrs: { 'data-status': aiControl.enabled ? 'success' : 'neutral', 'data-testid': 'aidex-ai-control-panel-global-value' },
        }),
      ]),
      el('p', {
        className: 'aidex-text-muted',
        text: "Reflects the current global AI enable/disable state observed by Admin.",
      }),
    ]);

    const featuresHeading = el('h3', { text: 'Feature Overrides' });

    const featuresSection =
      featureIds.length === 0
        ? el('div', { className: 'aidex-ai-control-panel-empty' }, [
            el('p', { text: 'No feature overrides configured' }),
            el('p', { text: 'All features currently follow the global AI setting.' }),
          ])
        : el(
            'ul',
            { attrs: { 'data-testid': 'aidex-ai-control-panel-features' } },
            featureIds.map((featureId) =>
              el('li', { className: 'aidex-feature-row', attrs: { 'data-testid': `aidex-ai-control-panel-feature-${featureId}` } }, [
                el('span', { className: 'aidex-mono', text: featureId }),
                el('span', {
                  text: aiControl.features[featureId] ? 'Enabled (override)' : 'Disabled (override)',
                  attrs: { 'data-status': aiControl.features[featureId] ? 'success' : 'neutral' },
                }),
              ])
            )
          );

    this.shadow.replaceChildren(
      styleSheet(EXTRA_STYLE),
      el('h2', { text: 'AI Control' }),
      globalCard,
      featuresHeading,
      featuresSection
    );
  }
}

if (!customElements.get('aidex-ai-control-panel')) {
  customElements.define('aidex-ai-control-panel', AidexAIControlPanelElement);
}
