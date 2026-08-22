import type { AdminAttemptRecord, AdminSnapshot, AttemptOutcome, RoutingCandidateInfo } from '@aidex/admin';
import { AidexElement } from '../AidexElement.js';
import { el, styleSheet } from '../dom.js';

const EXTRA_STYLE = `
  .aidex-routing-empty {
    padding: var(--aidex-space-5, 24px);
    text-align: center;
    color: var(--aidex-text-muted, #7a828e);
    background: var(--aidex-surface-muted, #f1f2f5);
    border-radius: var(--aidex-radius-md, 8px);
  }
  .aidex-routing-empty p:first-child {
    color: var(--aidex-text-secondary, #4b515c);
    font-weight: 500;
    margin-bottom: var(--aidex-space-1, 4px);
  }
  .aidex-routing-section {
    margin-bottom: var(--aidex-space-5, 24px);
  }
  .aidex-routing-section:last-child {
    margin-bottom: 0;
  }
  .aidex-candidate-list {
    display: flex;
    flex-wrap: wrap;
    gap: var(--aidex-space-2, 8px);
  }
  .aidex-candidate-chip {
    display: inline-flex;
    align-items: center;
    padding: var(--aidex-space-1, 4px) var(--aidex-space-3, 12px);
    background: var(--aidex-surface-muted, #f1f2f5);
    border: var(--aidex-border-width, 1px) solid var(--aidex-border, #e2e4e9);
    border-radius: var(--aidex-radius-sm, 4px);
    font-size: var(--aidex-font-size-sm, 0.8125rem);
  }
  .aidex-attempt-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--aidex-space-2, 8px);
  }
  .aidex-attempt-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--aidex-space-2, 8px);
    padding: var(--aidex-space-2, 8px) var(--aidex-space-3, 12px);
    background: var(--aidex-surface-muted, #f1f2f5);
    border-radius: var(--aidex-radius-sm, 4px);
    border-bottom: none;
  }
  .aidex-attempt-position {
    font-weight: 600;
    color: var(--aidex-text-secondary, #4b515c);
    min-width: 1.5em;
  }
`;

/** Every AttemptOutcome value, mapped to real semantic tone — never a 5th invented state. */
const OUTCOME_TONE: Record<AttemptOutcome, 'success' | 'warning' | 'danger'> = {
  success: 'success',
  retry: 'warning',
  fallback: 'warning',
  exhausted: 'danger',
};

function candidateLabel(candidate: RoutingCandidateInfo): string {
  return `${candidate.providerType} / ${candidate.modelId}`;
}

function candidateChip(candidate: RoutingCandidateInfo, testId?: string): HTMLSpanElement {
  return el('span', {
    className: 'aidex-candidate-chip',
    text: candidateLabel(candidate),
    ...(testId ? { attrs: { 'data-testid': testId } } : {}),
  });
}

function noSelectionBadge(): HTMLSpanElement {
  return el('span', {
    text: 'No candidate selected — every candidate was exhausted',
    attrs: { 'data-status': 'danger', 'data-testid': 'aidex-routing-selected-none' },
  });
}

function attemptRow(record: AdminAttemptRecord, position: number): HTMLLIElement {
  const parts: (Node | string)[] = [
    el('span', { className: 'aidex-attempt-position', text: `${position}.` }),
    candidateChip(record.candidate),
    el('span', { text: record.outcome, attrs: { 'data-status': OUTCOME_TONE[record.outcome] } }),
    el('span', { className: 'aidex-text-muted', text: `${record.durationMs}ms` }),
  ];
  if (record.attempt !== undefined) {
    parts.push(el('span', { className: 'aidex-text-muted', text: `try ${record.attempt}` }));
  }
  if (record.retryable !== undefined) {
    parts.push(el('span', { className: 'aidex-text-muted', text: record.retryable ? 'retryable' : 'not retryable' }));
  }
  if (record.errorType !== undefined) {
    parts.push(el('span', { className: 'aidex-mono aidex-text-muted', text: record.errorType }));
  }
  return el('li', { className: 'aidex-attempt-row' }, parts);
}

