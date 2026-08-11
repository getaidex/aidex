import type { AdminSnapshot } from '@aidex/admin';
import { AidexElement } from '../AidexElement.js';
import { el, styleSheet } from '../dom.js';

/** `<aidex-observability>` — tokens/cost/error-count/last-activity summary. Covers usage and cost; no separate `aidex-usage`/`aidex-cost` elements (same numbers, one read-only summary). */
export class AidexObservabilityElement extends AidexElement {
  protected render(snapshot: AdminSnapshot): void {
    const { observability } = snapshot;
    const rows: [string, string][] = [
      ['Total tokens', observability.totalTokens?.toString() ?? '—'],
      ['Total cost (USD)', observability.totalCostUsd?.toFixed(4) ?? '—'],
      ['Error count', observability.errorCount.toString()],
      ['Last event at', observability.lastEventAt ?? '—'],
    ];

    const list = el(
      'ul',
      { attrs: { 'data-testid': 'aidex-observability-list' } },
      rows.map(([label, value]) => el('li', { text: `${label}: ${value}` }))
    );

    this.shadow.replaceChildren(styleSheet(), el('h2', { text: 'Observability' }), list);
  }
}

if (!customElements.get('aidex-observability')) {
  customElements.define('aidex-observability', AidexObservabilityElement);
}
