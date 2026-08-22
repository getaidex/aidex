import type { AdminSnapshot, ExecutionRecord } from '@aidex/admin';
import { AidexElement } from '../AidexElement.js';
import { el, styleSheet } from '../dom.js';

function describeStatus(execution: ExecutionRecord): string {
  if (execution.success === undefined) {
    return '—';
  }
  if (execution.success) {
    return 'success';
  }
  return execution.errorCode ? `error (${execution.errorCode})` : 'error';
}

/**
 * `<aidex-executions>` — recent executions, requested-vs-actual model/provider/routing, duration, tokens, cost, success/error.
 *
 * Kept unchanged and still exported/registered for compatibility (Row
 * 14E.2) — the polished AI Control Center Overview screen
 * (`<aidex-overview>`) composes the newer `<aidex-recent-executions>`
 * instead, which adds semantic status badges and routing/guardrail-
 * denial presence indicators this element does not. Both render the same
 * underlying `AdminSnapshot.executions` data; neither is deprecated —
 * pick `<aidex-executions>` for a minimal standalone table, or compose
 * `<aidex-overview>` for the full Overview screen.
 */
export class AidexExecutionsElement extends AidexElement {
  protected render(snapshot: AdminSnapshot): void {
    const header = el('tr', {}, [
      el('th', { text: 'Execution' }),
      el('th', { text: 'Requested' }),
      el('th', { text: 'Actual' }),
      el('th', { text: 'Duration (ms)' }),
      el('th', { text: 'Tokens' }),
      el('th', { text: 'Cost (USD)' }),
      el('th', { text: 'Status' }),
    ]);

    const rows = snapshot.executions.map((execution) =>
      el(
        'tr',
        { attrs: { 'data-testid': `aidex-executions-row-${execution.executionId}` } },
        [
          el('td', { text: execution.executionId }),
          el('td', { text: execution.requestedModel ?? '—' }),
          el(
            'td',
            {
              text: [execution.actualProvider, execution.actualModel].filter(Boolean).join(' / ') || '—',
            }
          ),
          el('td', { text: execution.durationMs?.toString() ?? '—' }),
          el('td', { text: execution.tokens?.totalTokens?.toString() ?? '—' }),
          el('td', { text: execution.totalCostUsd?.toFixed(4) ?? '—' }),
          el('td', { text: describeStatus(execution) }),
        ]
      )
    );

    const table = el('table', { attrs: { 'data-testid': 'aidex-executions-table' } }, [
      el('thead', {}, [header]),
      el('tbody', {}, rows),
    ]);
    // Wrapped for horizontal overflow on narrow screens (baseStyle's
    // .aidex-table-wrapper) — purely a shadow-DOM structural addition, no
    // data-testid/attribute on the table itself changed.
    const tableWrapper = el('div', { className: 'aidex-table-wrapper' }, [table]);

    this.shadow.replaceChildren(styleSheet(), el('h2', { text: 'Executions' }), tableWrapper);
  }
}

if (!customElements.get('aidex-executions')) {
  customElements.define('aidex-executions', AidexExecutionsElement);
}
