import type { AdminSnapshot } from '@aidex/admin';
import { AidexElement } from '../AidexElement.js';
import { styleSheet } from '../dom.js';
import { AidexHealthElement } from './AidexHealthElement.js';
import { AidexAIControlElement } from './AidexAIControlElement.js';
import { AidexConnectionsElement } from './AidexConnectionsElement.js';
import { AidexProvidersElement } from './AidexProvidersElement.js';
import { AidexObservabilityElement } from './AidexObservabilityElement.js';
import { AidexExecutionsElement } from './AidexExecutionsElement.js';

/**
 * `<aidex-admin>` — the full dashboard, composing every other `aidex-*`
 * element as children of its own shadow root. Importing this module's file
 * registers every element it composes (side-effect imports above) — a
 * consumer wanting just the dashboard doesn't need to import each piece
 * separately, and one wanting only e.g. `<aidex-connections>` standalone
 * can import that element's module directly instead of this one.
 *
 * The child elements are built once (on first controller assignment) and
 * reused across snapshot changes — each one already subscribes to the
 * controller itself and re-renders independently; the dashboard's own
 * `render()` only needs to (re)propagate `controller` to children whose
 * reference actually changed, not rebuild DOM on every snapshot tick.
 */
export class AidexAdminDashboardElement extends AidexElement {
  readonly #children: AidexElement[] = [
    new AidexHealthElement(),
    new AidexAIControlElement(),
    new AidexConnectionsElement(),
    new AidexProvidersElement(),
    new AidexObservabilityElement(),
    new AidexExecutionsElement(),
  ];
  #built = false;

  protected render(_snapshot: AdminSnapshot): void {
    const controller = this.controller;
    if (!controller) {
      this.shadow.replaceChildren();
      this.#built = false;
      return;
    }
    if (!this.#built) {
      this.shadow.replaceChildren(styleSheet(), ...this.#children);
      this.#built = true;
    }
    for (const child of this.#children) {
      if (child.controller !== controller) {
        child.controller = controller;
      }
    }
  }
}

if (!customElements.get('aidex-admin')) {
  customElements.define('aidex-admin', AidexAdminDashboardElement);
}
