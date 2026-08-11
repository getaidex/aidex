import type { AdminSnapshot } from '@aidex/admin';
import { AidexElement } from '../AidexElement.js';
import { el, styleSheet } from '../dom.js';

/** `<aidex-health>` — a single derived health badge (`AdminSnapshot.health`). Read-only; no commands. */
export class AidexHealthElement extends AidexElement {
  protected render(snapshot: AdminSnapshot): void {
    const badge = el('span', {
      text: snapshot.health,
      attrs: { 'data-testid': 'aidex-health-badge', 'data-health': snapshot.health },
    });
    this.shadow.replaceChildren(styleSheet(), badge);
  }
}

if (!customElements.get('aidex-health')) {
  customElements.define('aidex-health', AidexHealthElement);
}
