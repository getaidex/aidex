import type { AdminController, ExecutionRecord } from '@aidex/admin';
import { useAdmin } from '../useAdmin.js';
import { Icon } from '../icons.js';
import type { IconName } from '../icons.js';

export interface RecentExecutionsProps {
  controller: AdminController;
  className?: string;
  /** Rendered as a "View routing" button on any row with `execution.routing`, only when supplied. */
  onViewRouting?: (executionId: string) => void;
  /** Rendered as a "View guardrail" button on any row with `execution.guardrailDenial`, only when supplied. */
  onViewGuardrail?: (executionId: string) => void;
  /** Rendered as an "Inspect" button on every row, only when supplied — the entry point into ExecutionInspector. */
  onInspectExecution?: (executionId: string) => void;
  /** The currently-inspected execution, if any — marks its row with `aria-selected` plus an accent treatment and switches its Inspect button's label to "Inspecting" (a text cue, not color-only). */
  selectedExecutionId?: string;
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

function statusIconName(tone: 'success' | 'danger' | 'neutral'): IconName | undefined {
  if (tone === 'success') return 'check';
  if (tone === 'danger') return 'x';
  return undefined;
}

function StatusBadge({ execution }: { execution: ExecutionRecord }) {
  const tone = statusTone(execution);
  const iconName = statusIconName(tone);
  return (
    <span data-status={tone} className={iconName ? 'aidex-signal-icon' : undefined}>
      {iconName && <Icon name={iconName} />}
      {statusText(execution)}
    </span>
  );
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

function InspectButton({
  execution,
  isSelected,
  onInspectExecution,
}: {
  execution: ExecutionRecord;
  isSelected: boolean;
  onInspectExecution?: (executionId: string) => void;
}) {
  if (!onInspectExecution) return null;
  return (
    <button
      type="button"
      className="aidex-btn aidex-signal"
      aria-label={`${isSelected ? 'Inspecting' : 'Inspect'} execution ${execution.executionId}`}
      aria-pressed={isSelected}
      onClick={() => onInspectExecution(execution.executionId)}
    >
      {isSelected ? 'Inspecting' : 'Inspect'}
    </button>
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
          <span className="aidex-signal aidex-signal-icon" data-status="info">
            <Icon name="check" />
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
          <span className="aidex-signal aidex-signal-icon" data-status="warning">
            <Icon name="x" />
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
 *
 * `onInspectExecution`/`selectedExecutionId` (Row 14L) follow the same
 * pattern for the "Inspect" action — a row's Inspect button is rendered
 * only when a callback is supplied, and `selectedExecutionId` marks the
 * currently-inspected row via `aria-selected` plus its button relabeling
 * to "Inspecting" (a text cue, never color alone). This component has no
 * opinion on what "inspecting" means — the caller (e.g. `ControlCenter`)
 * owns the selection state and decides whether/how to render
 * `ExecutionInspector` alongside it.
 */
export function RecentExecutions({
  controller,
  className,
  onViewRouting,
  onViewGuardrail,
  onInspectExecution,
  selectedExecutionId,
}: RecentExecutionsProps) {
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

              const isSelected = execution.executionId === selectedExecutionId;

              return (
                <tr
                  key={execution.executionId}
                  data-testid={`recent-executions-row-${execution.executionId}`}
                  aria-selected={isSelected}
                >
                  <td>
                    <span className="aidex-mono">{execution.executionId}</span>
                  </td>
                  <ModelCell execution={execution} />
                  <td>{execution.durationMs?.toString() ?? '—'}</td>
                  <td>{usage || '—'}</td>
                  <td>
                    <StatusBadge execution={execution} />
                    <Signals execution={execution} onViewRouting={onViewRouting} onViewGuardrail={onViewGuardrail} />
                    <InspectButton execution={execution} isSelected={isSelected} onInspectExecution={onInspectExecution} />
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
