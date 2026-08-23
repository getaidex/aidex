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

  it('renders an icon alongside the stage badge', () => {
    const { element, observability } = mount();
    observability.trackGuardrailDenial({ executionId: 'exec-in', stage: 'input', code: 'content_too_large' });

    const row = element.shadowRoot?.querySelector('[data-testid="aidex-guardrail-row-exec-in"]');
    expect(row?.querySelector('[data-status="warning"] svg')).not.toBeNull();
    expect(row?.querySelector('[data-status="warning"]')?.textContent).toBe('INPUT');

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

  describe('Inspect action (Row 14Q)', () => {
    it('renders an "Inspect" button on every row', () => {
      const { element, observability } = mount();
      observability.trackGuardrailDenial({ executionId: 'exec-1', stage: 'input' });

      const button = element.shadowRoot?.querySelector('button[aria-label="Inspect execution exec-1"]');
      expect(button?.textContent).toBe('Inspect');

      element.remove();
    });

    it('omits the Inspect button entirely in the empty state', () => {
      const { element } = mount();

      expect(element.shadowRoot?.querySelector('.aidex-guardrail-empty')).not.toBeNull();
      expect(element.shadowRoot?.querySelector('button')).toBeNull();

      element.remove();
    });

    it('multiple denial rows each dispatch aidex-navigate-to-execution with their own real executionId', () => {
      const { element, observability } = mount();
      observability.trackGuardrailDenial({ executionId: 'exec-a', stage: 'input' });
      observability.trackGuardrailDenial({ executionId: 'exec-b', stage: 'output' });

      const details: unknown[] = [];
      document.addEventListener('aidex-navigate-to-execution', (event) => {
        details.push((event as CustomEvent).detail);
      });

      element.shadowRoot?.querySelector<HTMLButtonElement>('button[aria-label="Inspect execution exec-a"]')?.click();
      element.shadowRoot?.querySelector<HTMLButtonElement>('button[aria-label="Inspect execution exec-b"]')?.click();

      expect(details).toEqual([{ executionId: 'exec-a' }, { executionId: 'exec-b' }]);

      element.remove();
    });

    it('is a real, keyboard-focusable <button>, distinct from aidex-inspect-execution', () => {
      const { element, observability } = mount();
      observability.trackGuardrailDenial({ executionId: 'exec-1', stage: 'input' });

      const button = element.shadowRoot?.querySelector<HTMLButtonElement>('button[aria-label="Inspect execution exec-1"]');
      expect(button?.tagName).toBe('BUTTON');

      let navigateFired = false;
      let inspectFired = false;
      document.addEventListener('aidex-navigate-to-execution', () => {
        navigateFired = true;
      });
      document.addEventListener('aidex-inspect-execution', () => {
        inspectFired = true;
      });
      button?.click();

      expect(navigateFired).toBe(true);
      expect(inspectFired).toBe(false);

      element.remove();
    });

    it('never renders reason/rawPrompt/apiKey/config, even smuggled through raw event metadata, alongside the new Inspect action', () => {
      const { element, observability } = mount();
      const SECRET = 'sk-guardrail-inspect-secret-should-never-appear';
      observability.emit({
        event: 'guardrail',
        metadata: { executionId: 'exec-1', stage: 'input', code: 'x', reason: SECRET, apiKey: SECRET, config: { key: SECRET } },
      });

      expect(element.shadowRoot?.innerHTML).not.toContain(SECRET);

      element.remove();
    });
  });

  describe('table header semantics (production patch #2)', () => {
    it('every column header th has scope="col", matching @aidex/admin-react\'s <GuardrailActivity>', () => {
      const { element, observability } = mount();
      observability.trackGuardrailDenial({ executionId: 'exec-1', stage: 'input', code: 'content_too_large' });

      const headers = [...(element.shadowRoot?.querySelectorAll('th') ?? [])];
      expect(headers.length).toBeGreaterThan(0);
      for (const header of headers) {
        expect(header.getAttribute('scope')).toBe('col');
      }

      element.remove();
    });
  });
});
