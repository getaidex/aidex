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
  /* Replicates baseStyle's bare h1 rule exactly (font-size/weight/line-height/
     margin/color) — required only because the header's own heading is now an
     h2 (Row 14N: ControlCenter owns the shell's single persistent h1, so this
     one had to drop a semantic level), and an unstyled bare h2 would render
     visibly smaller than the h1 it replaced. No visual change, no new token. */
  .aidex-overview-header h2 {
    font-size: calc(var(--aidex-font-size-lg, 1rem) * 1.75);
    font-weight: 600;
    line-height: 1.25;
    margin: 0 0 var(--aidex-space-3, 12px);
    color: var(--aidex-text, #16181d);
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

  /** Forwarded straight to the embedded `<aidex-recent-executions>` — same settable-property pattern as `AidexRoutingActivityElement.executionId`. A host (e.g. `<aidex-control-center>`) pushes the shared selection down; the "Inspect" button's own `aidex-inspect-execution` CustomEvent already bubbles out of this element's shadow root unaided (composed:true), so no new event-dispatching code is needed here. */
  get selectedExecutionId(): string | undefined {
    return this.#recentExecutions.selectedExecutionId;
  }

  set selectedExecutionId(value: string | undefined) {
    this.#recentExecutions.selectedExecutionId = value;
  }

  protected render(snapshot: AdminSnapshot): void {
    const controller = this.controller;
    if (!controller) {
      this.shadow.replaceChildren();
      this.#built = false;
      return;
    }

    if (!this.#built) {
      const header = el('div', { className: 'aidex-overview-header' }, [
        // h2, not h1: <aidex-control-center> owns the shell's single
        // persistent h1 ("AI Control Center" in the topbar) — this heading
        // keeps the same visual size (see EXTRA_STYLE's h2 override above)
        // but drops one semantic level so exactly one h1 exists per
        // rendered Control Center state. Unchanged when this element is
        // used standalone outside <aidex-control-center>, other than the
        // tag itself.
        el('h2', { text: 'AI Control Center' }),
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
