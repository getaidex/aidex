// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { AdminController } from '@aidex/admin';
import { ConnectionManager } from '@aidex/connections';
import { InMemoryAIFeatureControl } from '@aidex/ai-control';
import { ObservabilityBus } from '@aidex/observability';
import { AidexExecutionInspectorElement } from './AidexExecutionInspectorElement.js';

function mount(observability = new ObservabilityBus()): { element: AidexExecutionInspectorElement; observability: ObservabilityBus } {
  const controller = new AdminController({
    connectionManager: new ConnectionManager(),
    aiControl: new InMemoryAIFeatureControl(),
    observability,
  });
  const element = new AidexExecutionInspectorElement();
  document.body.append(element);
  element.controller = controller;
  return { element, observability };
}

describe('<aidex-execution-inspector>', () => {
  afterEach(() => {
    document.querySelectorAll('aidex-execution-inspector').forEach((el) => el.remove());
  });

  it('registers as a custom element', () => {
    expect(customElements.get('aidex-execution-inspector')).toBe(AidexExecutionInspectorElement);
  });

  it('shows an honest empty state when no executionId is set', () => {
    const { element } = mount();
    expect(element.shadowRoot?.querySelector('[data-testid="aidex-execution-inspector-empty"]')?.textContent).toContain(
      'No execution selected'
    );
  });

  it('shows an honest empty state when the executionId is not found in the current snapshot', () => {
    const { element } = mount();
    element.executionId = 'does-not-exist';

    expect(element.shadowRoot?.querySelector('[data-testid="aidex-execution-inspector-empty"]')).not.toBeNull();
  });

  it('renders Overview fields for a normal execution', () => {
    const { element, observability } = mount();
    observability.trackProvider({ provider: 'gemini', requestedModel: 'gemini-2.0-flash', success: true, executionId: 'exec-1' });
    element.executionId = 'exec-1';

    const text = element.shadowRoot?.textContent ?? '';
    expect(text).toContain('exec-1');
    expect(text).toContain('gemini');
    expect(text).toContain('gemini-2.0-flash');
    expect(text).toContain('success');
  });

  it('shows the actual model only when it genuinely differs from the requested model', () => {
    const { element, observability } = mount();
    observability.trackProvider({
      provider: 'openrouter',
      requestedModel: 'openrouter/auto',
      actualProvider: 'anthropic',
      actualModel: 'anthropic/claude-3-haiku',
      success: true,
      executionId: 'exec-diff',
    });
    element.executionId = 'exec-diff';

    const text = element.shadowRoot?.textContent ?? '';
    expect(text).toContain('openrouter/auto');
    expect(text).toContain('anthropic / anthropic/claude-3-haiku');
  });

  it('omits the Actual Model row when it matches the requested model', () => {
    const { element, observability } = mount();
    observability.trackProvider({ provider: 'gemini', requestedModel: 'gemini-2.0-flash', success: true, executionId: 'exec-same' });
    element.executionId = 'exec-same';

    expect(element.shadowRoot?.textContent).not.toContain('Actual Model');
  });

  it('renders duration, tokens, and cost', () => {
    const { element, observability } = mount();
    observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' });
    observability.trackDuration({ durationMs: 250, executionId: 'exec-1' });
    observability.trackTokens({ totalTokens: 500, inputTokens: 200, outputTokens: 300, executionId: 'exec-1' });
    observability.trackCost({ totalCost: 0.0125, executionId: 'exec-1' });
    element.executionId = 'exec-1';

    const text = element.shadowRoot?.textContent ?? '';
    expect(text).toContain('250ms');
    expect(text).toContain('500 tok');
    expect(text).toContain('200 in');
    expect(text).toContain('300 out');
    expect(text).toContain('$0.0125');
  });

  it('renders "—" for undefined optional fields', () => {
    const { element, observability } = mount();
    observability.trackError({ error: new Error('boom'), executionId: 'exec-bare' });
    element.executionId = 'exec-bare';

    const text = element.shadowRoot?.textContent ?? '';
    expect(text.match(/—/g)?.length).toBeGreaterThanOrEqual(3);
  });

  it('renders the error code, only when present, never the raw error message', () => {
    const { element, observability } = mount();
    class StubAuthError extends Error {
      code = 'PROVIDER_AUTH_FAILED';
      constructor() {
        super('leaked-secret-detail sk-should-not-appear');
        this.name = 'ProviderAuthenticationError';
      }
    }
    observability.trackProvider({ provider: 'gemini', success: false, executionId: 'exec-err' });
    observability.trackError({ error: new StubAuthError(), executionId: 'exec-err' });
    element.executionId = 'exec-err';

    expect(element.shadowRoot?.querySelector('[data-testid="aidex-execution-inspector-error-code"]')?.textContent).toBe(
      'PROVIDER_AUTH_FAILED'
    );
    expect(element.shadowRoot?.innerHTML).not.toContain('sk-should-not-appear');
  });

  it('omits the Error section entirely when there is no errorCode', () => {
    const { element, observability } = mount();
    observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' });
    element.executionId = 'exec-1';

    expect(element.shadowRoot?.querySelector('[data-testid="aidex-execution-inspector-error-code"]')).toBeNull();
  });

  it('composes AidexRoutingActivityElement for the inspected execution when routing is present, with real data', () => {
    const { element, observability } = mount();
    observability.trackRoutingDecision({
      executionId: 'exec-routed',
      candidatesConsidered: [{ providerType: 'gemini', modelId: 'a' }],
      selected: { providerType: 'gemini', modelId: 'a' },
    });
    element.executionId = 'exec-routed';

    const routing = element.shadowRoot?.querySelector('aidex-routing-activity');
    expect(routing?.shadowRoot?.querySelector('[data-testid="aidex-routing-selected"]')?.textContent).toBe('gemini / a');
  });

  it('omits the routing element entirely when execution.routing is absent', () => {
    const { element, observability } = mount();
    observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-plain' });
    element.executionId = 'exec-plain';

    expect(element.shadowRoot?.querySelector('aidex-routing-activity')).toBeNull();
  });

  it('production fix: the composed AidexRoutingActivityElement never renders its own Inspect button, since this element already IS the inspector', () => {
    const { element, observability } = mount();
    observability.trackRoutingDecision({
      executionId: 'exec-routed',
      candidatesConsidered: [{ providerType: 'gemini', modelId: 'a' }],
      selected: { providerType: 'gemini', modelId: 'a' },
    });
    element.executionId = 'exec-routed';

    const routing = element.shadowRoot?.querySelector('aidex-routing-activity');
    expect(routing?.shadowRoot?.querySelector('button[aria-label="Inspect execution exec-routed"]')).toBeNull();
    // The routing heading itself still renders — only the nested Inspect
    // action is suppressed. It's an h3 here (not h2), since nested inside
    // the Inspector it sits alongside the Inspector's own h3 subsections
    // (production patch #2 heading-hierarchy fix).
    expect(routing?.shadowRoot?.querySelector('h2')).toBeNull();
    expect(routing?.shadowRoot?.querySelector('h3')?.textContent).toBe('Routing Activity');
  });

  it('production fix: clicking anywhere in the composed routing view never dispatches aidex-navigate-to-execution, so an in-place inspector (e.g. opened from Overview) cannot be unexpectedly navigated away', () => {
    const { element, observability } = mount();
    observability.trackRoutingDecision({
      executionId: 'exec-routed',
      candidatesConsidered: [{ providerType: 'gemini', modelId: 'a' }],
      selected: { providerType: 'gemini', modelId: 'a' },
    });
    element.executionId = 'exec-routed';

    let navigateFired = false;
    document.addEventListener('aidex-navigate-to-execution', () => {
      navigateFired = true;
    });

    const routing = element.shadowRoot?.querySelector('aidex-routing-activity');
    routing?.shadowRoot?.querySelector('.aidex-inspector-header')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    expect(navigateFired).toBe(false);
  });

  it('renders guardrail stage/code when execution.guardrailDenial is present, using only stage/code', () => {
    const { element, observability } = mount();
    observability.trackGuardrailDenial({ executionId: 'exec-denied', stage: 'input', code: 'content_too_large' });
    element.executionId = 'exec-denied';

    const text = element.shadowRoot?.textContent ?? '';
    expect(text).toContain('INPUT');
    expect(text).toContain('content_too_large');
  });

  it('never renders a guardrail reason, even when smuggled through raw event metadata', () => {
    const { element, observability } = mount();
    const SECRET = 'SECRET_PROMPT_SHOULD_NEVER_APPEAR';
    observability.emit({
      event: 'guardrail',
      metadata: { executionId: 'exec-1', stage: 'input', code: 'content_too_large', reason: SECRET },
    });
    element.executionId = 'exec-1';

    expect(element.shadowRoot?.innerHTML).not.toContain(SECRET);
  });

  it('never renders arbitrary extraneous fields injected onto the raw execution event', () => {
    const { element, observability } = mount();
    const SECRET = 'sk-inspector-secret-should-never-appear';
    observability.emit({
      event: 'provider',
      metadata: { provider: 'gemini', success: true, executionId: 'exec-1', apiKey: SECRET, rawPrompt: SECRET },
    });
    element.executionId = 'exec-1';

    expect(element.shadowRoot?.innerHTML).not.toContain(SECRET);
  });

  it('omits the guardrail section entirely when there is no denial', () => {
    const { element, observability } = mount();
    observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' });
    element.executionId = 'exec-1';

    expect(element.shadowRoot?.textContent).not.toContain('Guardrail');
  });

  it('always renders a "Close inspection" button and dispatches aidex-close-inspection on click', () => {
    const { element } = mount();
    let dispatched = false;
    document.addEventListener('aidex-close-inspection', () => {
      dispatched = true;
    });

    const button = element.shadowRoot?.querySelector<HTMLButtonElement>('[aria-label="Close inspection"]');
    expect(button).not.toBeNull();
    button?.click();

    expect(dispatched).toBe(true);
  });

  it('updates reactively when the underlying controller changes', () => {
    const { element, observability } = mount();
    observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' });
    element.executionId = 'exec-1';

    expect(element.shadowRoot?.textContent).not.toContain('250ms');

    observability.trackDuration({ durationMs: 250, executionId: 'exec-1' });

    expect(element.shadowRoot?.textContent).toContain('250ms');
  });
});
