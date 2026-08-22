// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, act, cleanup, fireEvent } from '@testing-library/react';
import React from 'react';
import { AdminController } from '@aidex/admin';
import { ConnectionManager } from '@aidex/connections';
import { InMemoryAIFeatureControl } from '@aidex/ai-control';
import { ObservabilityBus } from '@aidex/observability';
import { Overview } from './Overview.js';

afterEach(cleanup);

function makeController(observability = new ObservabilityBus()) {
  const connectionManager = new ConnectionManager();
  const controller = new AdminController({
    connectionManager,
    aiControl: new InMemoryAIFeatureControl(),
    observability,
  });
  return { controller, connectionManager, observability };
}

describe('Overview', () => {
  it('renders the header and all four metric cards', () => {
    const { controller } = makeController();
    render(React.createElement(Overview, { controller }));

    // h2, not h1 (Row 14N): ControlCenter owns the shell's single persistent h1; Overview's own heading is one level down when composed inside it.
    expect(screen.getByRole('heading', { level: 2, name: 'AI Control Center' })).toBeInTheDocument();
    expect(screen.getByTestId('overview-metric-grid')).toBeInTheDocument();
    expect(screen.getByTestId('overview-health-value')).toBeInTheDocument();
    expect(screen.getByTestId('overview-executions-value')).toBeInTheDocument();
    expect(screen.getByTestId('overview-errors-value')).toBeInTheDocument();
    expect(screen.getByTestId('overview-usage-value')).toBeInTheDocument();
  });

  it('does not render success rate, latency percentiles, or provider/model breakdown metrics', () => {
    const { controller } = makeController();
    render(React.createElement(Overview, { controller }));

    const text = screen.getByTestId('overview').textContent ?? '';
    expect(text).not.toContain('Success Rate');
    expect(text).not.toContain('p50');
    expect(text).not.toContain('p95');
    expect(text).not.toContain('p99');
  });

  it('renders health as Operational/success when there are enabled connections and AI is on', () => {
    const { controller, connectionManager } = makeController();
    connectionManager.register({ id: 'conn-1', providerType: 'gemini', config: {}, enabled: true });
    render(React.createElement(Overview, { controller }));

    const value = screen.getByTestId('overview-health-value');
    expect(value).toHaveTextContent('Operational');
    expect(value).toHaveAttribute('data-status', 'success');
  });

  it('renders health as AI Disabled/warning when AI is globally disabled', () => {
    const { controller } = makeController();
    act(() => controller.setAIEnabled(false));
    render(React.createElement(Overview, { controller }));

    const value = screen.getByTestId('overview-health-value');
    expect(value).toHaveTextContent('AI Disabled');
    expect(value).toHaveAttribute('data-status', 'warning');
  });

  it('renders the executions count with bounded-window wording, not lifetime volume', () => {
    const { controller, observability } = makeController();
    render(React.createElement(Overview, { controller }));

    act(() => {
      observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' });
    });

    expect(screen.getByTestId('overview-executions-value')).toHaveTextContent('1');
    expect(screen.getByTestId('overview').textContent).toContain('Recently observed — not lifetime volume');
  });

  it('renders the error count and tints it danger only once errors are observed', () => {
    const { controller, observability } = makeController();
    render(React.createElement(Overview, { controller }));

    let value = screen.getByTestId('overview-errors-value');
    expect(value).toHaveTextContent('0');
    expect(value).not.toHaveAttribute('data-tone');

    act(() => {
      observability.trackError({ error: new Error('boom') });
    });

    value = screen.getByTestId('overview-errors-value');
    expect(value).toHaveTextContent('1');
    expect(value).toHaveAttribute('data-tone', 'danger');
  });

  it('renders usage tokens/cost once available', () => {
    const { controller, observability } = makeController();
    render(React.createElement(Overview, { controller }));

    expect(screen.getByTestId('overview-usage-value')).toHaveTextContent('—');

    act(() => {
      observability.trackTokens({ totalTokens: 4200 });
      observability.trackCost({ totalCost: 1.5 });
    });

    expect(screen.getByTestId('overview-usage-value')).toHaveTextContent('4,200 tok');
    expect(screen.getByTestId('overview').textContent).toContain('$1.5000');
  });

  it('composes RecentExecutions and renders live executions inside it', () => {
    const { controller, observability } = makeController();
    render(React.createElement(Overview, { controller }));

    expect(screen.getByTestId('recent-executions')).toBeInTheDocument();

    act(() => {
      observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-nested' });
    });

    expect(screen.getByTestId('recent-executions-row-exec-nested')).toBeInTheDocument();
  });

  it('forwards onViewRouting/onViewGuardrail through to the composed RecentExecutions', () => {
    const { controller, observability } = makeController();
    const onViewRouting = vi.fn();
    render(React.createElement(Overview, { controller, onViewRouting }));

    act(() => {
      observability.trackRoutingDecision({ executionId: 'exec-routed', candidatesConsidered: [] });
    });

    fireEvent.click(screen.getByRole('button', { name: 'View routing for execution exec-routed' }));
    expect(onViewRouting).toHaveBeenCalledWith('exec-routed');
  });

  it('preserves consumer-provided className', () => {
    const { controller } = makeController();
    render(React.createElement(Overview, { controller, className: 'consumer-class' }));

    expect(screen.getByTestId('overview')).toHaveClass('consumer-class');
  });

  describe('cross-component consistency', () => {
    it('two components sharing one controller observe the same state changes', () => {
      const { controller, observability } = makeController();
      render(
        React.createElement(React.Fragment, null, [
          React.createElement(Overview, { controller, key: 'a' }),
          React.createElement(Overview, { controller, key: 'b' }),
        ])
      );

      act(() => {
        observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-shared' });
      });

      const values = screen.getAllByTestId('overview-executions-value');
      expect(values).toHaveLength(2);
      expect(values[0]).toHaveTextContent('1');
      expect(values[1]).toHaveTextContent('1');
    });

    it('independent controllers never cross-talk', () => {
      const a = makeController();
      const b = makeController();
      render(
        React.createElement(React.Fragment, null, [
          React.createElement(Overview, { controller: a.controller, key: 'a' }),
          React.createElement(Overview, { controller: b.controller, key: 'b' }),
        ])
      );

      act(() => {
        a.observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-a' });
      });

      const values = screen.getAllByTestId('overview-executions-value');
      expect(values[0]).toHaveTextContent('1');
      expect(values[1]).toHaveTextContent('0');
    });
  });

  it('renders correctly under React StrictMode and unmounts cleanly', () => {
    const { controller, observability } = makeController();
    const { unmount } = render(React.createElement(React.StrictMode, null, React.createElement(Overview, { controller })));

    expect(screen.getByTestId('overview')).toBeInTheDocument();

    unmount();

    expect(() => {
      act(() => {
        observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-after-unmount' });
      });
    }).not.toThrow();
  });
});
