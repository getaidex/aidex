import type { AdminController, AdminSnapshot } from '@aidex/admin';
import { useAdmin } from '../useAdmin.js';

export interface ObservabilityPanelProps {
  controller: AdminController;
  className?: string;
}

function MetricCard({ eyebrow, value, context, testId, tone }: { eyebrow: string; value: string; context: string; testId: string; tone?: 'danger' }) {
  return (
    <div className="aidex-card aidex-metric-card">
      <p className="aidex-eyebrow">{eyebrow}</p>
      <p className="aidex-metric-value" data-tone={tone} data-testid={testId}>
        {value}
      </p>
      <p className="aidex-metric-context">{context}</p>
    </div>
  );
}

/**
 * React port of `@aidex/admin-elements`' `<aidex-observability-panel>`: an
 * operational summary of `AdminSnapshot.observability` plus
 * `snapshot.executions.length` (a real, already-existing field, not
 * invented for this panel — the same bounded count `Overview`'s
 * Executions card already shows). A new, additive component —
 * `ObservabilitySummary` (the compact summary line) remains unchanged and
 * still exported/usable standalone.
 *
 * Deliberately does not include latency percentiles, historical charts,
 * success-rate claims, cost-by-provider breakdowns, or any trend/
 * comparison wording — none of that is represented in `AdminSnapshot`
 * today, and no data here is fabricated to imply it.
 */
export function ObservabilityPanel({ controller, className }: ObservabilityPanelProps) {
  const snapshot: AdminSnapshot = useAdmin(controller);
  const { observability } = snapshot;
  const rootClassName = ['aidex-root', className].filter(Boolean).join(' ');

  return (
    <section className={rootClassName} data-testid="observability-panel">
      <h2 className="aidex-h2">Observability</h2>
      <div className="aidex-metric-grid" data-testid="observability-panel-metric-grid">
        <MetricCard
          eyebrow="Observed Executions"
          value={String(snapshot.executions.length)}
          context="Recently observed — not lifetime volume"
          testId="observability-panel-executions-value"
        />
        <MetricCard
          eyebrow="Errors"
          value={String(observability.errorCount)}
          context="Across observed activity"
          testId="observability-panel-errors-value"
          tone={observability.errorCount > 0 ? 'danger' : undefined}
        />
        <MetricCard
          eyebrow="Total Tokens"
          value={observability.totalTokens !== undefined ? observability.totalTokens.toLocaleString() : '—'}
          context={observability.totalTokens !== undefined ? 'Across observed activity' : 'No token usage recorded yet'}
          testId="observability-panel-tokens-value"
        />
        <MetricCard
          eyebrow="Total Cost (USD)"
          value={observability.totalCostUsd !== undefined ? `$${observability.totalCostUsd.toFixed(4)}` : '—'}
          context={observability.totalCostUsd !== undefined ? 'Across observed activity' : 'No cost data recorded yet'}
          testId="observability-panel-cost-value"
        />
        <MetricCard
          eyebrow="Last Activity"
          value={observability.lastEventAt ?? '—'}
          context={observability.lastEventAt !== undefined ? 'Most recent event Admin observed' : 'No activity observed yet'}
          testId="observability-panel-last-activity-value"
        />
      </div>
    </section>
  );
}
