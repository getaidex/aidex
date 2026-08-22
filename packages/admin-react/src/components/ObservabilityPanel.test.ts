// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { render, screen, act, cleanup } from '@testing-library/react';
import React from 'react';
import { AdminController } from '@aidex/admin';
import { ConnectionManager } from '@aidex/connections';
import { InMemoryAIFeatureControl } from '@aidex/ai-control';
import { ObservabilityBus } from '@aidex/observability';
import { ObservabilityPanel } from './ObservabilityPanel.js';

afterEach(cleanup);

function makeController(observability = new ObservabilityBus()) {
  const controller = new AdminController({
    connectionManager: new ConnectionManager(),
    aiControl: new InMemoryAIFeatureControl(),
    observability,
  });
  return { controller, observability };
}

describe('ObservabilityPanel', () => {
  it('renders a clean zero/empty state — no blank containers, no sample numbers', () => {
    const { controller } = makeController();
    render(React.createElement(ObservabilityPanel, { controller }));

    expect(screen.getByTestId('observability-panel-executions-value')).toHaveTextContent('0');
    expect(screen.getByTestId('observability-panel-errors-value')).toHaveTextContent('0');
    expect(screen.getByTestId('observability-panel-tokens-value')).toHaveTextContent('—');
    expect(screen.getByTestId('observability-panel-cost-value')).toHaveTextContent('—');
    expect(screen.getByTestId('observability-panel-last-activity-value')).toHaveTextContent('—');
  });

  it('renders observed executions honestly labeled as a bounded/observed window, never "lifetime"', () => {
    const { controller, observability } = makeController();
    render(React.createElement(ObservabilityPanel, { controller }));

    act(() => observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' }));

    expect(screen.getByTestId('observability-panel-executions-value')).toHaveTextContent('1');
    const grid = screen.getByTestId('observability-panel-metric-grid');
    expect(grid).toHaveTextContent('Recently observed — not lifetime volume');
    expect(grid.textContent?.toLowerCase()).not.toContain('lifetime executions');
  });

  it('renders error count and tints it danger only once errors are observed', () => {
    const { controller, observability } = makeController();
    render(React.createElement(ObservabilityPanel, { controller }));

    let value = screen.getByTestId('observability-panel-errors-value');
    expect(value).not.toHaveAttribute('data-tone');

    act(() => observability.trackError({ error: new Error('boom') }));

    value = screen.getByTestId('observability-panel-errors-value');
    expect(value).toHaveTextContent('1');
    expect(value).toHaveAttribute('data-tone', 'danger');
  });

  it('renders total tokens once available', () => {
    const { controller, observability } = makeController();
    render(React.createElement(ObservabilityPanel, { controller }));

    act(() => observability.trackTokens({ totalTokens: 4200 }));

    expect(screen.getByTestId('observability-panel-tokens-value')).toHaveTextContent('4,200');
  });

  it('renders total cost once available', () => {
    const { controller, observability } = makeController();
    render(React.createElement(ObservabilityPanel, { controller }));

    act(() => observability.trackCost({ totalCost: 1.5 }));

    expect(screen.getByTestId('observability-panel-cost-value')).toHaveTextContent('$1.5000');
  });

  it('renders last activity once an event has arrived', () => {
    const { controller, observability } = makeController();
    render(React.createElement(ObservabilityPanel, { controller }));

    act(() => observability.trackTokens({ totalTokens: 1 }));

    expect(screen.getByTestId('observability-panel-last-activity-value')).not.toHaveTextContent('—');
  });

  it('never invents latency percentiles, historical charts, or trend/comparison wording', () => {
    const { controller, observability } = makeController();
    render(React.createElement(ObservabilityPanel, { controller }));

    act(() => {
      observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' });
      observability.trackTokens({ totalTokens: 100 });
      observability.trackCost({ totalCost: 0.5 });
    });

    const text = screen.getByTestId('observability-panel').textContent ?? '';
    expect(text).not.toMatch(/p50|p95|p99/i);
    expect(text.toLowerCase()).not.toContain('success rate');
    expect(text.toLowerCase()).not.toContain('uptime');
    expect(text.toLowerCase()).not.toContain('daily');
    expect(text.toLowerCase()).not.toContain('vs yesterday');
    expect(text).not.toMatch(/[+-]\d+%/);
  });

  it('never renders arbitrary/extraneous fields injected onto raw event metadata', () => {
    const { controller, observability } = makeController();
    render(React.createElement(ObservabilityPanel, { controller }));
    const SECRET = 'sk-observability-secret-should-never-appear';

    act(() => {
      observability.emit({
        event: 'tokens',
        metadata: { totalTokens: 10, rawPrompt: SECRET, apiKey: SECRET },
      });
    });

    expect(document.body.innerHTML).not.toContain(SECRET);
  });

  it('updates reactively when the underlying observability bus emits events', () => {
    const { controller, observability } = makeController();
    render(React.createElement(ObservabilityPanel, { controller }));

    act(() => {
      observability.trackTokens({ totalTokens: 10 });
      observability.trackTokens({ totalTokens: 5 });
    });

    expect(screen.getByTestId('observability-panel-tokens-value')).toHaveTextContent('15');
  });

  it('preserves consumer-provided className', () => {
    const { controller } = makeController();
    render(React.createElement(ObservabilityPanel, { controller, className: 'consumer-class' }));

    expect(screen.getByTestId('observability-panel')).toHaveClass('consumer-class');
  });
});
