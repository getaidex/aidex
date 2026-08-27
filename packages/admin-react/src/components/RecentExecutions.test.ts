// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, act, cleanup, fireEvent } from '@testing-library/react';
import React from 'react';
import { AdminController } from '@aidex/admin';
import { ConnectionManager } from '@aidex/connections';
import { InMemoryAIFeatureControl } from '@aidex/ai-control';
import { ObservabilityBus } from '@aidex/observability';
import { RecentExecutions } from './RecentExecutions.js';

afterEach(cleanup);

function makeController(observability = new ObservabilityBus()) {
  const controller = new AdminController({
    connectionManager: new ConnectionManager(),
    aiControl: new InMemoryAIFeatureControl(),
    observability,
  });
  return { controller, observability };
}

describe('RecentExecutions', () => {
  it('shows the polished empty state when there are no executions, not a raw empty table', () => {
    const { controller } = makeController();
    render(React.createElement(RecentExecutions, { controller }));

    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByTestId('recent-executions-empty')).toHaveTextContent('No executions observed yet');
    expect(screen.getByTestId('recent-executions-empty')).toHaveTextContent(
      'Your AI activity will appear here when executions begin.'
    );
  });

  it('renders execution id, duration, tokens/cost, and status for a real execution', () => {
    const { controller, observability } = makeController();
    render(React.createElement(RecentExecutions, { controller }));

    act(() => {
      observability.trackProvider({ provider: 'gemini', requestedModel: 'gemini-2.0-flash', success: true, executionId: 'exec-1' });
      observability.trackDuration({ durationMs: 87, executionId: 'exec-1' });
      observability.trackTokens({ totalTokens: 42, executionId: 'exec-1' });
      observability.trackCost({ totalCost: 0.0025, executionId: 'exec-1' });
    });

    const row = screen.getByTestId('recent-executions-row-exec-1');
    expect(row).toHaveTextContent('exec-1');
    expect(row).toHaveTextContent('gemini-2.0-flash');
    expect(row).toHaveTextContent('87');
    expect(row).toHaveTextContent('42 tok');
    expect(row).toHaveTextContent('$0.0025');
    expect(row.querySelector('[data-status="success"]')).toHaveTextContent('success');
  });

  it('shows only the requested model when actual matches, and both when they genuinely differ', () => {
    const { controller, observability } = makeController();
    render(React.createElement(RecentExecutions, { controller }));

    act(() => {
      observability.trackProvider({
        provider: 'openrouter',
        requestedModel: 'openrouter/auto',
        actualProvider: 'anthropic',
        actualModel: 'anthropic/claude-3-haiku',
        success: true,
        executionId: 'exec-diff',
      });
    });

    const row = screen.getByTestId('recent-executions-row-exec-diff');
    expect(row).toHaveTextContent('openrouter/auto');
    expect(row).toHaveTextContent('→ anthropic / anthropic/claude-3-haiku');
  });

  it('marks a failed execution with a danger status badge and the error code only, never the raw message', () => {
    const { controller, observability } = makeController();
    render(React.createElement(RecentExecutions, { controller }));

    class StubAuthError extends Error {
      code = 'PROVIDER_AUTH_FAILED';
      constructor() {
        super('leaked-secret-detail sk-should-not-appear');
        this.name = 'ProviderAuthenticationError';
      }
    }

    act(() => {
      observability.trackProvider({ provider: 'gemini', success: false, executionId: 'exec-err' });
      observability.trackError({ error: new StubAuthError(), executionId: 'exec-err' });
    });

    const row = screen.getByTestId('recent-executions-row-exec-err');
    const badge = row.querySelector('[data-status="danger"]');
    expect(badge).toHaveTextContent('error (PROVIDER_AUTH_FAILED)');
    expect(document.body.innerHTML).not.toContain('sk-should-not-appear');
  });

  it('shows a neutral status badge for an execution with no success/failure signal yet', () => {
    const { controller, observability } = makeController();
    render(React.createElement(RecentExecutions, { controller }));

    act(() => {
      observability.trackDuration({ durationMs: 10, executionId: 'exec-pending' });
    });

    const row = screen.getByTestId('recent-executions-row-exec-pending');
    expect(row.querySelector('[data-status="neutral"]')).toHaveTextContent('—');
  });

  it('shows a "Routed" indicator only when execution.routing is present', () => {
    const { controller, observability } = makeController();
    render(React.createElement(RecentExecutions, { controller }));

    act(() => {
      observability.trackRoutingDecision({
        executionId: 'exec-routed',
        candidatesConsidered: [{ providerType: 'gemini', modelId: 'a' }],
        selected: { providerType: 'gemini', modelId: 'a' },
      });
      observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-not-routed' });
    });

    const routedRow = screen.getByTestId('recent-executions-row-exec-routed');
    expect(routedRow.querySelector('[data-status="info"]')).toHaveTextContent('Routed');

    const plainRow = screen.getByTestId('recent-executions-row-exec-not-routed');
    expect(plainRow.querySelector('[data-status="info"]')).toBeNull();
  });

  it('shows a "Denied (stage)" indicator only when execution.guardrailDenial is present, using only stage/code', () => {
    const { controller, observability } = makeController();
    render(React.createElement(RecentExecutions, { controller }));

    act(() => {
      observability.trackGuardrailDenial({ executionId: 'exec-denied', stage: 'input', code: 'content_too_large' });
      observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-allowed' });
    });

    const deniedRow = screen.getByTestId('recent-executions-row-exec-denied');
    expect(deniedRow.querySelector('[data-status="warning"]')).toHaveTextContent('Denied (input)');

    const allowedRow = screen.getByTestId('recent-executions-row-exec-allowed');
    expect(allowedRow.querySelector('[data-status="warning"]')).toBeNull();
  });

  it('never renders a guardrail reason string, even smuggled through raw event metadata — only stage/code ever reach the DOM', () => {
    const { controller, observability } = makeController();
    render(React.createElement(RecentExecutions, { controller }));
    const SECRET_REASON = 'denied: prompt contained sk-should-not-appear';

    act(() => {
      observability.emit({
        event: 'guardrail',
        metadata: { executionId: 'exec-secret', stage: 'output', code: 'output_too_large', reason: SECRET_REASON },
      });
    });

    expect(document.body.innerHTML).not.toContain(SECRET_REASON);
  });

  it('updates reactively when the underlying observability state changes', () => {
    const { controller, observability } = makeController();
    render(React.createElement(RecentExecutions, { controller }));

    expect(screen.queryByRole('table')).not.toBeInTheDocument();

    act(() => {
      observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-live' });
    });

    expect(screen.getByTestId('recent-executions-row-exec-live')).toBeInTheDocument();
  });

  describe('routing/guardrail "View" interaction', () => {
    it('shows a "View routing" button, with an accessible name, only for a row with routing data and an onViewRouting callback', () => {
      const { controller, observability } = makeController();
      const onViewRouting = vi.fn();
      render(React.createElement(RecentExecutions, { controller, onViewRouting }));

      act(() => {
        observability.trackRoutingDecision({ executionId: 'exec-routed', candidatesConsidered: [] });
        observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-plain' });
      });

      const button = screen.getByRole('button', { name: 'View routing for execution exec-routed' });
      expect(button).toHaveTextContent('View routing');

      const plainRow = screen.getByTestId('recent-executions-row-exec-plain');
      expect(plainRow.querySelector('button')).toBeNull();
    });

    it('omits the "View routing" button when no onViewRouting callback is supplied, even though routing data exists', () => {
      const { controller, observability } = makeController();
      render(React.createElement(RecentExecutions, { controller }));

      act(() => {
        observability.trackRoutingDecision({ executionId: 'exec-routed', candidatesConsidered: [] });
      });

      const row = screen.getByTestId('recent-executions-row-exec-routed');
      expect(row.querySelector('button')).toBeNull();
      expect(row.querySelector('[data-status="info"]')).toHaveTextContent('Routed');
    });

    it('clicking "View routing" invokes onViewRouting with the executionId', () => {
      const { controller, observability } = makeController();
      const onViewRouting = vi.fn();
      render(React.createElement(RecentExecutions, { controller, onViewRouting }));

      act(() => {
        observability.trackRoutingDecision({ executionId: 'exec-routed', candidatesConsidered: [] });
      });

      fireEvent.click(screen.getByRole('button', { name: 'View routing for execution exec-routed' }));

      expect(onViewRouting).toHaveBeenCalledWith('exec-routed');
    });

    it('shows a "View guardrail" button, with an accessible name, only for a row with a guardrail denial and an onViewGuardrail callback', () => {
      const { controller, observability } = makeController();
      const onViewGuardrail = vi.fn();
      render(React.createElement(RecentExecutions, { controller, onViewGuardrail }));

      act(() => {
        observability.trackGuardrailDenial({ executionId: 'exec-denied', stage: 'input' });
      });

      const button = screen.getByRole('button', { name: 'View guardrail denial for execution exec-denied' });
      expect(button).toHaveTextContent('View guardrail');
    });

    it('clicking "View guardrail" invokes onViewGuardrail with the executionId', () => {
      const { controller, observability } = makeController();
      const onViewGuardrail = vi.fn();
      render(React.createElement(RecentExecutions, { controller, onViewGuardrail }));

      act(() => {
        observability.trackGuardrailDenial({ executionId: 'exec-denied', stage: 'output', code: 'output_too_large' });
      });

      fireEvent.click(screen.getByRole('button', { name: 'View guardrail denial for execution exec-denied' }));

      expect(onViewGuardrail).toHaveBeenCalledWith('exec-denied');
    });
  });

  it('preserves consumer-provided className alongside its own', () => {
    const { controller } = makeController();
    render(React.createElement(RecentExecutions, { controller, className: 'consumer-class' }));

    expect(screen.getByTestId('recent-executions')).toHaveClass('consumer-class');
  });

  it('uses a real table with real column headers for accessibility', () => {
    const { controller, observability } = makeController();
    render(React.createElement(RecentExecutions, { controller }));

    act(() => {
      observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-a11y' });
    });

    expect(screen.getByRole('columnheader', { name: 'Execution' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Status' })).toBeInTheDocument();
  });

  describe('execution inspection (Row 14L)', () => {
    it('shows an "Inspect" button on every row only when onInspectExecution is supplied', () => {
      const { controller, observability } = makeController();
      const onInspectExecution = vi.fn();
      render(React.createElement(RecentExecutions, { controller, onInspectExecution }));

      act(() => observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' }));

      expect(screen.getByRole('button', { name: 'Inspect execution exec-1' })).toBeInTheDocument();
    });

    it('omits the Inspect button when onInspectExecution is not supplied', () => {
      const { controller, observability } = makeController();
      render(React.createElement(RecentExecutions, { controller }));

      act(() => observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' }));

      expect(screen.queryByRole('button', { name: /Inspect/ })).not.toBeInTheDocument();
    });

    it('clicking "Inspect" invokes onInspectExecution with the executionId', () => {
      const { controller, observability } = makeController();
      const onInspectExecution = vi.fn();
      render(React.createElement(RecentExecutions, { controller, onInspectExecution }));

      act(() => observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' }));
      fireEvent.click(screen.getByRole('button', { name: 'Inspect execution exec-1' }));

      expect(onInspectExecution).toHaveBeenCalledWith('exec-1');
    });

    it('marks the selected row with aria-selected and relabels its button to "Inspecting" — a text cue, not color alone', () => {
      const { controller, observability } = makeController();
      render(React.createElement(RecentExecutions, { controller, onInspectExecution: vi.fn(), selectedExecutionId: 'exec-1' }));

      act(() => {
        observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' });
        observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-2' });
      });

      const selectedRow = screen.getByTestId('recent-executions-row-exec-1');
      const otherRow = screen.getByTestId('recent-executions-row-exec-2');
      expect(selectedRow).toHaveAttribute('aria-selected', 'true');
      expect(otherRow).toHaveAttribute('aria-selected', 'false');
      expect(screen.getByRole('button', { name: 'Inspecting execution exec-1' })).toHaveTextContent('Inspecting');
      expect(screen.getByRole('button', { name: 'Inspect execution exec-2' })).toHaveTextContent('Inspect');
    });

    it('every row remains keyboard-accessible via its real <button> Inspect control', () => {
      const { controller, observability } = makeController();
      render(React.createElement(RecentExecutions, { controller, onInspectExecution: vi.fn() }));

      act(() => observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' }));

      const button = screen.getByRole('button', { name: 'Inspect execution exec-1' });
      expect(button.tagName).toBe('BUTTON');
      button.focus();
      expect(document.activeElement).toBe(button);
    });
  });

  describe('status icons (Phase C)', () => {
    it('renders a check icon inside the success status badge', () => {
      const { controller, observability } = makeController();
      render(React.createElement(RecentExecutions, { controller }));

      act(() => observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' }));

      const badge = screen.getByTestId('recent-executions-row-exec-1').querySelector('[data-status="success"]')!;
      expect(badge.querySelector('svg')).toBeInTheDocument();
      expect(badge).toHaveTextContent('success');
    });

    it('renders an x icon inside the danger status badge', () => {
      const { controller, observability } = makeController();
      render(React.createElement(RecentExecutions, { controller }));

      act(() => observability.trackProvider({ provider: 'gemini', success: false, executionId: 'exec-err' }));

      const badge = screen.getByTestId('recent-executions-row-exec-err').querySelector('[data-status="danger"]')!;
      expect(badge.querySelector('svg')).toBeInTheDocument();
    });

    it('renders no icon inside the neutral status badge', () => {
      const { controller, observability } = makeController();
      render(React.createElement(RecentExecutions, { controller }));

      act(() => observability.trackDuration({ durationMs: 10, executionId: 'exec-pending' }));

      const badge = screen.getByTestId('recent-executions-row-exec-pending').querySelector('[data-status="neutral"]')!;
      expect(badge.querySelector('svg')).toBeNull();
      expect(badge).toHaveTextContent('—');
    });

    it('renders a check icon on the "Routed" signal, alongside its existing text', () => {
      const { controller, observability } = makeController();
      render(React.createElement(RecentExecutions, { controller }));

      act(() => observability.trackRoutingDecision({ executionId: 'exec-routed', candidatesConsidered: [] }));

      const signal = screen.getByTestId('recent-executions-row-exec-routed').querySelector('[data-status="info"]')!;
      expect(signal.querySelector('svg')).toBeInTheDocument();
      expect(signal).toHaveTextContent('Routed');
    });

    it('renders an x icon on the "Denied" signal, alongside its existing text', () => {
      const { controller, observability } = makeController();
      render(React.createElement(RecentExecutions, { controller }));

      act(() => observability.trackGuardrailDenial({ executionId: 'exec-denied', stage: 'input' }));

      const signal = screen.getByTestId('recent-executions-row-exec-denied').querySelector('[data-status="warning"]')!;
      expect(signal.querySelector('svg')).toBeInTheDocument();
      expect(signal).toHaveTextContent('Denied (input)');
    });
  });
});
