import type { AdminSnapshot, Connection } from '@aidex/admin';
import { AidexElement } from '../AidexElement.js';
import { el, styleSheet } from '../dom.js';

const EXTRA_STYLE = `
  .aidex-connections-grid-empty {
    padding: var(--aidex-space-5, 24px);
    text-align: center;
    color: var(--aidex-text-muted, #7a828e);
    background: var(--aidex-surface-muted, #f1f2f5);
    border-radius: var(--aidex-radius-md, 8px);
  }
  .aidex-connections-grid-empty p:first-child {
    color: var(--aidex-text-secondary, #4b515c);
    font-weight: 500;
    margin-bottom: var(--aidex-space-1, 4px);
  }
  .aidex-card-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    gap: var(--aidex-space-4, 16px);
  }
  @media (max-width: 900px) {
    .aidex-card-grid { grid-template-columns: repeat(2, 1fr); }
  }
  @media (max-width: 480px) {
    .aidex-card-grid { grid-template-columns: 1fr; }
  }
  .aidex-connection-card { display: flex; flex-direction: column; gap: var(--aidex-space-2, 8px); }
  .aidex-connection-card .aidex-mono { overflow-wrap: anywhere; }
`;

/**
 * Every field rendered here comes straight from `Connection` (`connections`
 * package) as returned by `AdminSnapshot.connections` — `id`/`providerType`/
 * `enabled` only. `Connection.metadata` is deliberately never rendered: its
 * type is `Record<string, unknown>`, application-supplied with no safety
 * guarantee (unlike `AdminGuardrailDenial`/`ExecutionRecord.errorCode`,
 * which are narrow, Admin-controlled shapes) — rendering it generically
 * would risk echoing whatever a caller happened to put there. `config`
 * (which may hold secrets) was never reachable from `Connection` in the
 * first place; see that type's own doc comment.
 */
function connectionCard(connection: Connection): HTMLDivElement {
  return el(
    'div',
    { className: 'aidex-surface-elevated aidex-connection-card', attrs: { 'data-testid': `aidex-connections-grid-item-${connection.id}` } },
    [
      el('p', { className: 'aidex-eyebrow', text: 'Connection' }),
      el('p', { className: 'aidex-mono', text: connection.id }),
      el('p', { className: 'aidex-text-muted', text: connection.providerType }),
      el('span', {
        text: connection.enabled ? 'Enabled' : 'Disabled',
        attrs: { 'data-status': connection.enabled ? 'success' : 'neutral' },
      }),
    ]
  );
}

function emptyState(): HTMLDivElement {
  return el('div', { className: 'aidex-connections-grid-empty' }, [
    el('p', { text: 'No connections registered yet' }),
    el('p', { text: 'Connections will appear here once registered.' }),
  ]);
}

/**
 * `<aidex-connections-grid>` — a polished, read-only card presentation of
 * `AdminSnapshot.connections`, for composition inside `<aidex-control-center>`.
 * A new, additive element — `<aidex-connections>` (list markup with enable/
 * disable/remove commands) remains unchanged and still exported/usable
 * standalone; this element deliberately has no commands at all (no enable/
 * disable/remove) — connection mutation UI is out of this milestone's
 * scope. Status is always labeled "Enabled"/"Disabled" — never "Healthy",
 * "Online", "Connected", or "Operational", since no such state exists on
 * `Connection`.
 */
export class AidexConnectionsGridElement extends AidexElement {
  protected render(snapshot: AdminSnapshot): void {
    const heading = el('h2', { text: 'Connections' });

    if (snapshot.connections.length === 0) {
      this.shadow.replaceChildren(styleSheet(EXTRA_STYLE), heading, emptyState());
      return;
    }

    const grid = el(
      'div',
      { className: 'aidex-card-grid', attrs: { 'data-testid': 'aidex-connections-grid' } },
      snapshot.connections.map(connectionCard)
    );

    this.shadow.replaceChildren(styleSheet(EXTRA_STYLE), heading, grid);
  }
}

if (!customElements.get('aidex-connections-grid')) {
  customElements.define('aidex-connections-grid', AidexConnectionsGridElement);
}
