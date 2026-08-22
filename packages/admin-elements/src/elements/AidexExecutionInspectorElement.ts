import type { AdminSnapshot, ExecutionRecord } from '@aidex/admin';
import { AidexElement } from '../AidexElement.js';
import { el, styleSheet } from '../dom.js';
import { AidexRoutingActivityElement } from './AidexRoutingActivityElement.js';

const EXTRA_STYLE = `
  .aidex-inspector-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--aidex-space-3, 12px);
    margin-bottom: var(--aidex-space-4, 16px);
  }
  .aidex-inspector-header h2 {
    margin: 0;
  }
  .aidex-inspector-section {
    margin-bottom: var(--aidex-space-5, 24px);
  }
  .aidex-inspector-section:last-child {
    margin-bottom: 0;
  }
  .aidex-inspector-empty {
    padding: var(--aidex-space-5, 24px);
    text-align: center;
    color: var(--aidex-text-muted, #7a828e);
    background: var(--aidex-surface-muted, #f1f2f5);
    border-radius: var(--aidex-radius-md, 8px);
  }
  .aidex-inspector-empty p:first-child {
    color: var(--aidex-text-secondary, #4b515c);
    font-weight: 500;
    margin-bottom: var(--aidex-space-1, 4px);
  }
  .aidex-detail-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--aidex-space-2, 8px);
  }
`;

/** Duplicated from AidexRecentExecutionsElement deliberately — see this package's own established convention of small, self-contained per-component presentation logic. */
function statusTone(execution: ExecutionRecord): 'success' | 'danger' | 'neutral' {
  if (execution.success === undefined) return 'neutral';
  return execution.success ? 'success' : 'danger';
}

function statusText(execution: ExecutionRecord): string {
  if (execution.success === undefined) return '—';
  return execution.success ? 'success' : 'error';
}

function detailRow(label: string, value: Node | string): HTMLLIElement {
  return el('li', { className: 'aidex-detail-row' }, [el('span', { className: 'aidex-text-secondary', text: label }), value]);
}

function overviewSection(execution: ExecutionRecord): HTMLDivElement {
  const actual = [execution.actualProvider, execution.actualModel].filter(Boolean).join(' / ');
  const modelDiffers = actual.length > 0 && actual !== execution.requestedModel;

  const rows = [
    detailRow('Execution ID', el('span', { className: 'aidex-mono', text: execution.executionId })),
    detailRow(
      'Status',
      el('span', { text: statusText(execution), attrs: { 'data-status': statusTone(execution) } })
    ),
    detailRow('Provider', execution.provider ?? '—'),
    detailRow('Requested Model', execution.requestedModel ?? '—'),
  ];
  if (modelDiffers) {
    rows.push(detailRow('Actual Model', actual));
  }

  return el('div', { className: 'aidex-inspector-section' }, [
    el('h3', { text: 'Overview' }),
    el('ul', {}, rows),
  ]);
}

function metadataSection(execution: ExecutionRecord): HTMLDivElement {
  const tokenBreakdown = [
    execution.tokens?.inputTokens !== undefined ? `${execution.tokens.inputTokens} in` : undefined,
    execution.tokens?.outputTokens !== undefined ? `${execution.tokens.outputTokens} out` : undefined,
  ]
    .filter(Boolean)
    .join(' / ');

  const tokensValue: (Node | string)[] = [execution.tokens?.totalTokens !== undefined ? `${execution.tokens.totalTokens} tok` : '—'];
  if (tokenBreakdown) {
    tokensValue.push(el('span', { className: 'aidex-text-muted', text: ` (${tokenBreakdown})` }));
  }

  return el('div', { className: 'aidex-inspector-section' }, [
    el('h3', { text: 'Execution Metadata' }),
    el('ul', {}, [
      detailRow('Duration', execution.durationMs !== undefined ? `${execution.durationMs}ms` : '—'),
      detailRow('Tokens', el('span', {}, tokensValue)),
      detailRow('Cost', execution.totalCostUsd !== undefined ? `$${execution.totalCostUsd.toFixed(4)}` : '—'),
    ]),
  ]);
}

function errorSection(execution: ExecutionRecord): HTMLDivElement | undefined {
  if (!execution.errorCode) return undefined;
  return el('div', { className: 'aidex-inspector-section' }, [
    el('h3', { text: 'Error' }),
    el('span', { text: execution.errorCode, attrs: { 'data-status': 'danger', 'data-testid': 'aidex-execution-inspector-error-code' } }),
  ]);
}

/**
 * Guardrail denials are only ever surfaced here for the ONE inspected
 * execution — unlike Routing (composed below via `AidexRoutingActivityElement`),
 * `AidexGuardrailActivityElement` is a listing of every denied execution
 * and isn't naturally scoped to a single one, so composing it here would
 * show unrelated denials. Reuses the identical stage/code-only visual
 * vocabulary that element already established instead.
 */
