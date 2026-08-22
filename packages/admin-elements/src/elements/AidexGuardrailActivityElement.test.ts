// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { AdminController } from '@aidex/admin';
import { ConnectionManager } from '@aidex/connections';
import { InMemoryAIFeatureControl } from '@aidex/ai-control';
import { ObservabilityBus } from '@aidex/observability';
import { AidexGuardrailActivityElement } from './AidexGuardrailActivityElement.js';

function mount(): { element: AidexGuardrailActivityElement; observability: ObservabilityBus } {
  const observability = new ObservabilityBus();
  const controller = new AdminController({
    connectionManager: new ConnectionManager(),
    aiControl: new InMemoryAIFeatureControl(),
    observability,
  });
  const element = new AidexGuardrailActivityElement();
  document.body.append(element);
  element.controller = controller;
  return { element, observability };
}

describe('<aidex-guardrail-activity>', () => {
  it('registers as a custom element', () => {
    expect(customElements.get('aidex-guardrail-activity')).toBe(AidexGuardrailActivityElement);
  });

  it('shows a healthy, positive empty state — never "No data" — when there are no denials', () => {
    const { element } = mount();
    const empty = element.shadowRoot?.querySelector('.aidex-guardrail-empty');
    expect(empty?.textContent).toContain('No guardrail denials observed');
    expect(empty?.textContent).toContain('Requests are passing guardrail checks.');
    expect(empty?.textContent?.toLowerCase()).not.toContain('no data');
    element.remove();
  });

  it('never fabricates a denial for visual purposes when there are none', () => {
    const { element } = mount();
    expect(element.shadowRoot?.querySelector('table')).toBeNull();
    expect(element.shadowRoot?.querySelector('[data-testid="aidex-guardrail-summary"]')).toBeNull();
    element.remove();
  });

  it('renders an input denial with execution id, stage, and code', () => {
    const { element, observability } = mount();
    observability.trackGuardrailDenial({ executionId: 'exec-in', stage: 'input', code: 'content_too_large' });

    const row = element.shadowRoot?.querySelector('[data-testid="aidex-guardrail-row-exec-in"]');
    expect(row?.textContent).toContain('exec-in');
    expect(row?.querySelector('[data-status="warning"]')?.textContent).toBe('INPUT');
    expect(row?.textContent).toContain('content_too_large');

    element.remove();
  });

  it('renders an output denial', () => {
    const { element, observability } = mount();
    observability.trackGuardrailDenial({ executionId: 'exec-out', stage: 'output', code: 'output_too_large' });

    const row = element.shadowRoot?.querySelector('[data-testid="aidex-guardrail-row-exec-out"]');
    expect(row?.querySelector('[data-status="warning"]')?.textContent).toBe('OUTPUT');

    element.remove();
  });

  it('shows "—" for the optional code when the denial did not supply one', () => {
    const { element, observability } = mount();
    observability.trackGuardrailDenial({ executionId: 'exec-nocode', stage: 'input' });

    const row = element.shadowRoot?.querySelector('[data-testid="aidex-guardrail-row-exec-nocode"]');
    expect(row?.textContent).toContain('—');

    element.remove();
  });

  it('renders multiple denied executions and an accurate summary count', () => {
    const { element, observability } = mount();
    observability.trackGuardrailDenial({ executionId: 'exec-1', stage: 'input', code: 'a' });
    observability.trackGuardrailDenial({ executionId: 'exec-2', stage: 'output', code: 'b' });
    observability.trackGuardrailDenial({ executionId: 'exec-3', stage: 'input' });

    expect(element.shadowRoot?.querySelector('[data-testid="aidex-guardrail-summary"]')?.textContent).toBe(
      '3 denials observed'
    );
    expect(element.shadowRoot?.querySelectorAll('tbody tr')).toHaveLength(3);

    element.remove();
  });

  it('uses singular phrasing for exactly one denial', () => {
    const { element, observability } = mount();
    observability.trackGuardrailDenial({ executionId: 'exec-1', stage: 'input' });

    expect(element.shadowRoot?.querySelector('[data-testid="aidex-guardrail-summary"]')?.textContent).toBe(
      '1 denial observed'
    );

    element.remove();
  });

  it('excludes executions with no guardrailDenial from the list', () => {
    const { element, observability } = mount();
    observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-allowed' });
    observability.trackGuardrailDenial({ executionId: 'exec-denied', stage: 'input' });

    expect(element.shadowRoot?.querySelector('[data-testid="aidex-guardrail-row-exec-allowed"]')).toBeNull();
    expect(element.shadowRoot?.querySelector('[data-testid="aidex-guardrail-row-exec-denied"]')).not.toBeNull();

    element.remove();
  });

  it('never renders a guardrail reason, even when one is smuggled through raw event metadata', () => {
    const { element, observability } = mount();
    const SECRET = 'SECRET_PROMPT_SHOULD_NEVER_APPEAR';

    observability.emit({
      event: 'guardrail',
      metadata: { executionId: 'exec-1', stage: 'input', code: 'content_too_large', reason: SECRET },
    });

    expect(element.shadowRoot?.innerHTML).not.toContain(SECRET);

    element.remove();
  });

  it('never renders arbitrary extraneous fields injected onto the raw event', () => {
    const { element, observability } = mount();
    const SECRET = 'sk-guardrail-activity-secret';

    observability.emit({
      event: 'guardrail',
      metadata: { executionId: 'exec-1', stage: 'input', code: 'x', promptSnippet: SECRET, apiKey: SECRET },
    });

    expect(element.shadowRoot?.innerHTML).not.toContain(SECRET);

    element.remove();
  });

  it('updates reactively when a new denial is observed', () => {
    const { element, observability } = mount();
    expect(element.shadowRoot?.querySelector('table')).toBeNull();

    observability.trackGuardrailDenial({ executionId: 'exec-live', stage: 'input', code: 'content_too_large' });

    expect(element.shadowRoot?.querySelector('[data-testid="aidex-guardrail-row-exec-live"]')).not.toBeNull();

    element.remove();
  });
});
