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

/** `<aidex-executions>` — recent executions, requested-vs-actual model/provider/routing, duration, tokens, cost, success/error. */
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

    this.shadow.replaceChildren(styleSheet(), el('h2', { text: 'Executions' }), table);
  }
}

if (!customElements.get('aidex-executions')) {
  customElements.define('aidex-executions', AidexExecutionsElement);
}
