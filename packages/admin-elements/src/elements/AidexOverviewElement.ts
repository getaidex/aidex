import type { AdminHealthStatus, AdminSnapshot, ObservabilitySummary } from '@aidex/admin';
import { AidexElement } from '../AidexElement.js';
import { el, styleSheet } from '../dom.js';
import { AidexRecentExecutionsElement } from './AidexRecentExecutionsElement.js';

const EXTRA_STYLE = `
  .aidex-overview-header {
    margin-bottom: var(--aidex-space-6, 32px);
  }
  .aidex-overview-header p {
    color: var(--aidex-text-secondary, #4b515c);
    margin: 0;
  }
  .aidex-metric-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: var(--aidex-space-4, 16px);
    margin-bottom: var(--aidex-space-6, 32px);
  }
  @media (max-width: 900px) {
    .aidex-metric-grid { grid-template-columns: repeat(2, 1fr); }
  }
  @media (max-width: 480px) {
    .aidex-metric-grid { grid-template-columns: 1fr; }
  }
  /* flex + justify-content:space-between + a shared min-height keep every
     card the same height in a row regardless of how long its context text
     runs — the label/value/context rhythm stays aligned across the grid. */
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
  .aidex-metric-value[data-tone='success'] { color: var(--aidex-success, #15803d); }
  .aidex-metric-context {
    color: var(--aidex-text-muted, #7a828e);
    font-size: var(--aidex-font-size-sm, 0.8125rem);
  }
`;

const HEALTH_PRESENTATION: Record<
  AdminHealthStatus,
  { readonly label: string; readonly tone: 'success' | 'warning'; readonly context: string }
> = {
  ok: { label: 'Operational', tone: 'success', context: 'All systems normal.' },
  'ai-disabled': { label: 'AI Disabled', tone: 'warning', context: 'AI execution is globally disabled.' },
  'no-enabled-connections': {
    label: 'No Connections',
    tone: 'warning',
    context: 'No connection is currently enabled.',
  },
};

function metricCard(eyebrow: string, valueNode: HTMLElement, context: string): HTMLDivElement {
  return el('div', { className: 'aidex-surface-elevated aidex-metric-card' }, [
    el('p', { className: 'aidex-eyebrow', text: eyebrow }),
    valueNode,
    el('p', { className: 'aidex-metric-context', text: context }),
  ]);
}

function healthCard(health: AdminHealthStatus): HTMLDivElement {
  const presentation = HEALTH_PRESENTATION[health];
  const badge = el('p', {}, [
    el('span', {
      text: presentation.label,
      attrs: { 'data-status': presentation.tone, 'data-testid': 'aidex-overview-health-value' },
    }),
  ]);
  return metricCard('System Health', badge, presentation.context);
}

function executionsCard(executionCount: number): HTMLDivElement {
  const value = el('p', {
    className: 'aidex-metric-value',
    text: String(executionCount),
    attrs: { 'data-testid': 'aidex-overview-executions-value' },
  });
  return metricCard('Executions', value, 'Recently observed — not lifetime volume');
}

function errorsCard(errorCount: number): HTMLDivElement {
  const value = el('p', {
    className: 'aidex-metric-value',
    text: String(errorCount),
    attrs: {
      'data-testid': 'aidex-overview-errors-value',
      ...(errorCount > 0 ? { 'data-tone': 'danger' } : {}),
    },
  });
  return metricCard('Errors', value, 'In observed executions');
}

function usageCard(observability: ObservabilitySummary): HTMLDivElement {
  const hasUsage = observability.totalTokens !== undefined || observability.totalCostUsd !== undefined;
  const primaryText = hasUsage
    ? observability.totalTokens !== undefined
      ? `${observability.totalTokens.toLocaleString()} tok`
      : '—'
    : '—';
  const contextText = hasUsage
    ? observability.totalCostUsd !== undefined
      ? `$${observability.totalCostUsd.toFixed(4)}`
      : 'No cost data recorded yet'
    : 'No usage recorded yet';

  const value = el('p', {
    className: 'aidex-metric-value',
    text: primaryText,
    attrs: { 'data-testid': 'aidex-overview-usage-value' },
  });
  return metricCard('Usage', value, contextText);
}

/**
 * `<aidex-overview>` — the AI Control Center's first screen: an Overview
 * header, a four-card operational summary (System Health, Executions,
 * Errors, Usage — deliberately not a "Success Rate" headline metric; see
 * the Row 14C audit on why that stays a derived, non-headline number
 * until a future product decision), and Recent Executions. A new,
 * separate composition surface from `<aidex-admin>` (which remains the
 * unchanged, full "everything" dashboard — AI Control/Connections/
 * Providers management stays out of this screen deliberately, per this
 * milestone's scope) — see AidexAdminDashboardElement's own module for
 * that dashboard's continued role.
 *
 * Composes `<aidex-recent-executions>` as a child element, following the
 * same pattern `AidexAdminDashboardElement` already established
 * (build once, propagate `controller` on change, let the child manage
 * its own subscription/re-render).
 */
function buildMetricGrid(snapshot: AdminSnapshot): HTMLDivElement {
  return el(
    'div',
    { className: 'aidex-metric-grid', attrs: { 'data-testid': 'aidex-overview-metric-grid' } },
    [
      healthCard(snapshot.health),
      executionsCard(snapshot.executions.length),
      errorsCard(snapshot.observability.errorCount),
      usageCard(snapshot.observability),
    ]
  );
}

export class AidexOverviewElement extends AidexElement {
  readonly #recentExecutions = new AidexRecentExecutionsElement();
  #built = false;

  protected render(snapshot: AdminSnapshot): void {
    const controller = this.controller;
    if (!controller) {
      this.shadow.replaceChildren();
      this.#built = false;
      return;
    }

    if (!this.#built) {
      const header = el('div', { className: 'aidex-overview-header' }, [
        el('h1', { text: 'AI Control Center' }),
        el('p', { text: "A real-time view of your AI system's current activity and status." }),
      ]);

      this.shadow.replaceChildren(styleSheet(EXTRA_STYLE), header, buildMetricGrid(snapshot), this.#recentExecutions);
      this.#built = true;
    } else {
      // Metric cards depend on the whole snapshot and are cheap to rebuild
      // wholesale on every change — only the grid is replaced (not
      // header/style/child element), so <aidex-recent-executions> stays
      // the same node and its own subscription-driven re-render is
      // undisturbed.
      const grid = this.shadow.querySelector('[data-testid="aidex-overview-metric-grid"]');
      grid?.replaceWith(buildMetricGrid(snapshot));
    }

    if (this.#recentExecutions.controller !== controller) {
      this.#recentExecutions.controller = controller;
    }
  }
}

if (!customElements.get('aidex-overview')) {
  customElements.define('aidex-overview', AidexOverviewElement);
}
