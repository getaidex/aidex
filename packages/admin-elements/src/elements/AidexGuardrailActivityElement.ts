import type { AdminSnapshot, ExecutionRecord } from '@aidex/admin';
import { AidexElement } from '../AidexElement.js';
import { el, styleSheet } from '../dom.js';
import { icon } from '../icons.js';

const EXTRA_STYLE = `
  .aidex-guardrail-empty {
    padding: var(--aidex-space-5, 24px);
    text-align: center;
    color: var(--aidex-text-muted, #7a828e);
    background: var(--aidex-surface-muted, #f1f2f5);
    border-radius: var(--aidex-radius-md, 8px);
  }
  .aidex-guardrail-empty p:first-child {
    color: var(--aidex-text-secondary, #4b515c);
    font-weight: 500;
    margin-bottom: var(--aidex-space-1, 4px);
  }
  .aidex-guardrail-summary {
    color: var(--aidex-text-secondary, #4b515c);
    margin: 0 0 var(--aidex-space-3, 12px);
  }
  /* Same recipe as <aidex-recent-executions>'s own .aidex-signal — a
     component-scoped copy, since Shadow DOM styles don't cross between
     elements. */
  .aidex-signal {
    margin-left: var(--aidex-space-1, 4px);
  }
  .aidex-signal-icon {
    display: inline-flex;
    align-items: center;
    gap: var(--aidex-space-1, 4px);
    /* No fallback on this one — @aidex/admin-theme's tokens.css is a
       documented, required global import for any consumer of this package
       (see this package's README), not merely a graceful-degradation
       convenience. */
    min-height: var(--aidex-control-height-sm);
  }
`;

type DeniedExecution = ExecutionRecord & { readonly guardrailDenial: NonNullable<ExecutionRecord['guardrailDenial']> };

function isDenied(execution: ExecutionRecord): execution is DeniedExecution {
  return execution.guardrailDenial !== undefined;
}

function emptyState(): HTMLDivElement {
  return el('div', { className: 'aidex-guardrail-empty' }, [
    el('p', { text: 'No guardrail denials observed' }),
    el('p', { text: 'Requests are passing guardrail checks.' }),
  ]);
}

/**
 * Dispatches a bubbling, composed `aidex-navigate-to-execution`
 * CustomEvent (`detail: { executionId }`) — same event name and shape as
 * `AidexRoutingActivityElement`'s own Inspect button (Row 14Q); see that
 * element's own module doc comment for why this is a distinct event from
 * `aidex-inspect-execution`.
 */
function inspectButton(executionId: string): HTMLButtonElement {
  const button = el('button', {
    className: 'aidex-btn aidex-signal',
    text: 'Inspect',
    attrs: { type: 'button', 'aria-label': `Inspect execution ${executionId}` },
  });
  button.addEventListener('click', () => {
    button.dispatchEvent(new CustomEvent('aidex-navigate-to-execution', { detail: { executionId }, bubbles: true, composed: true }));
  });
  return button;
}

/**
 * `<aidex-guardrail-activity>` — every observed execution with a
 * `guardrailDenial`, drawn directly from `snapshot.executions.filter(...)`
 * — no separate backend collection, no change to `AdminSnapshot`. Renders
 * only `guardrailDenial.stage`/`.code` (both already structurally safe —
 * see `AdminGuardrailDenial`'s own doc comment) plus the execution id;
 * `.reason` does not exist on this type at all, so there is nothing to
 * accidentally render.
 *
 * Row 14Q: every row also gets an "Inspect" button, dispatching a
 * bubbling, composed `aidex-navigate-to-execution` CustomEvent
 * (`detail: { executionId }`) — see `AidexRoutingActivityElement`'s own
 * module doc comment for why this is a distinct event from
 * `aidex-inspect-execution`.
 */
export class AidexGuardrailActivityElement extends AidexElement {
  protected render(snapshot: AdminSnapshot): void {
    const heading = el('h2', { text: 'Guardrail Activity' });
    const denied = snapshot.executions.filter(isDenied);

    if (denied.length === 0) {
      this.shadow.replaceChildren(styleSheet(EXTRA_STYLE), heading, emptyState());
      return;
    }

    const summary = el('p', {
      className: 'aidex-guardrail-summary',
      text: `${denied.length} denial${denied.length === 1 ? '' : 's'} observed`,
      attrs: { 'data-testid': 'aidex-guardrail-summary' },
    });

    const header = el('tr', {}, [
      el('th', { text: 'Execution', attrs: { scope: 'col' } }),
      el('th', { text: 'Stage', attrs: { scope: 'col' } }),
      el('th', { text: 'Code', attrs: { scope: 'col' } }),
    ]);

    const rows = denied.map((execution) =>
      el('tr', { attrs: { 'data-testid': `aidex-guardrail-row-${execution.executionId}` } }, [
        el('td', {}, [
          el('span', { className: 'aidex-mono', text: execution.executionId }),
          inspectButton(execution.executionId),
        ]),
        el('td', {}, [
          el('span', { className: 'aidex-signal-icon', attrs: { 'data-status': 'warning' } }, [
            icon('x'),
            document.createTextNode(execution.guardrailDenial.stage.toUpperCase()),
          ]),
        ]),
        el('td', {}, [el('span', { className: 'aidex-mono', text: execution.guardrailDenial.code ?? '—' })]),
      ])
    );

    const table = el('table', { attrs: { 'data-testid': 'aidex-guardrail-table' } }, [
      el('thead', {}, [header]),
      el('tbody', {}, rows),
    ]);
    const tableWrapper = el('div', { className: 'aidex-table-wrapper' }, [table]);

    this.shadow.replaceChildren(styleSheet(EXTRA_STYLE), heading, summary, tableWrapper);
  }
}

if (!customElements.get('aidex-guardrail-activity')) {
  customElements.define('aidex-guardrail-activity', AidexGuardrailActivityElement);
}
