import type { ReactNode } from 'react';
import type { AdminController, AdminHealthStatus, ObservabilitySummary } from '@aidex/admin';
import { useAdmin } from '../useAdmin.js';
import { RecentExecutions } from './RecentExecutions.js';

export interface OverviewProps {
  controller: AdminController;
  className?: string;
  onViewRouting?: (executionId: string) => void;
  onViewGuardrail?: (executionId: string) => void;
  /** Rendered as an "Inspect" button on every Recent Executions row, only when supplied — same pass-through contract as onViewRouting/onViewGuardrail. */
  onInspectExecution?: (executionId: string) => void;
  /** The currently-inspected execution, if any — forwarded to the embedded Recent Executions table. */
  selectedExecutionId?: string;
}

/** Same three real states as AdminHealthStatus — never a 4th, invented one. */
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

function MetricCard({ eyebrow, children, context }: { eyebrow: string; children: ReactNode; context: string }) {
  return (
    <div className="aidex-card aidex-metric-card">
      <p className="aidex-eyebrow">{eyebrow}</p>
      {children}
      <p className="aidex-metric-context">{context}</p>
    </div>
  );
}

function HealthCard({ health }: { health: AdminHealthStatus }) {
  const presentation = HEALTH_PRESENTATION[health];
  return (
    <MetricCard eyebrow="System Health" context={presentation.context}>
      <p>
        <span data-status={presentation.tone} data-testid="overview-health-value">
          {presentation.label}
        </span>
      </p>
    </MetricCard>
  );
}

function ExecutionsCard({ executionCount }: { executionCount: number }) {
  return (
    <MetricCard eyebrow="Executions" context="Recently observed — not lifetime volume">
      <p className="aidex-metric-value" data-testid="overview-executions-value">
        {executionCount}
      </p>
    </MetricCard>
  );
}

function ErrorsCard({ errorCount }: { errorCount: number }) {
  return (
    <MetricCard eyebrow="Errors" context="In observed executions">
      <p className="aidex-metric-value" data-tone={errorCount > 0 ? 'danger' : undefined} data-testid="overview-errors-value">
        {errorCount}
      </p>
    </MetricCard>
  );
}

function UsageCard({ observability }: { observability: ObservabilitySummary }) {
  const hasUsage = observability.totalTokens !== undefined || observability.totalCostUsd !== undefined;
  const primaryText = hasUsage && observability.totalTokens !== undefined ? `${observability.totalTokens.toLocaleString()} tok` : '—';
  const contextText = !hasUsage
    ? 'No usage recorded yet'
    : observability.totalCostUsd !== undefined
      ? `$${observability.totalCostUsd.toFixed(4)}`
      : 'No cost data recorded yet';

  return (
    <MetricCard eyebrow="Usage" context={contextText}>
      <p className="aidex-metric-value" data-testid="overview-usage-value">
        {primaryText}
      </p>
    </MetricCard>
  );
}

/**
 * React port of `@aidex/admin-elements`' `<aidex-overview>`: an Overview
 * header, the same four operational metric cards (System Health,
 * Executions, Errors, Usage — deliberately not a "Success Rate" headline
 * metric), and Recent Executions. A new, separate component from
 * `AdminOverview` (which stays untouched — a minimal, health-only surface
 * some existing consumer may already depend on); expanding it to this
 * richer screen would be a breaking semantic change, not just a type
 * change, so an additive new component is used instead.
 */
export function Overview({
  controller,
  className,
  onViewRouting,
  onViewGuardrail,
  onInspectExecution,
  selectedExecutionId,
}: OverviewProps) {
  const snapshot = useAdmin(controller);
  const rootClassName = ['aidex-root', className].filter(Boolean).join(' ');

  return (
    <section className={rootClassName} data-testid="overview">
      <div className="aidex-overview-header">
        {/* h2, not h1: ControlCenter owns the shell's single persistent h1 ("AI Control Center" in the topbar) — this heading keeps the same visual size (aidex-h1 class, unchanged) but drops one semantic level so exactly one h1 exists per rendered Control Center state. Unchanged when Overview is used standalone outside ControlCenter, other than the tag itself. */}
        <h2 className="aidex-h1">AI Control Center</h2>
        <p className="aidex-text-secondary">A real-time view of your AI system&rsquo;s current activity and status.</p>
      </div>
      <div className="aidex-metric-grid" data-testid="overview-metric-grid">
        <HealthCard health={snapshot.health} />
        <ExecutionsCard executionCount={snapshot.executions.length} />
        <ErrorsCard errorCount={snapshot.observability.errorCount} />
        <UsageCard observability={snapshot.observability} />
      </div>
      <RecentExecutions
        controller={controller}
        onViewRouting={onViewRouting}
        onViewGuardrail={onViewGuardrail}
        onInspectExecution={onInspectExecution}
        selectedExecutionId={selectedExecutionId}
      />
    </section>
  );
}
