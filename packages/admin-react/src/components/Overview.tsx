import type { ReactNode } from 'react';
import type { AdminController, AdminHealthStatus, ExecutionRecord, ObservabilitySummary } from '@aidex/admin';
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

/**
 * `snapshot.executions` is newest-first (AdminController's own insertion
 * order) — reverse for chronological left-to-right reading, then keep only
 * the most recent 10 with a defined token count. Byte-identical to
 * @aidex/admin-elements' AidexOverviewElement.ts sparklinePoints() —
 * copied as a value, not imported, since admin-react never imports
 * admin-elements.
 */
function sparklinePoints(executions: readonly ExecutionRecord[]): number[] {
  const chronological = [...executions].reverse();
  const withTokens = chronological.map((e) => e.tokens?.totalTokens).filter((t): t is number => t !== undefined);
  return withTokens.slice(-10);
}

/** No fabricated data: below 2 usable points, there is nothing honest to draw. */
function Sparkline({ values }: { values: readonly number[] }) {
  if (values.length < 2) return null;

  const min = Math.min(...values);
  const max = Math.max(...values);
  const width = 64;
  const height = 20;
  const pad = 2;

  const points = values
    .map((v, i) => {
      const x = pad + (i / (values.length - 1)) * (width - pad * 2);
      const y = max === min ? height / 2 : height - pad - ((v - min) / (max - min)) * (height - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg className="aidex-sparkline" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
      <polyline points={points} fill="none" strokeWidth="1.5" />
    </svg>
  );
}

function ExecutionsCard({ executions }: { executions: readonly ExecutionRecord[] }) {
  const points = sparklinePoints(executions);
  return (
    <MetricCard eyebrow="Executions" context="Recently observed — not lifetime volume. Line shows tokens per execution.">
      <p className="aidex-metric-value" data-testid="overview-executions-value">
        {executions.length}
      </p>
      <Sparkline values={points} />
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
        <ExecutionsCard executions={snapshot.executions} />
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
