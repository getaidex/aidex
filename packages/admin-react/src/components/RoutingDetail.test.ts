// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, act, cleanup, fireEvent } from '@testing-library/react';
import React from 'react';
import { AdminController } from '@aidex/admin';
import type { AttemptMetadata, RoutingDecisionMetadata } from '@aidex/observability';
import { ConnectionManager } from '@aidex/connections';
import { InMemoryAIFeatureControl } from '@aidex/ai-control';
import { ObservabilityBus } from '@aidex/observability';
import { RoutingDetail } from './RoutingDetail.js';

afterEach(cleanup);

const CANDIDATE_A = { providerType: 'gemini', modelId: 'a' };
const CANDIDATE_B = { providerType: 'openai', modelId: 'b' };

function routingDecision(overrides: Partial<RoutingDecisionMetadata> = {}): RoutingDecisionMetadata {
  return { executionId: 'exec-1', candidatesConsidered: [CANDIDATE_A, CANDIDATE_B], selected: CANDIDATE_A, ...overrides };
}

function attempt(overrides: Partial<AttemptMetadata> = {}): AttemptMetadata {
  return {
    executionId: 'exec-1',
    candidate: CANDIDATE_A,
    outcome: 'success',
    durationMs: 42,
    startedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeController(observability = new ObservabilityBus()) {
  const controller = new AdminController({
    connectionManager: new ConnectionManager(),
    aiControl: new InMemoryAIFeatureControl(),
    observability,
  });
  return { controller, observability };
}

describe('RoutingDetail', () => {
  it('shows a neutral empty state when no observed execution has routing data', () => {
    const { controller } = makeController();
    render(React.createElement(RoutingDetail, { controller }));

    expect(screen.getByTestId('routing-detail-empty')).toHaveTextContent('No routing activity');
    expect(screen.queryByTestId('routing-detail-candidates')).not.toBeInTheDocument();
  });

  it('renders candidatesConsidered as explicit chips, never JSON.stringify', () => {
    const { controller, observability } = makeController();
    render(React.createElement(RoutingDetail, { controller }));

    act(() => observability.trackRoutingDecision(routingDecision()));

    const candidates = screen.getByTestId('routing-detail-candidates');
    expect(candidates).toHaveTextContent('gemini / a');
    expect(candidates).toHaveTextContent('openai / b');
    expect(document.body.innerHTML).not.toContain('{"providerType"');
  });

  it('renders the selected candidate clearly when present', () => {
    const { controller, observability } = makeController();
    render(React.createElement(RoutingDetail, { controller }));

    act(() => observability.trackRoutingDecision(routingDecision({ selected: CANDIDATE_B })));

    expect(screen.getByTestId('routing-detail-selected')).toHaveTextContent('openai / b');
  });

  it('honestly represents no selection, never inventing one, when every candidate was exhausted', () => {
    const { controller, observability } = makeController();
    render(React.createElement(RoutingDetail, { controller }));

    act(() => observability.trackRoutingDecision(routingDecision({ selected: undefined })));

    expect(screen.getByTestId('routing-detail-selected-none')).toHaveTextContent('No candidate selected');
    expect(screen.queryByTestId('routing-detail-selected')).not.toBeInTheDocument();
  });

  it('renders attempts in correct, non-fabricated order', () => {
    const { controller, observability } = makeController();
    render(React.createElement(RoutingDetail, { controller }));

    act(() => {
      observability.trackAttempt(attempt({ candidate: CANDIDATE_A, outcome: 'retry', attempt: 1 }));
      observability.trackAttempt(attempt({ candidate: CANDIDATE_A, outcome: 'fallback', attempt: 2 }));
      observability.trackAttempt(attempt({ candidate: CANDIDATE_B, outcome: 'success', attempt: 1 }));
      observability.trackRoutingDecision(routingDecision({ selected: CANDIDATE_B }));
    });

    const items = screen.getByTestId('routing-detail-attempts').querySelectorAll('li');
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent('retry');
    expect(items[1]).toHaveTextContent('fallback');
    expect(items[2]).toHaveTextContent('success');
    expect(items[0]).toHaveTextContent('1.');
    expect(items[1]).toHaveTextContent('2.');
    expect(items[2]).toHaveTextContent('3.');
  });

  it('uses only the four real AttemptOutcome values with semantic status treatment', () => {
    const { controller, observability } = makeController();
    render(React.createElement(RoutingDetail, { controller }));

    act(() => observability.trackAttempt(attempt({ outcome: 'exhausted' })));

    const badge = screen.getByTestId('routing-detail-attempts').querySelector('[data-status]');
    expect(badge).toHaveTextContent('exhausted');
    expect(badge).toHaveAttribute('data-status', 'danger');
  });

  it('renders retryable state only when the attempt actually provided one', () => {
    const { controller, observability } = makeController();
    render(React.createElement(RoutingDetail, { controller }));

    act(() => observability.trackAttempt(attempt({ outcome: 'retry', retryable: true })));

    expect(screen.getByTestId('routing-detail-attempts').querySelector('li')).toHaveTextContent('retryable');
  });

  it('omits retryable text for a successful attempt that never set it', () => {
    const { controller, observability } = makeController();
    render(React.createElement(RoutingDetail, { controller }));

    act(() => observability.trackAttempt(attempt({ outcome: 'success' })));

    const item = screen.getByTestId('routing-detail-attempts').querySelector('li');
    expect(item?.textContent).not.toContain('retryable');
    expect(item?.textContent).not.toContain('not retryable');
  });

  it('renders duration for every attempt', () => {
    const { controller, observability } = makeController();
    render(React.createElement(RoutingDetail, { controller }));

    act(() => observability.trackAttempt(attempt({ durationMs: 777 })));

    expect(screen.getByTestId('routing-detail-attempts').querySelector('li')).toHaveTextContent('777ms');
  });

  it('renders errorType only when present, never for a success attempt', () => {
    const { controller, observability } = makeController();
    render(React.createElement(RoutingDetail, { controller }));

    act(() => {
      // One execution: the component shows a single execution, so both rows must belong to it.
      observability.trackAttempt(attempt({ candidate: CANDIDATE_A, outcome: 'fallback', errorType: 'ProviderRateLimitError' }));
      observability.trackAttempt(attempt({ candidate: CANDIDATE_B, outcome: 'success' }));
    });

    const items = Array.from(screen.getByTestId('routing-detail-attempts').querySelectorAll('li'));
    expect(items).toHaveLength(2);
    const failed = items.find((item) => item.textContent?.includes('gemini / a'));
    const succeeded = items.find((item) => item.textContent?.includes('openai / b'));
    expect(failed).toHaveTextContent('ProviderRateLimitError');
    expect(succeeded).toHaveTextContent('success');
    expect(succeeded).not.toHaveTextContent('ProviderRateLimitError');
  });

  it('never renders an arbitrary/extraneous field injected onto the raw event metadata', () => {
    const { controller, observability } = makeController();
    render(React.createElement(RoutingDetail, { controller }));
    const SECRET = 'sk-routing-secret-should-never-appear';

    act(() => {
      observability.emit({
        event: 'attempt',
        metadata: { executionId: 'exec-1', candidate: CANDIDATE_A, outcome: 'success', durationMs: 1, startedAt: 'x', rawPrompt: SECRET },
      });
    });

    expect(document.body.innerHTML).not.toContain(SECRET);
  });

  describe('executionId targeting', () => {
    it('defaults to the most recently observed execution with routing data when unset', () => {
      vi.useFakeTimers();
      try {
        const { controller, observability } = makeController();
        render(React.createElement(RoutingDetail, { controller }));

        act(() => observability.trackRoutingDecision(routingDecision({ executionId: 'exec-old', selected: CANDIDATE_A })));
        act(() => vi.advanceTimersByTime(1000));
        act(() => observability.trackRoutingDecision(routingDecision({ executionId: 'exec-new', selected: CANDIDATE_B })));

        expect(screen.getByTestId('routing-detail-selected')).toHaveTextContent('openai / b');
      } finally {
        vi.useRealTimers();
      }
    });

    it('shows the explicitly requested execution when executionId prop is set', () => {
      const { controller, observability } = makeController();
      act(() => {
        observability.trackRoutingDecision(routingDecision({ executionId: 'exec-a', selected: CANDIDATE_A }));
        observability.trackRoutingDecision(routingDecision({ executionId: 'exec-b', selected: CANDIDATE_B }));
      });

      render(React.createElement(RoutingDetail, { controller, executionId: 'exec-a' }));

      expect(screen.getByTestId('routing-detail-selected')).toHaveTextContent('gemini / a');
    });

    it('shows the targeted-empty state for an executionId with no routing data, without reconstructing from provider fields', () => {
      const { controller, observability } = makeController();
      act(() => observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-no-routing' }));

      render(React.createElement(RoutingDetail, { controller, executionId: 'exec-no-routing' }));

      expect(screen.getByTestId('routing-detail-empty')).toHaveTextContent('no Gateway routing data');
    });
  });

  it('updates reactively when new routing/attempt events arrive on the same subscription', () => {
    const { controller, observability } = makeController();
    render(React.createElement(RoutingDetail, { controller }));

    expect(screen.queryByTestId('routing-detail-candidates')).not.toBeInTheDocument();

    act(() => observability.trackRoutingDecision(routingDecision()));

    expect(screen.getByTestId('routing-detail-candidates')).toBeInTheDocument();
  });

  it('preserves consumer-provided className', () => {
    const { controller } = makeController();
    render(React.createElement(RoutingDetail, { controller, className: 'consumer-class' }));

    expect(screen.getByTestId('routing-detail')).toHaveClass('consumer-class');
  });

  describe('Inspect action (Row 14Q)', () => {
    it('renders an "Inspect" button for the shown execution, only when onInspectExecution is supplied', () => {
      const { controller, observability } = makeController();
      const onInspectExecution = vi.fn();
      act(() => observability.trackRoutingDecision(routingDecision({ executionId: 'exec-1' })));
      render(React.createElement(RoutingDetail, { controller, onInspectExecution }));

      expect(screen.getByRole('button', { name: 'Inspect execution exec-1' })).toBeInTheDocument();
    });

    it('omits the Inspect button when onInspectExecution is not supplied', () => {
      const { controller, observability } = makeController();
      act(() => observability.trackRoutingDecision(routingDecision({ executionId: 'exec-1' })));
      render(React.createElement(RoutingDetail, { controller }));

      expect(screen.queryByRole('button', { name: /Inspect/ })).not.toBeInTheDocument();
    });

    it('omits the Inspect button entirely in the empty state — never invents an executionId to target', () => {
      const { controller } = makeController();
      const onInspectExecution = vi.fn();
      render(React.createElement(RoutingDetail, { controller, onInspectExecution }));

      expect(screen.getByTestId('routing-detail-empty')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Inspect/ })).not.toBeInTheDocument();
    });

    it('clicking Inspect invokes onInspectExecution with the exact executionId being shown', () => {
      const { controller, observability } = makeController();
      const onInspectExecution = vi.fn();
      act(() => observability.trackRoutingDecision(routingDecision({ executionId: 'exec-specific' })));
      render(React.createElement(RoutingDetail, { controller, executionId: 'exec-specific', onInspectExecution }));

      fireEvent.click(screen.getByRole('button', { name: 'Inspect execution exec-specific' }));

      expect(onInspectExecution).toHaveBeenCalledWith('exec-specific');
      expect(onInspectExecution).toHaveBeenCalledTimes(1);
    });

    it('is a real, keyboard-focusable <button>', () => {
      const { controller, observability } = makeController();
      act(() => observability.trackRoutingDecision(routingDecision({ executionId: 'exec-1' })));
      render(React.createElement(RoutingDetail, { controller, onInspectExecution: vi.fn() }));

      const button = screen.getByRole('button', { name: 'Inspect execution exec-1' });
      expect(button.tagName).toBe('BUTTON');
      button.focus();
      expect(document.activeElement).toBe(button);
    });
  });

  describe('headingLevel (production patch #2)', () => {
    it('defaults to h2 + h3 subsections, matching standalone/section usage', () => {
      const { controller, observability } = makeController();
      act(() => observability.trackRoutingDecision(routingDecision({ executionId: 'exec-1' })));
      render(React.createElement(RoutingDetail, { controller }));

      expect(screen.getByRole('heading', { level: 2, name: 'Routing Activity' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 3, name: 'Candidates considered' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 3, name: 'Attempts' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 3, name: 'Selected' })).toBeInTheDocument();
    });

    it('headingLevel=3 renders h3 + h4 subsections, for composition inside a host that already has its own h2', () => {
      const { controller, observability } = makeController();
      act(() => observability.trackRoutingDecision(routingDecision({ executionId: 'exec-1' })));
      render(React.createElement(RoutingDetail, { controller, headingLevel: 3 }));

      expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 3, name: 'Routing Activity' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 4, name: 'Candidates considered' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 4, name: 'Attempts' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 4, name: 'Selected' })).toBeInTheDocument();
    });

    it('headingLevel=3 applies to the empty state\'s heading too', () => {
      const { controller } = makeController();
      render(React.createElement(RoutingDetail, { controller, headingLevel: 3 }));

      expect(screen.getByRole('heading', { level: 3, name: 'Routing Activity' })).toBeInTheDocument();
      expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument();
    });

    it('subsection headings keep the same visual class (aidex-h3) regardless of level, so headingLevel never changes rendered size', () => {
      const { controller, observability } = makeController();
      act(() => observability.trackRoutingDecision(routingDecision({ executionId: 'exec-1' })));
      render(React.createElement(RoutingDetail, { controller, headingLevel: 3 }));

      expect(screen.getByRole('heading', { level: 4, name: 'Candidates considered' })).toHaveClass('aidex-h3');
    });
  });
});
