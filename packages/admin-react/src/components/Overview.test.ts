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

  describe('executions sparkline (Phase C)', () => {
    function trackExecutionWithTokens(observability: ObservabilityBus, executionId: string, totalTokens: number) {
      observability.trackProvider({ provider: 'gemini', success: true, executionId });
      observability.trackTokens({ executionId, totalTokens });
    }

    function sparklineCard() {
      return screen.getByTestId('overview-executions-value').closest('.aidex-metric-card')!;
    }

    function sparklinePointsOf(card: HTMLElement): string[] {
      return card.querySelector('svg.aidex-sparkline polyline')?.getAttribute('points')?.split(' ') ?? [];
    }

    it('renders no sparkline when fewer than 2 executions carry a token count', () => {
      const { controller, observability } = makeController();
      render(React.createElement(Overview, { controller }));

      act(() => trackExecutionWithTokens(observability, 'exec-1', 100));

      expect(sparklineCard().querySelector('svg.aidex-sparkline')).toBeNull();
    });

    it('renders a sparkline once at least 2 executions carry a token count', () => {
      const { controller, observability } = makeController();
      render(React.createElement(Overview, { controller }));

      act(() => {
        trackExecutionWithTokens(observability, 'exec-1', 100);
        trackExecutionWithTokens(observability, 'exec-2', 200);
      });

      const card = sparklineCard();
      expect(card.querySelector('svg.aidex-sparkline')).toBeInTheDocument();
      expect(sparklinePointsOf(card)).toHaveLength(2);
    });

    it(
      'caps the sparkline at the most recent 10 token-bearing executions, dropping older ones — non-monotonic fixture that a slice(0, 10) bug would fail',
      () => {
        // AdminController orders snapshot.executions by first-seen
        // timestamp (new Date().toISOString(), 1ms resolution) — see
        // AdminController.test.ts's own 'most recently observed first'
        // and 'bounds' tests for the same pattern. Tracking 12 executions
        // in a tight synchronous loop can land several of them on the
        // same millisecond; ties are broken by the underlying stable
        // sort preserving insertion order, which silently breaks the
        // newest-first invariant this test (and the sparkline code)
        // depends on. vi.useFakeTimers() + advanceTimersByTime(1) forces
        // a distinct, correctly-ordered timestamp per execution so the
        // fixture deterministically exercises the intended slice
        // direction instead of racing real wall-clock resolution.
        vi.useFakeTimers();
        try {
          const { controller, observability } = makeController();
          render(React.createElement(Overview, { controller }));

          act(() => {
            // Two oldest executions carry an outlier value (500) far outside
            // the real trend that follows (90-180, each value distinct). If
            // the sparkline incorrectly took the first 10 chronological
            // points instead of the most recent 10, both 500-outliers would
            // survive into the rendered set.
            trackExecutionWithTokens(observability, 'exec-old-1', 500);
            vi.advanceTimersByTime(1);
            trackExecutionWithTokens(observability, 'exec-old-2', 500);
            vi.advanceTimersByTime(1);
            for (let i = 1; i <= 10; i++) {
              trackExecutionWithTokens(observability, `exec-recent-${i}`, 80 + i * 10);
              vi.advanceTimersByTime(1);
            }
          });

          const points = sparklinePointsOf(sparklineCard());
          expect(points).toHaveLength(10);
          const ys = points.map((p) => Number(p.split(',')[1]));
          // The min-max normalization guarantees the single largest
          // retained value always renders at the padded top edge
          // (y === pad === 2) -- true of ANY dataset, so merely finding a
          // point there proves nothing. The 10 correct (most-recent)
          // values are pairwise distinct, so exactly ONE of them (180,
          // exec-recent-10) should land there. If the two dropped
          // 500-outliers survived instead, they'd tie for the max and
          // BOTH would render at y === 2 -- that duplicate is the
          // signature a slice(0, 10) bug can't avoid.
          const atTop = ys.filter((y) => y <= 2.05);
          expect(atTop).toHaveLength(1);
        } finally {
          vi.useRealTimers();
        }
      }
    );

    it('ignores executions with no recorded token count', () => {
      const { controller, observability } = makeController();
      render(React.createElement(Overview, { controller }));

      act(() => {
        observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-no-tokens' });
        trackExecutionWithTokens(observability, 'exec-1', 100);
        trackExecutionWithTokens(observability, 'exec-2', 200);
      });

      expect(sparklinePointsOf(sparklineCard())).toHaveLength(2);
    });

    it('renders a valid mid-height flat line when every token count is identical (no divide-by-zero)', () => {
      const { controller, observability } = makeController();
      render(React.createElement(Overview, { controller }));

      act(() => {
        trackExecutionWithTokens(observability, 'exec-1', 150);
        trackExecutionWithTokens(observability, 'exec-2', 150);
      });

      const points = sparklinePointsOf(sparklineCard());
      expect(points).toHaveLength(2);
      for (const p of points) {
        expect(Number(p.split(',')[1])).toBeCloseTo(10, 1);
      }
    });

    it('updates the context text to mention tokens per execution', () => {
      const { controller } = makeController();
      render(React.createElement(Overview, { controller }));

      expect(screen.getByTestId('overview').textContent).toContain(
        'Recently observed — not lifetime volume. Line shows tokens per execution.'
      );
    });

    it('the sparkline svg is decorative (aria-hidden), since the numeric value above it already conveys the metric', () => {
      const { controller, observability } = makeController();
      render(React.createElement(Overview, { controller }));

      act(() => {
        trackExecutionWithTokens(observability, 'exec-1', 100);
        trackExecutionWithTokens(observability, 'exec-2', 200);
      });

      expect(sparklineCard().querySelector('svg.aidex-sparkline')).toHaveAttribute('aria-hidden', 'true');
    });
  });
});
