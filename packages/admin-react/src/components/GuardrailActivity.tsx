import type { AdminController, ExecutionRecord } from '@aidex/admin';
import { useAdmin } from '../useAdmin.js';
import { Icon } from '../icons.js';

export interface GuardrailActivityProps {
  controller: AdminController;
  className?: string;
  /** Rendered as an "Inspect" button on every row, only when supplied. */
  onInspectExecution?: (executionId: string) => void;
}

type DeniedExecution = ExecutionRecord & { readonly guardrailDenial: NonNullable<ExecutionRecord['guardrailDenial']> };

function isDenied(execution: ExecutionRecord): execution is DeniedExecution {
  return execution.guardrailDenial !== undefined;
}

/**
 * React port of `@aidex/admin-elements`' `<aidex-guardrail-activity>`:
 * every observed execution with a `guardrailDenial`, filtered directly
 * from `snapshot.executions` — no separate backend collection. Renders
 * only `guardrailDenial.stage`/`.code` plus the execution id.
 * `AdminGuardrailDenial` has no `.reason` field at all — the backend
 * intentionally excludes the free-form guardrail reason for security, and
 * this component preserves that boundary structurally (nothing to
 * accidentally render, not a redaction pass).
 *
 * `onInspectExecution` (Row 14Q) is rendered as a per-row "Inspect"
 * button, only when supplied — same pass-through-callback contract as
 * `RecentExecutions`. Transports only `execution.executionId`, nothing
 * else; the caller (`ControlCenter`) decides what "inspect" means.
 */
export function GuardrailActivity({ controller, className, onInspectExecution }: GuardrailActivityProps) {
  const snapshot = useAdmin(controller);
  const rootClassName = ['aidex-root', className].filter(Boolean).join(' ');
  const denied = snapshot.executions.filter(isDenied);

  if (denied.length === 0) {
    return (
      <section className={rootClassName} data-testid="guardrail-activity">
        <h2 className="aidex-h2">Guardrail Activity</h2>
        <div className="aidex-panel-muted" data-testid="guardrail-activity-empty">
          <p>No guardrail denials observed</p>
          <p>Requests are passing guardrail checks.</p>
        </div>
      </section>
    );
  }

  return (
    <section className={rootClassName} data-testid="guardrail-activity">
      <h2 className="aidex-h2">Guardrail Activity</h2>
      <p className="aidex-guardrail-summary" data-testid="guardrail-activity-summary">
        {denied.length} denial{denied.length === 1 ? '' : 's'} observed
      </p>
      <div className="aidex-table-wrapper">
        <table className="aidex-table" data-testid="guardrail-activity-table">
          <thead>
            <tr>
              <th scope="col">Execution</th>
              <th scope="col">Stage</th>
              <th scope="col">Code</th>
            </tr>
          </thead>
          <tbody>
            {denied.map((execution) => (
              <tr key={execution.executionId} data-testid={`guardrail-activity-row-${execution.executionId}`}>
                <td>
                  <span className="aidex-mono">{execution.executionId}</span>
                  {onInspectExecution && (
                    <button
                      type="button"
                      className="aidex-btn aidex-signal"
                      aria-label={`Inspect execution ${execution.executionId}`}
                      onClick={() => onInspectExecution(execution.executionId)}
                    >
                      Inspect
                    </button>
                  )}
                </td>
                <td>
                  <span data-status="warning" className="aidex-signal-icon">
                    <Icon name="x" />
                    {execution.guardrailDenial.stage.toUpperCase()}
                  </span>
                </td>
                <td>
                  <span className="aidex-mono">{execution.guardrailDenial.code ?? '—'}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
