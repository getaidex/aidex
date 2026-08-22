import type { AdminAttemptRecord, AdminController, AttemptOutcome, RoutingCandidateInfo } from '@aidex/admin';
import { useAdmin } from '../useAdmin.js';

export interface RoutingDetailProps {
  controller: AdminController;
  /** The execution to show routing for. Left unset, defaults to the most recently observed execution with routing data — never reconstructed/inferred from provider fields. */
  executionId?: string;
  className?: string;
  /** Rendered as an "Inspect" button for the currently-shown execution, only when supplied. */
  onInspectExecution?: (executionId: string) => void;
}

/** Every real AttemptOutcome value, mapped to semantic tone — never a 5th invented state. */
const OUTCOME_TONE: Record<AttemptOutcome, 'success' | 'warning' | 'danger'> = {
  success: 'success',
  retry: 'warning',
  fallback: 'warning',
  exhausted: 'danger',
};

function candidateLabel(candidate: RoutingCandidateInfo): string {
  return `${candidate.providerType} / ${candidate.modelId}`;
}

function AttemptRow({ attempt, position }: { attempt: AdminAttemptRecord; position: number }) {
  return (
    <li className="aidex-attempt-row">
      <span className="aidex-attempt-position">{position}.</span>
      <span className="aidex-candidate-chip">{candidateLabel(attempt.candidate)}</span>
      <span data-status={OUTCOME_TONE[attempt.outcome]}>{attempt.outcome}</span>
      <span className="aidex-text-muted">{attempt.durationMs}ms</span>
      {attempt.attempt !== undefined && <span className="aidex-text-muted">try {attempt.attempt}</span>}
      {attempt.retryable !== undefined && (
        <span className="aidex-text-muted">{attempt.retryable ? 'retryable' : 'not retryable'}</span>
      )}
      {attempt.errorType !== undefined && <span className="aidex-mono aidex-text-muted">{attempt.errorType}</span>}
    </li>
  );
}

/**
 * React port of `@aidex/admin-elements`' `<aidex-routing-activity>`: one
 * execution's Gateway routing decision — candidates considered, the
 * ordered attempt sequence, and which candidate (if any) was ultimately
 * selected. Reads only `ExecutionRecord.routing`; every field is named
 * explicitly, never `JSON.stringify`'d.
 *
 * `executionId` is a plain optional prop rather than the Web Component's
 * mutable settable property + manual render() — React re-renders
 * naturally on prop change. Left unset, defaults to the same honest
 * behavior as the Web Component: the most recently observed execution
 * that actually has `.routing` data.
 *
 * `onInspectExecution` (Row 14Q) is rendered as a single "Inspect"
 * button for the one execution currently shown here — unlike
 * `RecentExecutions`/`GuardrailActivity`, this component only ever
 * displays one execution's routing detail at a time, so there is only
 * ever one thing to inspect. The caller (`ControlCenter`) decides what
 * "inspect" means; this component only reports which real executionId
 * was actually being shown when the action was taken.
 */
export function RoutingDetail({ controller, executionId, className, onInspectExecution }: RoutingDetailProps) {
  const snapshot = useAdmin(controller);
  const rootClassName = ['aidex-root', className].filter(Boolean).join(' ');

  const target = executionId
    ? snapshot.executions.find((execution) => execution.executionId === executionId)
    : snapshot.executions.find((execution) => execution.routing !== undefined);

  if (!target?.routing) {
    const reason = executionId
      ? 'The selected execution has no Gateway routing data.'
      : 'No observed execution has gone through Gateway routing yet.';
    return (
      <section className={rootClassName} data-testid="routing-detail">
        <h2 className="aidex-h2">Routing Activity</h2>
        <div className="aidex-panel-muted" data-testid="routing-detail-empty">
          <p>No routing activity</p>
          <p>{reason}</p>
        </div>
      </section>
    );
  }

  const routing = target.routing;

  return (
    <section className={rootClassName} data-testid="routing-detail">
      <div className="aidex-inspector-header">
        <h2 className="aidex-h2">Routing Activity</h2>
        {onInspectExecution && (
          <button
            type="button"
            className="aidex-btn"
            aria-label={`Inspect execution ${target.executionId}`}
            onClick={() => onInspectExecution(target.executionId)}
          >
            Inspect
          </button>
        )}
      </div>

      <div className="aidex-routing-section">
        <h3 className="aidex-h3">Candidates considered</h3>
        <div className="aidex-candidate-list" data-testid="routing-detail-candidates">
          {routing.candidatesConsidered.map((candidate, i) => (
            <span key={i} className="aidex-candidate-chip" data-testid={`routing-detail-candidate-${i}`}>
              {candidateLabel(candidate)}
            </span>
          ))}
        </div>
      </div>

      <div className="aidex-routing-section">
        <h3 className="aidex-h3">Attempts</h3>
        <ol className="aidex-attempt-list" data-testid="routing-detail-attempts">
          {routing.attempts.map((attempt, i) => (
            <AttemptRow key={i} attempt={attempt} position={i + 1} />
          ))}
        </ol>
      </div>

      <div className="aidex-routing-section">
        <h3 className="aidex-h3">Selected</h3>
        {routing.selected ? (
          <span className="aidex-candidate-chip" data-testid="routing-detail-selected">
            {candidateLabel(routing.selected)}
          </span>
        ) : (
          <span data-status="danger" data-testid="routing-detail-selected-none">
            No candidate selected — every candidate was exhausted
          </span>
        )}
      </div>
    </section>
  );
}