function guardrailSection(execution: ExecutionRecord): HTMLDivElement | undefined {
  if (!execution.guardrailDenial) return undefined;
  return el('div', { className: 'aidex-inspector-section' }, [
    el('h3', { text: 'Guardrail' }),
    el('ul', {}, [
      detailRow('Stage', el('span', { text: execution.guardrailDenial.stage.toUpperCase(), attrs: { 'data-status': 'warning' } })),
      detailRow('Code', el('span', { className: 'aidex-mono', text: execution.guardrailDenial.code ?? '—' })),
    ]),
  ]);
}

function emptyState(): HTMLDivElement {
  return el('div', { className: 'aidex-inspector-empty', attrs: { 'data-testid': 'aidex-execution-inspector-empty' } }, [
    el('p', { text: 'No execution selected' }),
    el('p', { text: 'Select "Inspect" on a Recent Executions row to see its detail here.' }),
  ]);
}

/**
 * `<aidex-execution-inspector>` — a detail panel for one execution,
 * rendering only the sections that execution actually has (never an
 * empty box). A new, additive element, presented inline by a host (see
 * `<aidex-control-center>`'s "Executions" section) rather than as an
 * overlay/drawer — it needs no focus trap or Escape handling of its own.
 * `executionId` is a plain settable property (same pattern as
 * `AidexRoutingActivityElement.executionId`); when unset or not found in
 * the current snapshot, an honest empty state is shown.
 *
 * Clicking the always-rendered "Close inspection" button dispatches a
 * bubbling, composed `aidex-close-inspection` CustomEvent (no detail —
 * there is only ever one thing to close), the same "always dispatch, host
 * decides whether to listen" pattern as `aidex-view-routing`/
 * `aidex-inspect-execution`.
 *
 * Routing is rendered by literally composing `AidexRoutingActivityElement`
 * with this execution's id — that element is already scoped to one
 * execution, so this is genuine reuse, not reimplementation; its own
 * "Routing Activity" heading serves as this section's heading, demoted
 * to h3 (`headingLevel = 3`) since it now sits alongside this element's
 * own h3 subsections rather than at the top level `AidexRoutingActivityElement`
 * uses standalone. Guardrail denial data cannot be reused the same way
 * (`AidexGuardrailActivityElement` lists every denied execution, not
 * one) — see `guardrailSection` above.
 *
 * The composed `AidexRoutingActivityElement`'s own Inspect action is
 * explicitly suppressed (`showInspectAction = false`) — this element IS
 * the inspector; a nested Inspect button would incorrectly navigate the
 * user to the Executions section for an execution they're already
 * inspecting (including when this inspector is open in place inside
 * Overview, per Row 14N).
 */
export class AidexExecutionInspectorElement extends AidexElement {
  #executionId?: string;
  readonly #routing = new AidexRoutingActivityElement();

  constructor() {
    super();
    this.#routing.showInspectAction = false;
    this.#routing.headingLevel = 3;
  }

  get executionId(): string | undefined {
    return this.#executionId;
  }

  set executionId(value: string | undefined) {
    this.#executionId = value;
    if (this.controller) {
      this.render(this.controller.getSnapshot());
    }
  }

  protected render(snapshot: AdminSnapshot): void {
    const controller = this.controller;
    if (controller && this.#routing.controller !== controller) {
      this.#routing.controller = controller;
    }

    const execution = this.#executionId
      ? snapshot.executions.find((candidate) => candidate.executionId === this.#executionId)
      : undefined;

    const closeButton = el('button', {
      className: 'aidex-btn',
      text: 'Close inspection',
      attrs: { type: 'button', 'aria-label': 'Close inspection' },
    });
    closeButton.addEventListener('click', () => {
      closeButton.dispatchEvent(new CustomEvent('aidex-close-inspection', { bubbles: true, composed: true }));
    });

    const header = el('div', { className: 'aidex-inspector-header' }, [el('h2', { text: 'Execution Inspector' }), closeButton]);

    if (!execution) {
      this.shadow.replaceChildren(styleSheet(EXTRA_STYLE), header, emptyState());
      return;
    }

    const sections: Node[] = [overviewSection(execution), metadataSection(execution)];
    const error = errorSection(execution);
    if (error) sections.push(error);

    if (execution.routing) {
      this.#routing.executionId = execution.executionId;
      sections.push(this.#routing);
    }

    const guardrail = guardrailSection(execution);
    if (guardrail) sections.push(guardrail);

    this.shadow.replaceChildren(styleSheet(EXTRA_STYLE), header, ...sections);
  }
}

if (!customElements.get('aidex-execution-inspector')) {
  customElements.define('aidex-execution-inspector', AidexExecutionInspectorElement);
}
