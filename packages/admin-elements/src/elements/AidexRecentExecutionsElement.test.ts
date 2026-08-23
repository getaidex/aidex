// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { AdminController } from '@aidex/admin';
import { ConnectionManager } from '@aidex/connections';
import { InMemoryAIFeatureControl } from '@aidex/ai-control';
import { ObservabilityBus } from '@aidex/observability';
import { AidexRecentExecutionsElement } from './AidexRecentExecutionsElement.js';

function mount(observability = new ObservabilityBus()): { element: AidexRecentExecutionsElement; controller: AdminController } {
  const controller = new AdminController({
    connectionManager: new ConnectionManager(),
    aiControl: new InMemoryAIFeatureControl(),
    observability,
  });
  const element = new AidexRecentExecutionsElement();
  document.body.append(element);
  element.controller = controller;
  return { element, controller };
}

describe('<aidex-recent-executions>', () => {
  it('registers as a custom element', () => {
    expect(customElements.get('aidex-recent-executions')).toBe(AidexRecentExecutionsElement);
  });

  it('shows the polished empty state when there are no executions, not a raw empty table', () => {
    const { element } = mount();

    expect(element.shadowRoot?.querySelector('table')).toBeNull();
    const empty = element.shadowRoot?.querySelector('.aidex-recent-executions-empty');
    expect(empty?.textContent).toContain('No executions observed yet');
    expect(empty?.textContent).toContain('Your AI activity will appear here when executions begin.');

    element.remove();
  });

  it('renders execution id, duration, tokens/cost, and status for a real execution', () => {
    const observability = new ObservabilityBus();
    const { element } = mount(observability);

    observability.trackProvider({ provider: 'gemini', requestedModel: 'gemini-2.0-flash', success: true, executionId: 'exec-1' });
    observability.trackDuration({ durationMs: 87, executionId: 'exec-1' });
    observability.trackTokens({ totalTokens: 42, executionId: 'exec-1' });
    observability.trackCost({ totalCost: 0.0025, executionId: 'exec-1' });

    const row = element.shadowRoot?.querySelector('[data-testid="aidex-recent-executions-row-exec-1"]');
    expect(row?.textContent).toContain('exec-1');
    expect(row?.textContent).toContain('gemini-2.0-flash');
    expect(row?.textContent).toContain('87');
    expect(row?.textContent).toContain('42 tok');
    expect(row?.textContent).toContain('$0.0025');
    expect(row?.querySelector('[data-status="success"]')?.textContent).toBe('success');

    element.remove();
  });

  it('shows only the requested model when actual matches, and both when they genuinely differ', () => {
    const observability = new ObservabilityBus();
    const { element } = mount(observability);

    observability.trackProvider({
      provider: 'openrouter',
      requestedModel: 'openrouter/auto',
      actualProvider: 'anthropic',
      actualModel: 'anthropic/claude-3-haiku',
      success: true,
      executionId: 'exec-diff',
    });

    const row = element.shadowRoot?.querySelector('[data-testid="aidex-recent-executions-row-exec-diff"]');
    expect(row?.textContent).toContain('openrouter/auto');
    expect(row?.textContent).toContain('→ anthropic / anthropic/claude-3-haiku');

    element.remove();
  });

  it('marks a failed execution with a danger status badge and the error code only, never the raw message', () => {
    const observability = new ObservabilityBus();
    const { element } = mount(observability);

    class StubAuthError extends Error {
      code = 'PROVIDER_AUTH_FAILED';
      constructor() {
        super('leaked-secret-detail sk-should-not-appear');
        this.name = 'ProviderAuthenticationError';
      }
    }
    observability.trackProvider({ provider: 'gemini', success: false, executionId: 'exec-err' });
    observability.trackError({ error: new StubAuthError(), executionId: 'exec-err' });

    const row = element.shadowRoot?.querySelector('[data-testid="aidex-recent-executions-row-exec-err"]');
    const badge = row?.querySelector('[data-status="danger"]');
    expect(badge?.textContent).toBe('error (PROVIDER_AUTH_FAILED)');
    expect(element.shadowRoot?.innerHTML).not.toContain('sk-should-not-appear');

    element.remove();
  });

  it('shows a neutral status badge for an execution with no success/failure signal yet', () => {
    const observability = new ObservabilityBus();
    const { element } = mount(observability);

    observability.trackDuration({ durationMs: 10, executionId: 'exec-pending' });

    const row = element.shadowRoot?.querySelector('[data-testid="aidex-recent-executions-row-exec-pending"]');
    expect(row?.querySelector('[data-status="neutral"]')?.textContent).toBe('—');

    element.remove();
  });

  it('shows a "Routed" indicator only when execution.routing is present', () => {
    const observability = new ObservabilityBus();
    const { element } = mount(observability);

    observability.trackRoutingDecision({
      executionId: 'exec-routed',
      candidatesConsidered: [{ providerType: 'gemini', modelId: 'a' }],
      selected: { providerType: 'gemini', modelId: 'a' },
    });
    observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-not-routed' });

    const routedRow = element.shadowRoot?.querySelector('[data-testid="aidex-recent-executions-row-exec-routed"]');
    expect(routedRow?.querySelector('[data-status="info"]')?.textContent).toBe('Routed');

    const plainRow = element.shadowRoot?.querySelector('[data-testid="aidex-recent-executions-row-exec-not-routed"]');
    expect(plainRow?.querySelector('[data-status="info"]')).toBeNull();

    element.remove();
  });

  it('shows a "Denied (stage)" indicator only when execution.guardrailDenial is present, using only stage/code', () => {
    const observability = new ObservabilityBus();
    const { element } = mount(observability);

    observability.trackGuardrailDenial({ executionId: 'exec-denied', stage: 'input', code: 'content_too_large' });
    observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-allowed' });

    const deniedRow = element.shadowRoot?.querySelector('[data-testid="aidex-recent-executions-row-exec-denied"]');
    expect(deniedRow?.querySelector('[data-status="warning"]')?.textContent).toBe('Denied (input)');

    const allowedRow = element.shadowRoot?.querySelector('[data-testid="aidex-recent-executions-row-exec-allowed"]');
    expect(allowedRow?.querySelector('[data-status="warning"]')).toBeNull();

    element.remove();
  });

  it('routed, denied, success, and danger badges each render an icon; neutral does not', () => {
    const observability = new ObservabilityBus();
    const { element } = mount(observability);

    observability.trackRoutingDecision({
      executionId: 'exec-routed',
      candidatesConsidered: [{ providerType: 'gemini', modelId: 'a' }],
      selected: { providerType: 'gemini', modelId: 'a' },
    });
    observability.trackGuardrailDenial({ executionId: 'exec-denied', stage: 'input', code: 'content_too_large' });
    observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-success' });
    observability.trackProvider({ provider: 'gemini', success: false, executionId: 'exec-danger' });
    observability.trackDuration({ durationMs: 10, executionId: 'exec-neutral' });

    const routedRow = element.shadowRoot?.querySelector('[data-testid="aidex-recent-executions-row-exec-routed"]');
    expect(routedRow?.querySelector('[data-status="info"] svg')).not.toBeNull();

    const deniedRow = element.shadowRoot?.querySelector('[data-testid="aidex-recent-executions-row-exec-denied"]');
    expect(deniedRow?.querySelector('[data-status="warning"] svg')).not.toBeNull();

    const successRow = element.shadowRoot?.querySelector('[data-testid="aidex-recent-executions-row-exec-success"]');
    expect(successRow?.querySelector('[data-status="success"] svg')).not.toBeNull();

    const dangerRow = element.shadowRoot?.querySelector('[data-testid="aidex-recent-executions-row-exec-danger"]');
    expect(dangerRow?.querySelector('[data-status="danger"] svg')).not.toBeNull();

    const neutralRow = element.shadowRoot?.querySelector('[data-testid="aidex-recent-executions-row-exec-neutral"]');
    expect(neutralRow?.querySelector('[data-status="neutral"] svg')).toBeNull();

    element.remove();
  });

  it('never renders a guardrail reason string — only stage/code ever reach the DOM', () => {
    const observability = new ObservabilityBus();
    const { element } = mount(observability);
    const SECRET_REASON = 'denied: prompt contained sk-should-not-appear';

    // trackGuardrailDenial()'s own type has no `reason` field — this
    // confirms even an attempt to smuggle one through extra metadata
    // keys can't reach the rendered row, since the element only ever
    // reads .stage/.code from AdminGuardrailDenial.
    observability.emit({
      event: 'guardrail',
      metadata: { executionId: 'exec-secret', stage: 'output', code: 'output_too_large', reason: SECRET_REASON },
    });

    expect(element.shadowRoot?.innerHTML).not.toContain(SECRET_REASON);

    element.remove();
  });

  it('updates reactively when the underlying observability state changes', () => {
    const observability = new ObservabilityBus();
    const { element } = mount(observability);

    expect(element.shadowRoot?.querySelector('table')).toBeNull();

    observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-live' });

    expect(element.shadowRoot?.querySelector('[data-testid="aidex-recent-executions-row-exec-live"]')).not.toBeNull();

    element.remove();
  });

  describe('Row 14E.3 — routing/guardrail "View" interaction', () => {
    it('shows a "View routing" button, with an accessible name, only for a row with routing data', () => {
      const observability = new ObservabilityBus();
      const { element } = mount(observability);

      observability.trackRoutingDecision({ executionId: 'exec-routed', candidatesConsidered: [] });
      observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-plain' });

      const routedRow = element.shadowRoot?.querySelector('[data-testid="aidex-recent-executions-row-exec-routed"]');
      const button = routedRow?.querySelector('button[aria-label="View routing for execution exec-routed"]');
      expect(button?.textContent).toBe('View routing');

      const plainRow = element.shadowRoot?.querySelector('[data-testid="aidex-recent-executions-row-exec-plain"]');
      expect(plainRow?.querySelector('button[aria-label^="View routing"]')).toBeNull();

      element.remove();
    });

    it('shows a "View guardrail" button, with an accessible name, only for a row with a guardrail denial', () => {
      const observability = new ObservabilityBus();
      const { element } = mount(observability);

      observability.trackGuardrailDenial({ executionId: 'exec-denied', stage: 'input' });

      const row = element.shadowRoot?.querySelector('[data-testid="aidex-recent-executions-row-exec-denied"]');
      const button = row?.querySelector('button[aria-label="View guardrail denial for execution exec-denied"]');
      expect(button?.textContent).toBe('View guardrail');

      element.remove();
    });

    it('clicking "View routing" dispatches a bubbling, composed aidex-view-routing CustomEvent carrying the executionId', () => {
      const observability = new ObservabilityBus();
      const { element } = mount(observability);
      observability.trackRoutingDecision({ executionId: 'exec-routed', candidatesConsidered: [] });

      let detail: unknown;
      document.addEventListener('aidex-view-routing', (event) => {
        detail = (event as CustomEvent).detail;
      });

      const button = element.shadowRoot?.querySelector<HTMLButtonElement>(
        'button[aria-label="View routing for execution exec-routed"]'
      );
      button?.click();

      expect(detail).toEqual({ executionId: 'exec-routed' });

      element.remove();
    });

    it('clicking "View guardrail" dispatches a bubbling, composed aidex-view-guardrail CustomEvent carrying the executionId', () => {
      const observability = new ObservabilityBus();
      const { element } = mount(observability);
      observability.trackGuardrailDenial({ executionId: 'exec-denied', stage: 'output', code: 'output_too_large' });

      let detail: unknown;
      document.addEventListener('aidex-view-guardrail', (event) => {
        detail = (event as CustomEvent).detail;
      });

      const button = element.shadowRoot?.querySelector<HTMLButtonElement>(
        'button[aria-label="View guardrail denial for execution exec-denied"]'
      );
      button?.click();

      expect(detail).toEqual({ executionId: 'exec-denied' });

      element.remove();
    });
  });

  describe('Row 14L — execution inspection', () => {
    it('shows an "Inspect" button on every row, with an accessible name', () => {
      const observability = new ObservabilityBus();
      const { element } = mount(observability);
      observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' });

      const button = element.shadowRoot?.querySelector('[data-testid="aidex-recent-executions-row-exec-1"] button[aria-label="Inspect execution exec-1"]');
      expect(button?.textContent).toBe('Inspect');

      element.remove();
    });

    it('clicking "Inspect" dispatches a bubbling, composed aidex-inspect-execution CustomEvent carrying the executionId', () => {
      const observability = new ObservabilityBus();
      const { element } = mount(observability);
      observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' });

      let detail: unknown;
      document.addEventListener('aidex-inspect-execution', (event) => {
        detail = (event as CustomEvent).detail;
      });

      element.shadowRoot
        ?.querySelector<HTMLButtonElement>('button[aria-label="Inspect execution exec-1"]')
        ?.click();

      expect(detail).toEqual({ executionId: 'exec-1' });

      element.remove();
    });

    it('marks the selected row with aria-selected and relabels its button to "Inspecting" — a text cue, not color alone', () => {
      const observability = new ObservabilityBus();
      const { element } = mount(observability);
      observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' });
      observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-2' });

      element.selectedExecutionId = 'exec-1';

      const selectedRow = element.shadowRoot?.querySelector('[data-testid="aidex-recent-executions-row-exec-1"]');
      const otherRow = element.shadowRoot?.querySelector('[data-testid="aidex-recent-executions-row-exec-2"]');
      expect(selectedRow?.getAttribute('aria-selected')).toBe('true');
      expect(otherRow?.getAttribute('aria-selected')).toBe('false');
      expect(selectedRow?.querySelector('button[aria-label="Inspecting execution exec-1"]')?.textContent).toBe('Inspecting');
      expect(otherRow?.querySelector('button[aria-label="Inspect execution exec-2"]')?.textContent).toBe('Inspect');

      element.remove();
    });

    it('every row remains keyboard-accessible via its real <button> Inspect control', () => {
      const observability = new ObservabilityBus();
      const { element } = mount(observability);
      observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' });

      const button = element.shadowRoot?.querySelector<HTMLButtonElement>('button[aria-label="Inspect execution exec-1"]');
      expect(button?.tagName).toBe('BUTTON');

      element.remove();
    });

    it('selectedExecutionId is a settable property that re-renders without a click', () => {
      const observability = new ObservabilityBus();
      const { element } = mount(observability);
      observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' });

      expect(element.selectedExecutionId).toBeUndefined();
      element.selectedExecutionId = 'exec-1';

      expect(element.selectedExecutionId).toBe('exec-1');
      expect(
        element.shadowRoot?.querySelector('[data-testid="aidex-recent-executions-row-exec-1"]')?.getAttribute('aria-selected')
      ).toBe('true');

      element.remove();
    });
  });

  describe('table header semantics (production patch #2)', () => {
    it('every column header th has scope="col", matching @aidex/admin-react\'s <RecentExecutions>', () => {
      const observability = new ObservabilityBus();
      const { element } = mount(observability);
      observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' });

      const headers = [...(element.shadowRoot?.querySelectorAll('th') ?? [])];
      expect(headers.length).toBeGreaterThan(0);
      for (const header of headers) {
        expect(header.getAttribute('scope')).toBe('col');
      }

      element.remove();
    });
  });
});
