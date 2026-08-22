import type { AdminController, ExecutionRecord } from '@aidex/admin';
import { useAdmin } from '../useAdmin.js';

export interface RecentExecutionsProps {
  controller: AdminController;
  className?: string;
  /** Rendered as a "View routing" button on any row with `execution.routing`, only when supplied. */
  onViewRouting?: (executionId: string) => void;
  /** Rendered as a "View guardrail" button on any row with `execution.guardrailDenial`, only when supplied. */
  onViewGuardrail?: (executionId: string) => void;
}

/** Never a 4th, invented state — ExecutionRecord.success is boolean|undefined only. */
function statusTone(execution: ExecutionRecord): 'success' | 'danger' | 'neutral' {
  if (execution.success === undefined) return 'neutral';
  return execution.success ? 'success' : 'danger';
}

function statusText(execution: ExecutionRecord): string {
  if (execution.success === undefined) return '—';
  if (execution.success) return 'success';
  return execution.errorCode ? `error (${execution.errorCode})` : 'error';
}

/**
 * Requested model is always the primary line; actual provider/model only
 * appears as a second, muted line when it genuinely differs from what was
 * requested (e.g. `openrouter/auto` resolving to `anthropic/claude-3-haiku`).
 */
function ModelCell({ execution }: { execution: ExecutionRecord }) {
  const requested = execution.requestedModel ?? '—';
  const actual = [execution.actualProvider, execution.actualModel].filter(Boolean).join(' / ');
  const differs = actual.length > 0 && actual !== requested;

  return (
    <td>
      <div>{requested}</div>
      {differs && <div className="aidex-text-muted">→ {actual}</div>}
    </td>
  );
}

function Signals({
  execution,
  onViewRouting,
  onViewGuardrail,
}: {
  execution: ExecutionRecord;
  onViewRouting?: (executionId: string) => void;
  onViewGuardrail?: (executionId: string) => void;
}) {
  return (
    <>
      {execution.routing && (
        <>
          <span className="aidex-signal" data-status="info">
            Routed
          </span>
          {onViewRouting && (
            <button
              type="button"
              className="aidex-btn aidex-signal"
              aria-label={`View routing for execution ${execution.executionId}`}
              onClick={() => onViewRouting(execution.executionId)}
            >
              View routing
            </button>
          )}
        </>
      )}
      {execution.guardrailDenial && (
        <>
          <span className="aidex-signal" data-status="warning">
            Denied ({execution.guardrailDenial.stage})
          </span>
          {onViewGuardrail && (
            <button
              type="button"
              className="aidex-btn aidex-signal"
              aria-label={`View guardrail denial for execution ${execution.executionId}`}
              onClick={() => onViewGuardrail(execution.executionId)}
            >
              View guardrail
            </button>
          )}
        </>
      )}
    </>
  );
}

/**
 * React port of `@aidex/admin-elements`' `<aidex-recent-executions>`: a
 * presentation of `AdminSnapshot.executions` with semantic status badges
 * and routing/guardrail-denial presence indicators. Unlike the Web
 * Component (which dispatches undirected `aidex-view-routing`/
 * `aidex-view-guardrail` CustomEvents because cross-shadow-DOM wiring to a
 * sibling element was disproportionate for that milestone), this component
 * takes real `onViewRouting`/`onViewGuardrail` callback props — React's
 * prop model makes direct wiring natural rather than disproportionate.
 */
export function RecentExecutions({ controller, className, onViewRouting, onViewGuardrail }: RecentExecutionsProps) {
  const snapshot = useAdmin(controller);
  const rootClassName = ['aidex-root', className].filter(Boolean).join(' ');

  if (snapshot.executions.length === 0) {
    return (
      <section className={rootClassName} data-testid="recent-executions">
        <h2 className="aidex-h2">Recent Executions</h2>
        <div className="aidex-panel-muted" data-testid="recent-executions-empty">
          <p>No executions observed yet</p>
          <p>Your AI activity will appear here when executions begin.</p>
        </div>
      </section>
    );
  }

  return (
    <section className={rootClassName} data-testid="recent-executions">
      <h2 className="aidex-h2">Recent Executions</h2>
      <div className="aidex-table-wrapper">
        <table className="aidex-table" data-testid="recent-executions-table">
          <thead>
            <tr>
              <th scope="col">Execution</th>
              <th scope="col">Model</th>
              <th scope="col">Duration (ms)</th>
              <th scope="col">Tokens / Cost</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {snapshot.executions.map((execution) => {
              const usage = [
                execution.tokens?.totalTokens !== undefined ? `${execution.tokens.totalTokens} tok` : undefined,
                execution.totalCostUsd !== undefined ? `$${execution.totalCostUsd.toFixed(4)}` : undefined,
              ]
                .filter(Boolean)
                .join(' · ');

              return (
                <tr key={execution.executionId} data-testid={`recent-executions-row-${execution.executionId}`}>
                  <td>
                    <span className="aidex-mono">{execution.executionId}</span>
                  </td>
                  <ModelCell execution={execution} />
                  <td>{execution.durationMs?.toString() ?? '—'}</td>
                  <td>{usage || '—'}</td>
                  <td>
                    <span data-status={statusTone(execution)}>{statusText(execution)}</span>
                    <Signals execution={execution} onViewRouting={onViewRouting} onViewGuardrail={onViewGuardrail} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
