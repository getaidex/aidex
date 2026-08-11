// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { AdminController } from '@aidex/admin';
import { ConnectionManager } from '@aidex/connections';
import { InMemoryAIFeatureControl } from '@aidex/ai-control';
import { ObservabilityBus } from '@aidex/observability';
import { AidexObservabilityElement } from './AidexObservabilityElement.js';

describe('<aidex-observability>', () => {
  it('renders placeholders when nothing has happened yet', () => {
    const controller = new AdminController({
      connectionManager: new ConnectionManager(),
      aiControl: new InMemoryAIFeatureControl(),
      observability: new ObservabilityBus(),
    });
    const element = new AidexObservabilityElement();
    document.body.append(element);
    element.controller = controller;

    const text = element.shadowRoot?.querySelector('[data-testid="aidex-observability-list"]')?.textContent;
    expect(text).toContain('Total tokens: —');
    expect(text).toContain('Error count: 0');

    element.remove();
  });

  it('reflects tokens/cost/error totals after events arrive', () => {
    const observability = new ObservabilityBus();
    const controller = new AdminController({
      connectionManager: new ConnectionManager(),
      aiControl: new InMemoryAIFeatureControl(),
      observability,
    });
    const element = new AidexObservabilityElement();
    document.body.append(element);
    element.controller = controller;

    observability.trackTokens({ totalTokens: 42 });
    observability.trackCost({ totalCost: 0.0123 });
    observability.trackError({ error: new Error('boom') });

    const text = element.shadowRoot?.querySelector('[data-testid="aidex-observability-list"]')?.textContent;
    expect(text).toContain('Total tokens: 42');
    expect(text).toContain('Total cost (USD): 0.0123');
    expect(text).toContain('Error count: 1');

    element.remove();
  });

  it('never leaks a raw error message into the DOM', () => {
    const observability = new ObservabilityBus();
    const controller = new AdminController({
      connectionManager: new ConnectionManager(),
      aiControl: new InMemoryAIFeatureControl(),
      observability,
    });
    const element = new AidexObservabilityElement();
    document.body.append(element);
    element.controller = controller;

    observability.trackError({ error: new Error('contains api-key sk-secret-abc') });

    expect(element.shadowRoot?.innerHTML).not.toContain('sk-secret-abc');

    element.remove();
  });
});
