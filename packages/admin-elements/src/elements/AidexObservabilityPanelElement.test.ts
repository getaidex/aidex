// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { AdminController } from '@aidex/admin';
import { ConnectionManager } from '@aidex/connections';
import { InMemoryAIFeatureControl } from '@aidex/ai-control';
import { ObservabilityBus } from '@aidex/observability';
import { AidexObservabilityPanelElement } from './AidexObservabilityPanelElement.js';

function mount(observability = new ObservabilityBus()): { element: AidexObservabilityPanelElement; observability: ObservabilityBus } {
  const controller = new AdminController({
    connectionManager: new ConnectionManager(),
    aiControl: new InMemoryAIFeatureControl(),
    observability,
  });
  const element = new AidexObservabilityPanelElement();
  document.body.append(element);
  element.controller = controller;
  return { element, observability };
}

describe('<aidex-observability-panel>', () => {
  afterEach(() => {
    document.querySelectorAll('aidex-observability-panel').forEach((el) => el.remove());
  });

  it('registers as a custom element', () => {
    expect(customElements.get('aidex-observability-panel')).toBe(AidexObservabilityPanelElement);
  });

  it('renders a clean zero/empty state — no blank containers, no sample numbers', () => {
    const { element } = mount();

    expect(element.shadowRoot?.querySelector('[data-testid="aidex-observability-panel-executions-value"]')?.textContent).toBe('0');
    expect(element.shadowRoot?.querySelector('[data-testid="aidex-observability-panel-errors-value"]')?.textContent).toBe('0');
    expect(element.shadowRoot?.querySelector('[data-testid="aidex-observability-panel-tokens-value"]')?.textContent).toBe('—');
    expect(element.shadowRoot?.querySelector('[data-testid="aidex-observability-panel-cost-value"]')?.textContent).toBe('—');
    expect(element.shadowRoot?.querySelector('[data-testid="aidex-observability-panel-last-activity-value"]')?.textContent).toBe('—');
  });

  it('renders observed executions honestly labeled as a bounded/observed window, never "lifetime"', () => {
    const { element, observability } = mount();
    observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' });

    const grid = element.shadowRoot?.querySelector('[data-testid="aidex-observability-panel-metric-grid"]');
    expect(element.shadowRoot?.querySelector('[data-testid="aidex-observability-panel-executions-value"]')?.textContent).toBe('1');
    expect(grid?.textContent).toContain('Recently observed — not lifetime volume');
    expect(grid?.textContent?.toLowerCase()).not.toContain('lifetime executions');
  });

  it('renders error count and tints it danger only once errors are observed', () => {
    const { element, observability } = mount();
    let value = element.shadowRoot?.querySelector('[data-testid="aidex-observability-panel-errors-value"]');
    expect(value?.hasAttribute('data-tone')).toBe(false);

    observability.trackError({ error: new Error('boom') });

    value = element.shadowRoot?.querySelector('[data-testid="aidex-observability-panel-errors-value"]');
    expect(value?.textContent).toBe('1');
    expect(value?.getAttribute('data-tone')).toBe('danger');
  });

  it('renders total tokens once available', () => {
    const { element, observability } = mount();
    observability.trackTokens({ totalTokens: 4200 });

    expect(element.shadowRoot?.querySelector('[data-testid="aidex-observability-panel-tokens-value"]')?.textContent).toBe('4,200');
  });

  it('renders total cost once available', () => {
    const { element, observability } = mount();
    observability.trackCost({ totalCost: 1.5 });

    expect(element.shadowRoot?.querySelector('[data-testid="aidex-observability-panel-cost-value"]')?.textContent).toBe('$1.5000');
  });

  it('renders last activity once an event has arrived', () => {
    const { element, observability } = mount();
    observability.trackTokens({ totalTokens: 1 });

    expect(element.shadowRoot?.querySelector('[data-testid="aidex-observability-panel-last-activity-value"]')?.textContent).not.toBe(
      '—'
    );
  });

  it('never invents latency percentiles, historical charts, or trend/comparison wording', () => {
    const { element, observability } = mount();
    observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' });
    observability.trackTokens({ totalTokens: 100 });
    observability.trackCost({ totalCost: 0.5 });

    const text = element.shadowRoot?.textContent ?? '';
    expect(text).not.toMatch(/p50|p95|p99/i);
    expect(text.toLowerCase()).not.toContain('success rate');
    expect(text.toLowerCase()).not.toContain('uptime');
    expect(text.toLowerCase()).not.toContain('daily');
    expect(text.toLowerCase()).not.toContain('vs yesterday');
    expect(text).not.toMatch(/[+-]\d+%/);
  });

  it('never renders arbitrary/extraneous fields injected onto raw event metadata', () => {
    const { element, observability } = mount();
    const SECRET = 'sk-observability-secret-should-never-appear';

    observability.emit({
      event: 'tokens',
      metadata: { totalTokens: 10, rawPrompt: SECRET, apiKey: SECRET },
    });

    expect(element.shadowRoot?.innerHTML).not.toContain(SECRET);
  });

  it('uses only var(--aidex-*) token references, never a bare hex/rgb literal', () => {
    const { element } = mount();
    const style = element.shadowRoot?.querySelector('style')?.textContent ?? '';
    const withoutVarCalls = style.replace(/var\([^)]*\)/g, '');
    expect(withoutVarCalls).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(style).toContain('var(--aidex-');
  });

  it('updates reactively when the underlying observability bus emits events', () => {
    const { element, observability } = mount();
    observability.trackTokens({ totalTokens: 10 });
    observability.trackTokens({ totalTokens: 5 });

    expect(element.shadowRoot?.querySelector('[data-testid="aidex-observability-panel-tokens-value"]')?.textContent).toBe('15');
  });
});
