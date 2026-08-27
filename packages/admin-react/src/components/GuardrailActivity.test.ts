// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, act, cleanup, fireEvent } from '@testing-library/react';
import React from 'react';
import { AdminController } from '@aidex/admin';
import { ConnectionManager } from '@aidex/connections';
import { InMemoryAIFeatureControl } from '@aidex/ai-control';
import { ObservabilityBus } from '@aidex/observability';
import { GuardrailActivity } from './GuardrailActivity.js';

afterEach(cleanup);

function makeController(observability = new ObservabilityBus()) {
  const controller = new AdminController({
    connectionManager: new ConnectionManager(),
    aiControl: new InMemoryAIFeatureControl(),
    observability,
  });
  return { controller, observability };
}

describe('GuardrailActivity', () => {
  it('shows a healthy, positive empty state — never "No data" — when there are no denials', () => {
    const { controller } = makeController();
    render(React.createElement(GuardrailActivity, { controller }));

    const empty = screen.getByTestId('guardrail-activity-empty');
    expect(empty).toHaveTextContent('No guardrail denials observed');
    expect(empty).toHaveTextContent('Requests are passing guardrail checks.');
    expect(empty.textContent?.toLowerCase()).not.toContain('no data');
  });

  it('never fabricates a denial for visual purposes when there are none', () => {
    const { controller } = makeController();
    render(React.createElement(GuardrailActivity, { controller }));

    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByTestId('guardrail-activity-summary')).not.toBeInTheDocument();
  });

  it('renders an input denial with execution id, stage, and code', () => {
    const { controller, observability } = makeController();
    render(React.createElement(GuardrailActivity, { controller }));

    act(() => observability.trackGuardrailDenial({ executionId: 'exec-in', stage: 'input', code: 'content_too_large' }));

    const row = screen.getByTestId('guardrail-activity-row-exec-in');
    expect(row).toHaveTextContent('exec-in');
    expect(row.querySelector('[data-status="warning"]')).toHaveTextContent('INPUT');
    expect(row).toHaveTextContent('content_too_large');
  });

  it('renders an output denial', () => {
    const { controller, observability } = makeController();
    render(React.createElement(GuardrailActivity, { controller }));

    act(() => observability.trackGuardrailDenial({ executionId: 'exec-out', stage: 'output', code: 'output_too_large' }));

    const row = screen.getByTestId('guardrail-activity-row-exec-out');
    expect(row.querySelector('[data-status="warning"]')).toHaveTextContent('OUTPUT');
  });

  it('shows "—" for the optional code when the denial did not supply one', () => {
    const { controller, observability } = makeController();
    render(React.createElement(GuardrailActivity, { controller }));

    act(() => observability.trackGuardrailDenial({ executionId: 'exec-nocode', stage: 'input' }));

    expect(screen.getByTestId('guardrail-activity-row-exec-nocode')).toHaveTextContent('—');
  });

  it('renders multiple denied executions and an accurate summary count', () => {
    const { controller, observability } = makeController();
    render(React.createElement(GuardrailActivity, { controller }));

    act(() => {
      observability.trackGuardrailDenial({ executionId: 'exec-1', stage: 'input', code: 'a' });
      observability.trackGuardrailDenial({ executionId: 'exec-2', stage: 'output', code: 'b' });
      observability.trackGuardrailDenial({ executionId: 'exec-3', stage: 'input' });
    });

    expect(screen.getByTestId('guardrail-activity-summary')).toHaveTextContent('3 denials observed');
    expect(screen.getAllByRole('row')).toHaveLength(4); // header + 3
  });

  it('uses singular phrasing for exactly one denial', () => {
    const { controller, observability } = makeController();
    render(React.createElement(GuardrailActivity, { controller }));

    act(() => observability.trackGuardrailDenial({ executionId: 'exec-1', stage: 'input' }));

    expect(screen.getByTestId('guardrail-activity-summary')).toHaveTextContent('1 denial observed');
  });

  it('excludes executions with no guardrailDenial from the list', () => {
    const { controller, observability } = makeController();
    render(React.createElement(GuardrailActivity, { controller }));

    act(() => {
      observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-allowed' });
      observability.trackGuardrailDenial({ executionId: 'exec-denied', stage: 'input' });
    });

    expect(screen.queryByTestId('guardrail-activity-row-exec-allowed')).not.toBeInTheDocument();
    expect(screen.getByTestId('guardrail-activity-row-exec-denied')).toBeInTheDocument();
  });

  it('never renders a guardrail reason, even when smuggled through raw event metadata', () => {
    const { controller, observability } = makeController();
    render(React.createElement(GuardrailActivity, { controller }));
    const SECRET = 'SECRET_PROMPT_SHOULD_NEVER_APPEAR';

    act(() => {
      observability.emit({
        event: 'guardrail',
        metadata: { executionId: 'exec-1', stage: 'input', code: 'content_too_large', reason: SECRET },
      });
    });

    expect(document.body.innerHTML).not.toContain(SECRET);
  });

  it('never renders arbitrary extraneous fields injected onto the raw event', () => {
    const { controller, observability } = makeController();
    render(React.createElement(GuardrailActivity, { controller }));
    const SECRET = 'sk-guardrail-activity-secret';

    act(() => {
      observability.emit({
        event: 'guardrail',
        metadata: { executionId: 'exec-1', stage: 'input', code: 'x', promptSnippet: SECRET, apiKey: SECRET },
      });
    });

    expect(document.body.innerHTML).not.toContain(SECRET);
  });

  it('updates reactively when a new denial is observed', () => {
    const { controller, observability } = makeController();
    render(React.createElement(GuardrailActivity, { controller }));

    expect(screen.queryByRole('table')).not.toBeInTheDocument();

    act(() => observability.trackGuardrailDenial({ executionId: 'exec-live', stage: 'input', code: 'content_too_large' }));

    expect(screen.getByTestId('guardrail-activity-row-exec-live')).toBeInTheDocument();
  });

  it('preserves consumer-provided className', () => {
    const { controller } = makeController();
    render(React.createElement(GuardrailActivity, { controller, className: 'consumer-class' }));

    expect(screen.getByTestId('guardrail-activity')).toHaveClass('consumer-class');
  });

  it('uses real table headers for accessibility', () => {
    const { controller, observability } = makeController();
    render(React.createElement(GuardrailActivity, { controller }));

    act(() => observability.trackGuardrailDenial({ executionId: 'exec-1', stage: 'input' }));

    expect(screen.getByRole('columnheader', { name: 'Stage' })).toBeInTheDocument();
  });

  describe('Inspect action (Row 14Q)', () => {
    it('renders an "Inspect" button on every row, only when onInspectExecution is supplied', () => {
      const { controller, observability } = makeController();
      const onInspectExecution = vi.fn();
      act(() => observability.trackGuardrailDenial({ executionId: 'exec-1', stage: 'input' }));
      render(React.createElement(GuardrailActivity, { controller, onInspectExecution }));

      expect(screen.getByRole('button', { name: 'Inspect execution exec-1' })).toBeInTheDocument();
    });

    it('omits the Inspect button when onInspectExecution is not supplied', () => {
      const { controller, observability } = makeController();
      act(() => observability.trackGuardrailDenial({ executionId: 'exec-1', stage: 'input' }));
      render(React.createElement(GuardrailActivity, { controller }));

      expect(screen.queryByRole('button', { name: /Inspect/ })).not.toBeInTheDocument();
    });

    it('omits the Inspect button entirely in the empty state', () => {
      const { controller } = makeController();
      render(React.createElement(GuardrailActivity, { controller, onInspectExecution: vi.fn() }));

      expect(screen.getByTestId('guardrail-activity-empty')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Inspect/ })).not.toBeInTheDocument();
    });

    it('multiple denial rows each target their own real executionId', () => {
      const { controller, observability } = makeController();
      const onInspectExecution = vi.fn();
      act(() => {
        observability.trackGuardrailDenial({ executionId: 'exec-a', stage: 'input' });
        observability.trackGuardrailDenial({ executionId: 'exec-b', stage: 'output' });
      });
      render(React.createElement(GuardrailActivity, { controller, onInspectExecution }));

      fireEvent.click(screen.getByRole('button', { name: 'Inspect execution exec-a' }));
      expect(onInspectExecution).toHaveBeenLastCalledWith('exec-a');

      fireEvent.click(screen.getByRole('button', { name: 'Inspect execution exec-b' }));
      expect(onInspectExecution).toHaveBeenLastCalledWith('exec-b');
      expect(onInspectExecution).toHaveBeenCalledTimes(2);
    });

    it('is a real, keyboard-focusable <button>', () => {
      const { controller, observability } = makeController();
      act(() => observability.trackGuardrailDenial({ executionId: 'exec-1', stage: 'input' }));
      render(React.createElement(GuardrailActivity, { controller, onInspectExecution: vi.fn() }));

      const button = screen.getByRole('button', { name: 'Inspect execution exec-1' });
      expect(button.tagName).toBe('BUTTON');
      button.focus();
      expect(document.activeElement).toBe(button);
    });

    it('never renders reason/rawPrompt/apiKey/config, even smuggled through raw event metadata, alongside the new Inspect action', () => {
      const { controller, observability } = makeController();
      const SECRET = 'sk-guardrail-inspect-secret-should-never-appear';
      act(() =>
        observability.emit({
          event: 'guardrail',
          metadata: { executionId: 'exec-1', stage: 'input', code: 'x', reason: SECRET, apiKey: SECRET, config: { key: SECRET } },
        })
      );
      render(React.createElement(GuardrailActivity, { controller, onInspectExecution: vi.fn() }));

      expect(document.body.innerHTML).not.toContain(SECRET);
    });
  });

  describe('status icon (Phase C)', () => {
    it('renders an x icon inside the stage badge, alongside its existing text', () => {
      const { controller, observability } = makeController();
      render(React.createElement(GuardrailActivity, { controller }));

      act(() => observability.trackGuardrailDenial({ executionId: 'exec-in', stage: 'input', code: 'content_too_large' }));

      const badge = screen.getByTestId('guardrail-activity-row-exec-in').querySelector('[data-status="warning"]')!;
      expect(badge.querySelector('svg')).toBeInTheDocument();
      expect(badge).toHaveTextContent('INPUT');
    });
  });
});
