// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { AdminController } from '@aidex/admin';
import { ConnectionManager } from '@aidex/connections';
import { InMemoryAIFeatureControl } from '@aidex/ai-control';
import { ObservabilityBus } from '@aidex/observability';
import { AidexExecutionsElement } from './AidexExecutionsElement.js';

describe('<aidex-executions>', () => {
  it('renders an empty table when there are no executions', () => {
    const controller = new AdminController({
      connectionManager: new ConnectionManager(),
      aiControl: new InMemoryAIFeatureControl(),
      observability: new ObservabilityBus(),
    });
    const element = new AidexExecutionsElement();
    document.body.append(element);
    element.controller = controller;

    expect(element.shadowRoot?.querySelectorAll('tbody tr')).toHaveLength(0);

    element.remove();
  });

  it('renders requested-vs-actual model/provider/routing, duration, tokens, cost, and status', () => {
    const observability = new ObservabilityBus();
    const controller = new AdminController({
      connectionManager: new ConnectionManager(),
      aiControl: new InMemoryAIFeatureControl(),
      observability,
    });
    const element = new AidexExecutionsElement();
    document.body.append(element);
    element.controller = controller;

    observability.trackProvider({
      provider: 'openrouter',
      requestedModel: 'openrouter/auto',
      actualModel: 'anthropic/claude-3-haiku',
      actualProvider: 'anthropic',
      success: true,
      executionId: 'exec-1',
    });
    observability.trackDuration({ durationMs: 120, executionId: 'exec-1' });
    observability.trackTokens({ totalTokens: 30, executionId: 'exec-1' });
    observability.trackCost({ totalCost: 0.001, executionId: 'exec-1' });

    const row = element.shadowRoot?.querySelector('[data-testid="aidex-executions-row-exec-1"]');
    expect(row?.textContent).toContain('exec-1');
    expect(row?.textContent).toContain('openrouter/auto');
    expect(row?.textContent).toContain('anthropic / anthropic/claude-3-haiku');
    expect(row?.textContent).toContain('120');
    expect(row?.textContent).toContain('30');
    expect(row?.textContent).toContain('0.0010');
    expect(row?.textContent).toContain('success');

    element.remove();
  });

  it('shows the error code (never the raw message) for a failed execution', () => {
    const observability = new ObservabilityBus();
    const controller = new AdminController({
      connectionManager: new ConnectionManager(),
      aiControl: new InMemoryAIFeatureControl(),
      observability,
    });
    const element = new AidexExecutionsElement();
    document.body.append(element);
    element.controller = controller;

    class StubAuthError extends Error {
      code = 'PROVIDER_AUTH_FAILED';
      constructor() {
        super('leaked-secret-detail sk-should-not-appear');
        this.name = 'ProviderAuthenticationError';
      }
    }
    observability.trackProvider({ provider: 'gemini', success: false, executionId: 'exec-2' });
    observability.trackError({ error: new StubAuthError(), executionId: 'exec-2' });

    const row = element.shadowRoot?.querySelector('[data-testid="aidex-executions-row-exec-2"]');
    expect(row?.textContent).toContain('error (PROVIDER_AUTH_FAILED)');
    expect(element.shadowRoot?.innerHTML).not.toContain('sk-should-not-appear');

    element.remove();
  });

  it('every column header th has scope="col" (production patch #2)', () => {
    const controller = new AdminController({
      connectionManager: new ConnectionManager(),
      aiControl: new InMemoryAIFeatureControl(),
      observability: new ObservabilityBus(),
    });
    const element = new AidexExecutionsElement();
    document.body.append(element);
    element.controller = controller;

    const headers = [...(element.shadowRoot?.querySelectorAll('th') ?? [])];
    expect(headers.length).toBeGreaterThan(0);
    for (const header of headers) {
      expect(header.getAttribute('scope')).toBe('col');
    }

    element.remove();
  });
});
