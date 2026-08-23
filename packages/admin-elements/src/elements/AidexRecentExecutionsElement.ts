import type { AdminSnapshot, ExecutionRecord } from '@aidex/admin';
import { AidexElement } from '../AidexElement.js';
import { el, styleSheet } from '../dom.js';
import { icon } from '../icons.js';

const EXTRA_STYLE = `
  .aidex-recent-executions-empty {
    padding: var(--aidex-space-5, 24px);
    text-align: center;
    color: var(--aidex-text-muted, #7a828e);
    background: var(--aidex-surface-muted, #f1f2f5);
    border-radius: var(--aidex-radius-md, 8px);
  }
  .aidex-recent-executions-empty p:first-child {
    color: var(--aidex-text-secondary, #4b515c);
    font-weight: 500;
    margin-bottom: var(--aidex-space-1, 4px);
  }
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

/** `describeStatus()`'s data-status target — never a 4th, invented state; AdminSnapshot's ExecutionRecord.success is boolean|undefined only. */
function statusTone(execution: ExecutionRecord): 'success' | 'danger' | 'neutral' {
  if (execution.success === undefined) return 'neutral';
  return execution.success ? 'success' : 'danger';
}

function statusText(execution: ExecutionRecord): string {
  if (execution.success === undefined) return '—';
  if (execution.success) return 'success';
  return execution.errorCode ? `error (${execution.errorCode})` : 'error';
}

/** success → check icon, danger → x icon, neutral → no icon (nothing meaningful to signal). */
function statusSpan(execution: ExecutionRecord): ReturnType<typeof el> {
  const tone = statusTone(execution);
  const text = statusText(execution);
  if (tone === 'success') {
    return el('span', { className: 'aidex-signal-icon', attrs: { 'data-status': tone } }, [icon('check'), document.createTextNode(text)]);
  }
  if (tone === 'danger') {
    return el('span', { className: 'aidex-signal-icon', attrs: { 'data-status': tone } }, [icon('x'), document.createTextNode(text)]);
  }
  return el('span', { text, attrs: { 'data-status': tone } });
}

/**
 * Small presence indicators — a badge stating the fact ("Routed"/
 * "Denied (<stage>)", the latter using only `guardrailDenial.stage`,
 * never `.reason`), plus a compact "View" button that dispatches a
 * bubbling, composed CustomEvent carrying the executionId. Deliberately
 * NOT wired directly to `<aidex-routing-activity>`/
 * `<aidex-guardrail-activity>` here — see this module's own doc comment
 * for why.
 */
/** Dispatched on the clicked button itself — `composed: true` already crosses the shadow boundary regardless of which node originates it, so no reference back to the host element is needed. */
function viewButton(
  type: 'aidex-view-routing' | 'aidex-view-guardrail',
  text: string,
  ariaLabel: string,
  executionId: string
): HTMLButtonElement {
  const button = el('button', { className: 'aidex-signal', text, attrs: { 'aria-label': ariaLabel } });
  button.addEventListener('click', () => {
    button.dispatchEvent(new CustomEvent(type, { detail: { executionId }, bubbles: true, composed: true }));
  });
  return button;
}

/**
 * "Inspect"/"Inspecting" — same dispatch mechanism as `viewButton`, always
 * rendered (the Web Component has no equivalent of React's "only render
 * when a callback is supplied," since any number of listeners, or none,
 * may be attached). `aria-pressed` plus the label swap communicate the
 * selected state as text, not color alone; the row itself also carries
 * `aria-selected` (see `row()` below).
 */
function inspectButton(executionId: string, isSelected: boolean): HTMLButtonElement {
  const button = el('button', {
    className: 'aidex-signal',
    text: isSelected ? 'Inspecting' : 'Inspect',
    attrs: {
      'aria-label': `${isSelected ? 'Inspecting' : 'Inspect'} execution ${executionId}`,
      'aria-pressed': String(isSelected),
    },
  });
  button.addEventListener('click', () => {
    button.dispatchEvent(new CustomEvent('aidex-inspect-execution', { detail: { executionId }, bubbles: true, composed: true }));
  });
  return button;
}

function signals(execution: ExecutionRecord): ReturnType<typeof el>[] {
  const badges: ReturnType<typeof el>[] = [];
  if (execution.routing) {
    badges.push(
      el('span', { className: 'aidex-signal aidex-signal-icon', attrs: { 'data-status': 'info' } }, [
        icon('check'),
        document.createTextNode('Routed'),
      ]),
      viewButton(
        'aidex-view-routing',
        'View routing',
        `View routing for execution ${execution.executionId}`,
        execution.executionId
      )
    );
  }
  if (execution.guardrailDenial) {
    badges.push(
      el('span', { className: 'aidex-signal aidex-signal-icon', attrs: { 'data-status': 'warning' } }, [
        icon('x'),
        document.createTextNode(`Denied (${execution.guardrailDenial.stage})`),
      ]),
      viewButton(
        'aidex-view-guardrail',
        'View guardrail',
        `View guardrail denial for execution ${execution.executionId}`,
        execution.executionId
      )
    );
  }
  return badges;
}

/**
 * Requested model is always the primary line. Actual provider/model only
 * gets a second, muted line when it genuinely differs from what was
 * requested (e.g. an OpenRouter `openrouter/auto` request actually
 * resolving to `anthropic/claude-3-haiku`) — matching "actual model where
 * different" rather than always showing both regardless of whether they
 * match.
 */
function modelCell(execution: ExecutionRecord): HTMLTableCellElement {
  const requested = execution.requestedModel ?? '—';
  const actual = [execution.actualProvider, execution.actualModel].filter(Boolean).join(' / ');
  const differs = actual.length > 0 && actual !== requested && actual !== execution.requestedModel;

  const children: (Node | string)[] = [el('div', { text: requested })];
  if (differs) {
    children.push(el('div', { className: 'aidex-text-muted', text: `→ ${actual}` }));
  }
  return el('td', {}, children);
}

function emptyState(): HTMLDivElement {
  return el('div', { className: 'aidex-recent-executions-empty' }, [
    el('p', { text: 'No executions observed yet' }),
    el('p', { text: 'Your AI activity will appear here when executions begin.' }),
  ]);
}

/**
 * `<aidex-recent-executions>` — a polished presentation of
 * `AdminSnapshot.executions` (the same bounded, real data
 * `<aidex-executions>` already renders), with semantic status badges and
 * small routing/guardrail-denial presence indicators. A new element
 * rather than an extension of the existing `<aidex-executions>` (kept
 * unchanged, still exported, still usable standalone) — see that
 * element's own module for the compatibility note.
 *
 * A row with `.routing`/`.guardrailDenial` present also gets a compact
 * "View routing"/"View guardrail" button. Clicking it dispatches a
 * bubbling, composed `CustomEvent` (`'aidex-view-routing'` /
 * `'aidex-view-guardrail'`, `detail: { executionId }`) rather than being
 * wired directly to `<aidex-routing-activity>`/`<aidex-guardrail-activity>`
 * — those are separate, independently-addressable elements (Row 14E.3),
 * and coupling this element to them directly would mean either this
 * element reaching into a sibling's DOM or a shared parent taking on
 * router-like responsibility, both disproportionate to what this
 * milestone's scope calls for. A host application (or a future dashboard-
 * composition milestone) listens for the event and sets
 * `routingActivityElement.executionId = event.detail.executionId`.
 *
 * Every row also gets an "Inspect"/"Inspecting" button (Row 14L),
 * dispatching a bubbling, composed `aidex-inspect-execution` CustomEvent
 * (`detail: { executionId }`) — the entry point into
 * `<aidex-execution-inspector>`, following the identical event pattern as
 * `aidex-view-routing`/`aidex-view-guardrail` above. `selectedExecutionId`
 * is a plain settable property (same pattern as
 * `AidexRoutingActivityElement.executionId`) that marks the matching
 * row's `aria-selected` state and relabels its button, without this
 * element needing any awareness of what "inspecting" means to its host.
 */
export class AidexRecentExecutionsElement extends AidexElement {
  #selectedExecutionId?: string;

  get selectedExecutionId(): string | undefined {
    return this.#selectedExecutionId;
  }

  /** Same settable-property pattern as `AidexRoutingActivityElement.executionId` — marks a row's selected state without this element needing to know what "selected" means to its host. */
  set selectedExecutionId(value: string | undefined) {
    this.#selectedExecutionId = value;
    if (this.controller) {
      this.render(this.controller.getSnapshot());
    }
  }

  protected render(snapshot: AdminSnapshot): void {
    const heading = el('h2', { text: 'Recent Executions' });

    if (snapshot.executions.length === 0) {
      this.shadow.replaceChildren(styleSheet(EXTRA_STYLE), heading, emptyState());
      return;
    }

    const header = el('tr', {}, [
      el('th', { text: 'Execution', attrs: { scope: 'col' } }),
      el('th', { text: 'Model', attrs: { scope: 'col' } }),
      el('th', { text: 'Duration (ms)', attrs: { scope: 'col' } }),
      el('th', { text: 'Tokens / Cost', attrs: { scope: 'col' } }),
      el('th', { text: 'Status', attrs: { scope: 'col' } }),
    ]);

    const rows = snapshot.executions.map((execution) => {
      const usage = [
        execution.tokens?.totalTokens !== undefined ? `${execution.tokens.totalTokens} tok` : undefined,
        execution.totalCostUsd !== undefined ? `$${execution.totalCostUsd.toFixed(4)}` : undefined,
      ]
        .filter(Boolean)
        .join(' · ');

      const isSelected = execution.executionId === this.#selectedExecutionId;

      return el(
        'tr',
        {
          attrs: {
            'data-testid': `aidex-recent-executions-row-${execution.executionId}`,
            'aria-selected': String(isSelected),
          },
        },
        [
          el('td', {}, [el('span', { className: 'aidex-mono', text: execution.executionId })]),
          modelCell(execution),
          el('td', { text: execution.durationMs?.toString() ?? '—' }),
          el('td', { text: usage || '—' }),
          el('td', {}, [
            statusSpan(execution),
            ...signals(execution),
            inspectButton(execution.executionId, isSelected),
          ]),
        ]
      );
    });

    const table = el('table', { attrs: { 'data-testid': 'aidex-recent-executions-table' } }, [
      el('thead', {}, [header]),
      el('tbody', {}, rows),
    ]);
    const tableWrapper = el('div', { className: 'aidex-table-wrapper' }, [table]);

    this.shadow.replaceChildren(styleSheet(EXTRA_STYLE), heading, tableWrapper);
  }
}

if (!customElements.get('aidex-recent-executions')) {
  customElements.define('aidex-recent-executions', AidexRecentExecutionsElement);
}