function emptyState(reason: string): HTMLDivElement {
  return el('div', { className: 'aidex-routing-empty' }, [
    el('p', { text: 'No routing activity' }),
    el('p', { text: reason }),
  ]);
}

/**
 * `<aidex-routing-activity>` — one execution's Gateway routing decision:
 * candidates considered, the ordered attempt sequence, and which
 * candidate (if any) was ultimately selected. Reads only
 * `ExecutionRecord.routing` (`AdminRoutingRecord`) — never renders an
 * object via `JSON.stringify`; every field is explicitly named.
 *
 * `executionId` is a plain settable property (same pattern as
 * `controller` — see `AidexElement`), not an HTML attribute. Left unset,
 * this element defaults to the most recently observed execution that
 * actually has `.routing` data (real data, never fabricated) — useful
 * standalone with zero required wiring. A host wanting a specific
 * execution's routing sets `element.executionId = '...'` explicitly.
 *
 * Deliberately NOT auto-wired to `<aidex-recent-executions>`'s "View
 * routing" buttons in this milestone — see that element's own module doc
 * comment for the `aidex-view-routing` CustomEvent it dispatches instead,
 * and why bridging that event into this element's `executionId` is left
 * to a host application (or a future dashboard-composition milestone)
 * rather than built into either element directly, per this milestone's
 * explicit "no navigation/sidebar/router" boundary.
 */
export class AidexRoutingActivityElement extends AidexElement {
  #executionId?: string;

  get executionId(): string | undefined {
    return this.#executionId;
  }

  set executionId(value: string | undefined) {
    this.#executionId = value;
    if (this.controller) {
      this.render(this.controller.getSnapshot());
    }
  }

  protected render(snapshot: AdminSnapshot): void {
    const heading = el('h2', { text: 'Routing Activity' });

    const target = this.#executionId
      ? snapshot.executions.find((execution) => execution.executionId === this.#executionId)
      : snapshot.executions.find((execution) => execution.routing !== undefined);

    if (!target || !target.routing) {
      const reason = this.#executionId
        ? 'The selected execution has no Gateway routing data.'
        : 'No observed execution has gone through Gateway routing yet.';
      this.shadow.replaceChildren(styleSheet(EXTRA_STYLE), heading, emptyState(reason));
      return;
    }

    const routing = target.routing;

    const candidatesSection = el('div', { className: 'aidex-routing-section' }, [
      el('h3', { text: 'Candidates considered' }),
      el(
        'div',
        { className: 'aidex-candidate-list', attrs: { 'data-testid': 'aidex-routing-candidates' } },
        routing.candidatesConsidered.map((candidate, i) => candidateChip(candidate, `aidex-routing-candidate-${i}`))
      ),
    ]);

    const attemptsSection = el('div', { className: 'aidex-routing-section' }, [
      el('h3', { text: 'Attempts' }),
      el(
        'ol',
        { className: 'aidex-attempt-list', attrs: { 'data-testid': 'aidex-routing-attempts' } },
        routing.attempts.map((attempt, i) => attemptRow(attempt, i + 1))
      ),
    ]);

    const selectedSection = el('div', { className: 'aidex-routing-section' }, [
      el('h3', { text: 'Selected' }),
      routing.selected
        ? candidateChip(routing.selected, 'aidex-routing-selected')
        : noSelectionBadge(),
    ]);

    this.shadow.replaceChildren(
      styleSheet(EXTRA_STYLE),
      heading,
      candidatesSection,
      attemptsSection,
      selectedSection
    );
  }
}

if (!customElements.get('aidex-routing-activity')) {
  customElements.define('aidex-routing-activity', AidexRoutingActivityElement);
}
