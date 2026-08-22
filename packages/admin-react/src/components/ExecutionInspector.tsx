import type { ReactNode } from 'react';
import type { AdminController, ExecutionRecord } from '@aidex/admin';
import { useAdmin } from '../useAdmin.js';
import { RoutingDetail } from './RoutingDetail.js';

export interface ExecutionInspectorProps {
  controller: AdminController;
  /** The execution to inspect. When unset or not found in the current snapshot, an honest empty state is shown instead. */
  executionId?: string;
  className?: string;
  /** Rendered as a "Close inspection" button, only when supplied. */
  onClose?: () => void;
}

/** Never a 4th, invented state — ExecutionRecord.success is boolean|undefined only. Duplicated from RecentExecutions deliberately — see this package's own established convention of small, self-contained per-component presentation logic. */
function statusTone(execution: ExecutionRecord): 'success' | 'danger' | 'neutral' {
  if (execution.success === undefined) return 'neutral';
  return execution.success ? 'success' : 'danger';
}

function statusText(execution: ExecutionRecord): string {
  if (execution.success === undefined) return '—';
  return execution.success ? 'success' : 'error';
}

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <li className="aidex-feature-row">
      <span className="aidex-text-secondary">{label}</span>
      <span>{children}</span>
    </li>
  );
}

function OverviewSection({ execution }: { execution: ExecutionRecord }) {
  const actual = [execution.actualProvider, execution.actualModel].filter(Boolean).join(' / ');
  const modelDiffers = actual.length > 0 && actual !== execution.requestedModel;

  return (
    <div className="aidex-inspector-section">
      <h3 className="aidex-h3">Overview</h3>
      <ul className="aidex-feature-list">
        <DetailRow label="Execution ID">
          <span className="aidex-mono">{execution.executionId}</span>
        </DetailRow>
        <DetailRow label="Status">
          <span data-status={statusTone(execution)}>{statusText(execution)}</span>
        </DetailRow>
        <DetailRow label="Provider">{execution.provider ?? '—'}</DetailRow>
        <DetailRow label="Requested Model">{execution.requestedModel ?? '—'}</DetailRow>
        {modelDiffers && <DetailRow label="Actual Model">{actual}</DetailRow>}
      </ul>
    </div>
  );
}

function MetadataSection({ execution }: { execution: ExecutionRecord }) {
  const tokenBreakdown = [
    execution.tokens?.inputTokens !== undefined ? `${execution.tokens.inputTokens} in` : undefined,
    execution.tokens?.outputTokens !== undefined ? `${execution.tokens.outputTokens} out` : undefined,
  ]
    .filter(Boolean)
    .join(' / ');

  return (
    <div className="aidex-inspector-section">
      <h3 className="aidex-h3">Execution Metadata</h3>
      <ul className="aidex-feature-list">
        <DetailRow label="Duration">{execution.durationMs !== undefined ? `${execution.durationMs}ms` : '—'}</DetailRow>
        <DetailRow label="Tokens">
          {execution.tokens?.totalTokens !== undefined ? `${execution.tokens.totalTokens} tok` : '—'}
          {tokenBreakdown && <span className="aidex-text-muted"> ({tokenBreakdown})</span>}
        </DetailRow>
        <DetailRow label="Cost">{execution.totalCostUsd !== undefined ? `$${execution.totalCostUsd.toFixed(4)}` : '—'}</DetailRow>
      </ul>
    </div>
  );
}

function ErrorSection({ execution }: { execution: ExecutionRecord }) {
  if (!execution.errorCode) return null;
  return (
    <div className="aidex-inspector-section">
      <h3 className="aidex-h3">Error</h3>
      <span data-status="danger" data-testid="execution-inspector-error-code">
        {execution.errorCode}
      </span>
    </div>
  );
}

/**
 * Guardrail denials are only ever surfaced here for the ONE inspected
 * execution — unlike Routing (below), `GuardrailActivity` is a listing of
 * every denied execution and isn't naturally scoped to a single one, so
 * composing it here would show unrelated denials. Reuses the identical
 * stage/code-only visual vocabulary `GuardrailActivity` already
 * established instead — same fields, same never-render-`.reason`
 * guarantee, without pulling in the whole listing component.
 */
function GuardrailSection({ execution }: { execution: ExecutionRecord }) {
  if (!execution.guardrailDenial) return null;
  return (
    <div className="aidex-inspector-section">
      <h3 className="aidex-h3">Guardrail</h3>
      <ul className="aidex-feature-list">
        <DetailRow label="Stage">
          <span data-status="warning">{execution.guardrailDenial.stage.toUpperCase()}</span>
        </DetailRow>
        <DetailRow label="Code">
          <span className="aidex-mono">{execution.guardrailDenial.code ?? '—'}</span>
        </DetailRow>
      </ul>
    </div>
  );
}

/**
 * React port of `@aidex/admin-elements`' `<aidex-execution-inspector>`: a
 * detail panel for one execution, composing sections for only the data
 * that execution actually has (never an empty box). A new, additive
 * component — presented inline (not an overlay/drawer/portal), so it
 * needs no focus-trap or modal semantics; the caller composes it
 * alongside `RecentExecutions` (see `ControlCenter`'s "Executions"
 * section) and owns the `Close inspection` affordance via `onClose`.
 *
 * Routing is rendered by literally composing `RoutingDetail` with this
 * execution's id — `RoutingDetail` is already scoped to one execution,
 * so this is genuine reuse, not reimplementation; its own "Routing
 * Activity" heading serves as this section's heading, demoted to h3
 * (`headingLevel={3}`) since it now sits alongside this component's own
 * h3 subsections (Overview/Execution Metadata/Error/Guardrail) rather
 * than at the top level `RoutingDetail` uses standalone. Guardrail
 * denial data cannot be reused the same way (`GuardrailActivity` lists
 * every denied execution, not one) — see `GuardrailSection` above for
 * why that one is a small, independently-scoped section instead.
 */
export function ExecutionInspector({ controller, executionId, className, onClose }: ExecutionInspectorProps) {
  const snapshot = useAdmin(controller);
  const rootClassName = ['aidex-root', className].filter(Boolean).join(' ');
  const execution = executionId ? snapshot.executions.find((candidate) => candidate.executionId === executionId) : undefined;

  return (
    <section className={rootClassName} data-testid="execution-inspector">
      <div className="aidex-inspector-header">
        <h2 className="aidex-h2">Execution Inspector</h2>
        {onClose && (
          <button type="button" className="aidex-btn" aria-label="Close inspection" onClick={onClose}>
            Close inspection
          </button>
        )}
      </div>

      {!execution ? (
        <div className="aidex-panel-muted" data-testid="execution-inspector-empty">
          <p>No execution selected</p>
          <p>Select &ldquo;Inspect&rdquo; on a Recent Executions row to see its detail here.</p>
        </div>
      ) : (
        <>
          <OverviewSection execution={execution} />
          <MetadataSection execution={execution} />
          <ErrorSection execution={execution} />
          {execution.routing && (
            <RoutingDetail controller={controller} executionId={execution.executionId} headingLevel={3} />
          )}
          <GuardrailSection execution={execution} />
        </>
      )}
    </section>
  );
}
