import type { AdminSnapshot } from '@aidex/admin';
import { AidexElement } from '../AidexElement.js';
import { el, styleSheet } from '../dom.js';

/** `<aidex-connections>` — list connections with enable/disable/remove actions. Mirrors `@aidex/admin-react`'s `ConnectionList`. */
export class AidexConnectionsElement extends AidexElement {
  protected render(snapshot: AdminSnapshot): void {
    const controller = this.controller;
    if (!controller) {
      this.shadow.replaceChildren();
      return;
    }

    const list = el(
      'ul',
      { attrs: { 'data-testid': 'aidex-connections-list' } },
      snapshot.connections.map((connection) =>
        el(
          'li',
          { attrs: { 'data-testid': `aidex-connections-item-${connection.id}` } },
          [
            `${connection.id} (${connection.providerType}) — ${connection.enabled ? 'enabled' : 'disabled'}`,
            el('button', {
              text: connection.enabled ? 'Disable' : 'Enable',
              attrs: { 'aria-label': `${connection.enabled ? 'Disable' : 'Enable'} connection ${connection.id}` },
              onClick: () =>
                connection.enabled
                  ? controller.disableConnection(connection.id)
                  : controller.enableConnection(connection.id),
            }),
            el('button', {
              text: 'Remove',
              attrs: { 'aria-label': `Remove connection ${connection.id}` },
              onClick: () => controller.removeConnection(connection.id),
            }),
          ]
        )
      )
    );

    this.shadow.replaceChildren(styleSheet(), el('h2', { text: 'Connections' }), list);
  }
}

if (!customElements.get('aidex-connections')) {
  customElements.define('aidex-connections', AidexConnectionsElement);
}
