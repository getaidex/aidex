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
  /* Same recipe as <aidex-execution-inspector>'s own header row — a
     component-scoped copy, since Shadow DOM styles don't cross between
     elements. */
  .aidex-inspector-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--aidex-space-3, 12px);
    margin-bottom: var(--aidex-space-4, 16px);
  }
  .aidex-inspector-header h2,
  .aidex-inspector-header h3 {
    margin: 0;
  }
  .aidex-routing-section {
    margin-bottom: var(--aidex-space-5, 24px);
  }
  .aidex-routing-section:last-child {
    margin-bottom: 0;
  }
  /* Subsection headings ("Candidates considered"/"Attempts"/"Selected")
     render as h3 standalone, h4 when headingLevel=3 (nested inside
     <aidex-execution-inspector>) — baseStyle only styles bare h1/h2/h3
     tags, so this class pins the exact same visual treatment as the
     existing bare-h3 rule regardless of which tag is actually used,
     the same tag/style decoupling Row 14N used for the shell's h1. */
  .aidex-routing-subheading {
    margin: 0 0 var(--aidex-space-3, 12px);
    font-size: var(--aidex-font-size-base, 0.875rem);
    font-weight: 600;
    line-height: 1.25;
    color: var(--aidex-text, #16181d);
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

function inspectButton(executionId: string): HTMLButtonElement {
  const button = el('button', {
    className: 'aidex-btn',
    text: 'Inspect',
    attrs: { type: 'button', 'aria-label': `Inspect execution ${executionId}` },
  });
  button.addEventListener('click', () => {
    button.dispatchEvent(new CustomEvent('aidex-navigate-to-execution', { detail: { executionId }, bubbles: true, composed: true }));
  });
  return button;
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
 * routing" buttons — see that element's own module doc comment for the
 * `aidex-view-routing` CustomEvent it dispatches instead, and why
 * bridging that event into this element's `executionId` is left to a
 * host application rather than built into either element directly.
 *
 * Row 14Q: an "Inspect" button for the one execution currently shown
 * dispatches a bubbling, composed `aidex-navigate-to-execution`
 * CustomEvent (`detail: { executionId }`) — a deliberately different
 * event name from `aidex-inspect-execution` (`<aidex-recent-executions>`/
 * `<aidex-overview>`'s own action), even though the shape is identical,
 * because the two mean different things to `<aidex-control-center>`:
 * `aidex-inspect-execution` toggles the inspector in place on whichever
 * section is already active; `aidex-navigate-to-execution` always
 * selects the execution AND switches the active section to Executions
 * (Routing/Guardrails have no inline inspector of their own). Reusing
 * one event name for both would mean encoding that distinction as
 * hidden origin-sniffing inside the shell's own event handler; a
 * second, purpose-named event keeps the same event-driven architecture
 * honest about what it actually does.
 *
 * `showInspectAction` (defaults `true`) lets a host that composes this
 * element inline inside its own inspection UI — currently only
 * `AidexExecutionInspectorElement` — suppress the Inspect button.
 * Without this, an instance nested inside the Execution Inspector would
 * dispatch `aidex-navigate-to-execution` for an execution the user is
 * already inspecting, incorrectly navigating them to the Executions
 * section even when the Inspector was opened in place (e.g. from
 * Overview). Standalone usage is unaffected — the button still renders
 * by default.
 *
 * `headingLevel` (defaults `2`) mirrors `showInspectAction`'s host-aware
 * pattern for the same reason: standalone/section usage renders this
 * element's own "Routing Activity" heading as h2 (with h3 subsections),
 * since it serves as its own section's h2. `AidexExecutionInspectorElement`
 * sets this to `3` on its composed instance (h3 + h4 subsections), since
 * there it sits alongside the Inspector's own h3 subsections rather than
 * at the top level — without this, two same-level h2s would exist in
 * that composition. Visual size is unaffected either way; only the tag
 * changes (see `.aidex-routing-subheading` above).
 */
export class AidexRoutingActivityElement extends AidexElement {
  #executionId?: string;
  #showInspectAction = true;
  #headingLevel: 2 | 3 = 2;

  get executionId(): string | undefined {
    return this.#executionId;
  }

  set executionId(value: string | undefined) {
    this.#executionId = value;
    if (this.controller) {
      this.render(this.controller.getSnapshot());
    }
  }

  get showInspectAction(): boolean {
    return this.#showInspectAction;
  }

  set showInspectAction(value: boolean) {
    this.#showInspectAction = value;
    if (this.controller) {
      this.render(this.controller.getSnapshot());
    }
  }

  get headingLevel(): 2 | 3 {
    return this.#headingLevel;
  }

  set headingLevel(value: 2 | 3) {
    this.#headingLevel = value;
    if (this.controller) {
      this.render(this.controller.getSnapshot());
    }
  }

  protected render(snapshot: AdminSnapshot): void {
    const headingTag = this.#headingLevel === 3 ? 'h3' : 'h2';
    const subheadingTag = this.#headingLevel === 3 ? 'h4' : 'h3';
    const heading = el(headingTag, { text: 'Routing Activity' });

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

    const headerChildren: Node[] = this.#showInspectAction ? [heading, inspectButton(target.executionId)] : [heading];
    const header = el('div', { className: 'aidex-inspector-header' }, headerChildren);

    const routing = target.routing;

    const candidatesSection = el('div', { className: 'aidex-routing-section' }, [
      el(subheadingTag, { className: 'aidex-routing-subheading', text: 'Candidates considered' }),
      el(
        'div',
        { className: 'aidex-candidate-list', attrs: { 'data-testid': 'aidex-routing-candidates' } },
        routing.candidatesConsidered.map((candidate, i) => candidateChip(candidate, `aidex-routing-candidate-${i}`))
      ),
    ]);

    const attemptsSection = el('div', { className: 'aidex-routing-section' }, [
      el(subheadingTag, { className: 'aidex-routing-subheading', text: 'Attempts' }),
      el(
        'ol',
        { className: 'aidex-attempt-list', attrs: { 'data-testid': 'aidex-routing-attempts' } },
        routing.attempts.map((attempt, i) => attemptRow(attempt, i + 1))
      ),
    ]);

    const selectedSection = el('div', { className: 'aidex-routing-section' }, [
      el(subheadingTag, { className: 'aidex-routing-subheading', text: 'Selected' }),
      routing.selected
        ? candidateChip(routing.selected, 'aidex-routing-selected')
        : noSelectionBadge(),
    ]);

    this.shadow.replaceChildren(
      styleSheet(EXTRA_STYLE),
      header,
      candidatesSection,
      attemptsSection,
      selectedSection
    );
  }
}

if (!customElements.get('aidex-routing-activity')) {
  customElements.define('aidex-routing-activity', AidexRoutingActivityElement);
}
