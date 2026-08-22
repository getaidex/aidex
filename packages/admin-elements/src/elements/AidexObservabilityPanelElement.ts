import type { AdminSnapshot, ObservabilitySummary } from '@aidex/admin';
import { AidexElement } from '../AidexElement.js';
import { el, styleSheet } from '../dom.js';

const EXTRA_STYLE = `
  .aidex-metric-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: var(--aidex-space-4, 16px);
  }
  @media (max-width: 900px) {
    .aidex-metric-grid { grid-template-columns: repeat(2, 1fr); }
  }
  @media (max-width: 480px) {
    .aidex-metric-grid { grid-template-columns: 1fr; }
  }
  /* Same rhythm as <aidex-overview>'s identical metric card — see that
     element's own comment for why. */
  .aidex-metric-card {
    margin: 0;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    min-height: 128px;
  }
  .aidex-metric-card p { margin: 0; }
  .aidex-metric-value {
    font-size: calc(var(--aidex-font-size-lg, 1rem) * 2);
    font-weight: 700;
    line-height: 1.2;
    margin: var(--aidex-space-1, 4px) 0;
  }
  .aidex-metric-value[data-tone='danger'] { color: var(--aidex-danger, #b91c1c); }
  .aidex-metric-context {
    color: var(--aidex-text-muted, #7a828e);
    font-size: var(--aidex-font-size-sm, 0.8125rem);
  }
`;

function metricCard(eyebrow: string, valueNode: HTMLElement, context: string): HTMLDivElement {
  return el('div', { className: 'aidex-surface-elevated aidex-metric-card' }, [
    el('p', { className: 'aidex-eyebrow', text: eyebrow }),
    valueNode,
    el('p', { className: 'aidex-metric-context', text: context }),
  ]);
}

/**
 * `snapshot.executions.length` — genuinely bounded to `AdminController`'s
 * tracked window (see `AdminSnapshot.executions`'s own doc comment), so
 * this is labeled honestly, matching `AidexOverviewElement`'s identical
 * card exactly — never "lifetime"/"total" volume.
 */
function executionsCard(executionCount: number): HTMLDivElement {
  const value = el('p', {
    className: 'aidex-metric-value',
    text: String(executionCount),
    attrs: { 'data-testid': 'aidex-observability-panel-executions-value' },
  });
  return metricCard('Observed Executions', value, 'Recently observed — not lifetime volume');
}

/** `errorCount`/`totalTokens`/`totalCostUsd` reduce over the entire (unbounded) ObservabilityBus timeline — real cumulative counters, not a windowed sample; worded plainly, matching the already-shipped `<aidex-observability>`'s own labels, never "lifetime" (in-memory only, resets on process restart) and never a fabricated rate/percentage. */
function errorsCard(errorCount: number): HTMLDivElement {
  const value = el('p', {
    className: 'aidex-metric-value',
    text: String(errorCount),
    attrs: {
      'data-testid': 'aidex-observability-panel-errors-value',
      ...(errorCount > 0 ? { 'data-tone': 'danger' } : {}),
    },
  });
  return metricCard('Errors', value, 'Across observed activity');
}

function tokensCard(observability: ObservabilitySummary): HTMLDivElement {
  const { totalTokens } = observability;
  const value = el('p', {
    className: 'aidex-metric-value',
    text: totalTokens !== undefined ? totalTokens.toLocaleString() : '—',
    attrs: { 'data-testid': 'aidex-observability-panel-tokens-value' },
  });
  return metricCard('Total Tokens', value, totalTokens !== undefined ? 'Across observed activity' : 'No token usage recorded yet');
}

function costCard(observability: ObservabilitySummary): HTMLDivElement {
  const { totalCostUsd } = observability;
  const value = el('p', {
    className: 'aidex-metric-value',
    text: totalCostUsd !== undefined ? `$${totalCostUsd.toFixed(4)}` : '—',
    attrs: { 'data-testid': 'aidex-observability-panel-cost-value' },
  });
  return metricCard('Total Cost (USD)', value, totalCostUsd !== undefined ? 'Across observed activity' : 'No cost data recorded yet');
}

/** `lastEventAt` is wall-clock time Admin itself last observed an event — not the event's own timestamp (ObservabilityBus events carry none). Rendered verbatim, never reformatted into a relative "X minutes ago" (which this data doesn't reliably support once the process has been running a while). */
function lastActivityCard(observability: ObservabilitySummary): HTMLDivElement {
  const { lastEventAt } = observability;
  const value = el('p', {
    className: 'aidex-metric-value',
    text: lastEventAt ?? '—',
    attrs: { 'data-testid': 'aidex-observability-panel-last-activity-value' },
  });
  return metricCard('Last Activity', value, lastEventAt !== undefined ? 'Most recent event Admin observed' : 'No activity observed yet');
}

/**
 * `<aidex-observability-panel>` — the Control Center's operational summary
 * of `AdminSnapshot.observability` plus `snapshot.executions.length` (a
 * real, already-existing field, not invented for this panel — the same
 * bounded count `<aidex-overview>`'s Executions card already shows). A
 * new, additive element — `<aidex-observability>` (the compact summary
 * line) remains unchanged and still exported/usable standalone.
 *
 * Deliberately does not include latency percentiles, historical charts,
 * success-rate claims, cost-by-provider breakdowns, or any trend/
 * comparison wording — none of that is represented in `AdminSnapshot`
 * today, and no data here is fabricated to imply it.
 */
export class AidexObservabilityPanelElement extends AidexElement {
  protected render(snapshot: AdminSnapshot): void {
    const grid = el(
      'div',
      { className: 'aidex-metric-grid', attrs: { 'data-testid': 'aidex-observability-panel-metric-grid' } },
      [
        executionsCard(snapshot.executions.length),
        errorsCard(snapshot.observability.errorCount),
        tokensCard(snapshot.observability),
        costCard(snapshot.observability),
        lastActivityCard(snapshot.observability),
      ]
    );

    this.shadow.replaceChildren(styleSheet(EXTRA_STYLE), el('h2', { text: 'Observability' }), grid);
  }
}

if (!customElements.get('aidex-observability-panel')) {
  customElements.define('aidex-observability-panel', AidexObservabilityPanelElement);
}
