// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, act, cleanup, fireEvent } from '@testing-library/react';
import React from 'react';
import { AdminController } from '@aidex/admin';
import { ConnectionManager } from '@aidex/connections';
import { InMemoryAIFeatureControl } from '@aidex/ai-control';
import { ObservabilityBus } from '@aidex/observability';
import { ControlCenter } from './ControlCenter.js';

afterEach(cleanup);

function makeController(observability = new ObservabilityBus()) {
  const connectionManager = new ConnectionManager();
  const controller = new AdminController({
    connectionManager,
    aiControl: new InMemoryAIFeatureControl(),
    observability,
  });
  return { controller, observability, connectionManager };
}

describe('ControlCenter', () => {
  it('defaults to the Overview section', () => {
    const { controller } = makeController();
    render(React.createElement(ControlCenter, { controller }));

    expect(screen.getByTestId('control-center-nav-overview')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByTestId('overview')).toBeInTheDocument();
    expect(screen.getByTestId('control-center-current-section')).toHaveTextContent('Overview');
  });

  it('renders real Overview data through the composed Overview component, not duplicated markup', () => {
    const { controller, observability } = makeController();
    render(React.createElement(ControlCenter, { controller }));

    act(() => observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-real' }));

    expect(screen.getByTestId('overview-executions-value')).toHaveTextContent('1');
  });

  it('clicking "Executions" switches to RecentExecutions and updates active nav state', () => {
    const { controller } = makeController();
    render(React.createElement(ControlCenter, { controller }));

    fireEvent.click(screen.getByTestId('control-center-nav-executions'));

    expect(screen.getByTestId('recent-executions')).toBeInTheDocument();
    expect(screen.queryByTestId('overview')).not.toBeInTheDocument();
    expect(screen.getByTestId('control-center-nav-executions')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByTestId('control-center-nav-overview')).not.toHaveAttribute('aria-current');
  });

  describe('execution inspection workflow (Row 14L)', () => {
    it('does not render the inspector until an execution is inspected', () => {
      const { controller, observability } = makeController();
      render(React.createElement(ControlCenter, { controller }));
      fireEvent.click(screen.getByTestId('control-center-nav-executions'));

      act(() => observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' }));

      expect(screen.queryByTestId('execution-inspector')).not.toBeInTheDocument();
    });

    it('clicking Inspect opens the inspector showing the correct execution', () => {
      const { controller, observability } = makeController();
      render(React.createElement(ControlCenter, { controller }));
      fireEvent.click(screen.getByTestId('control-center-nav-executions'));

      act(() => {
        observability.trackProvider({ provider: 'gemini', requestedModel: 'gemini-2.0-flash', success: true, executionId: 'exec-1' });
        observability.trackProvider({ provider: 'openai', requestedModel: 'gpt-4o', success: true, executionId: 'exec-2' });
      });

      fireEvent.click(screen.getByRole('button', { name: 'Inspect execution exec-1' }));

      expect(screen.getByTestId('execution-inspector')).toHaveTextContent('exec-1');
      expect(screen.getByTestId('execution-inspector')).toHaveTextContent('gemini-2.0-flash');
      expect(screen.getByTestId('execution-inspector')).not.toHaveTextContent('gpt-4o');
    });

    it('switching to inspect a different execution updates the displayed detail', () => {
      const { controller, observability } = makeController();
      render(React.createElement(ControlCenter, { controller }));
      fireEvent.click(screen.getByTestId('control-center-nav-executions'));

      act(() => {
        observability.trackProvider({ provider: 'gemini', requestedModel: 'gemini-2.0-flash', success: true, executionId: 'exec-1' });
        observability.trackProvider({ provider: 'openai', requestedModel: 'gpt-4o', success: true, executionId: 'exec-2' });
      });

      fireEvent.click(screen.getByRole('button', { name: 'Inspect execution exec-1' }));
      expect(screen.getByTestId('execution-inspector')).toHaveTextContent('gemini-2.0-flash');

      fireEvent.click(screen.getByRole('button', { name: 'Inspect execution exec-2' }));
      expect(screen.getByTestId('execution-inspector')).toHaveTextContent('gpt-4o');
      expect(screen.getByTestId('execution-inspector')).not.toHaveTextContent('gemini-2.0-flash');
    });

    it('the "Close inspection" button closes the inspector', () => {
      const { controller, observability } = makeController();
      render(React.createElement(ControlCenter, { controller }));
      fireEvent.click(screen.getByTestId('control-center-nav-executions'));

      act(() => observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' }));
      fireEvent.click(screen.getByRole('button', { name: 'Inspect execution exec-1' }));
      expect(screen.getByTestId('execution-inspector')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Close inspection' }));

      expect(screen.queryByTestId('execution-inspector')).not.toBeInTheDocument();
    });

    it('clicking "Inspecting" again toggles the inspector closed', () => {
      const { controller, observability } = makeController();
      render(React.createElement(ControlCenter, { controller }));
      fireEvent.click(screen.getByTestId('control-center-nav-executions'));

      act(() => observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' }));
      fireEvent.click(screen.getByRole('button', { name: 'Inspect execution exec-1' }));
      expect(screen.getByTestId('execution-inspector')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Inspecting execution exec-1' }));

      expect(screen.queryByTestId('execution-inspector')).not.toBeInTheDocument();
    });

    it('sets data-has-selection on the workspace layout to drive the responsive split, CSS only', () => {
      const { controller, observability } = makeController();
      render(React.createElement(ControlCenter, { controller }));
      fireEvent.click(screen.getByTestId('control-center-nav-executions'));

      const workspace = screen.getByTestId('recent-executions').parentElement;
      expect(workspace).toHaveAttribute('data-has-selection', 'false');

      act(() => observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' }));
      fireEvent.click(screen.getByRole('button', { name: 'Inspect execution exec-1' }));

      expect(workspace).toHaveAttribute('data-has-selection', 'true');
    });

    it('the inspector reflects new controller data reactively while open', () => {
      const { controller, observability } = makeController();
      render(React.createElement(ControlCenter, { controller }));
      fireEvent.click(screen.getByTestId('control-center-nav-executions'));

      act(() => observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' }));
      fireEvent.click(screen.getByRole('button', { name: 'Inspect execution exec-1' }));

      expect(screen.getByTestId('execution-inspector')).not.toHaveTextContent('250ms');
      act(() => observability.trackDuration({ durationMs: 250, executionId: 'exec-1' }));

      expect(screen.getByTestId('execution-inspector')).toHaveTextContent('250ms');
    });
  });

  describe('no dead View routing/View guardrail controls (Row 14N)', () => {
    it('never renders a "View routing" button anywhere in the assembled Control Center, even when routing data exists', () => {
      const { controller, observability } = makeController();
      render(React.createElement(ControlCenter, { controller }));

      act(() =>
        observability.trackRoutingDecision({ executionId: 'exec-routed', candidatesConsidered: [{ providerType: 'gemini', modelId: 'a' }] })
      );

      expect(screen.queryByRole('button', { name: /View routing/ })).not.toBeInTheDocument();

      fireEvent.click(screen.getByTestId('control-center-nav-executions'));
      expect(screen.queryByRole('button', { name: /View routing/ })).not.toBeInTheDocument();
    });

    it('never renders a "View guardrail" button anywhere in the assembled Control Center, even when a denial exists', () => {
      const { controller, observability } = makeController();
      render(React.createElement(ControlCenter, { controller }));

      act(() => observability.trackGuardrailDenial({ executionId: 'exec-denied', stage: 'input' }));

      expect(screen.queryByRole('button', { name: /View guardrail/ })).not.toBeInTheDocument();

      fireEvent.click(screen.getByTestId('control-center-nav-executions'));
      expect(screen.queryByRole('button', { name: /View guardrail/ })).not.toBeInTheDocument();
    });

    it('Inspect remains the only row-level action, on both Overview and the dedicated Executions section', () => {
      const { controller, observability } = makeController();
      render(React.createElement(ControlCenter, { controller }));
      act(() => {
        observability.trackRoutingDecision({ executionId: 'exec-1', candidatesConsidered: [] });
        observability.trackGuardrailDenial({ executionId: 'exec-1', stage: 'input' });
      });

      const overviewRow = screen.getByTestId('recent-executions-row-exec-1');
      expect(overviewRow.querySelectorAll('button')).toHaveLength(1);
      expect(overviewRow.querySelector('button')).toHaveTextContent('Inspect');

      fireEvent.click(screen.getByTestId('control-center-nav-executions'));
      const executionsRow = screen.getByTestId('recent-executions-row-exec-1');
      expect(executionsRow.querySelectorAll('button')).toHaveLength(1);
      expect(executionsRow.querySelector('button')).toHaveTextContent('Inspect');
    });
  });

  describe('execution inspection from Overview (Row 14N)', () => {
    it('renders an "Inspect" button on Overview\'s embedded Recent Executions', () => {
      const { controller, observability } = makeController();
      render(React.createElement(ControlCenter, { controller }));

      act(() => observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' }));

      expect(screen.getByRole('button', { name: 'Inspect execution exec-1' })).toBeInTheDocument();
    });

    it('clicking Inspect from Overview opens the same ExecutionInspector, showing the correct execution', () => {
      const { controller, observability } = makeController();
      render(React.createElement(ControlCenter, { controller }));

      act(() =>
        observability.trackProvider({ provider: 'gemini', requestedModel: 'gemini-2.0-flash', success: true, executionId: 'exec-1' })
      );
      fireEvent.click(screen.getByRole('button', { name: 'Inspect execution exec-1' }));

      expect(screen.getByTestId('execution-inspector')).toHaveTextContent('exec-1');
      expect(screen.getByTestId('execution-inspector')).toHaveTextContent('gemini-2.0-flash');
    });

    it('routing and guardrail detail still appear through the Inspector when opened from Overview', () => {
      const { controller, observability } = makeController();
      render(React.createElement(ControlCenter, { controller }));

      act(() =>
        observability.trackRoutingDecision({
          executionId: 'exec-routed',
          candidatesConsidered: [{ providerType: 'gemini', modelId: 'a' }],
          selected: { providerType: 'gemini', modelId: 'a' },
        })
      );
      fireEvent.click(screen.getByRole('button', { name: 'Inspect execution exec-routed' }));

      expect(screen.getByTestId('routing-detail-selected')).toHaveTextContent('gemini / a');
    });

    it('"Close inspection" from Overview closes the inspector and is keyboard accessible', () => {
      const { controller, observability } = makeController();
      render(React.createElement(ControlCenter, { controller }));

      act(() => observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' }));
      const inspectButton = screen.getByRole('button', { name: 'Inspect execution exec-1' });
      expect(inspectButton.tagName).toBe('BUTTON');
      fireEvent.click(inspectButton);
      expect(screen.getByTestId('execution-inspector')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Close inspection' }));

      expect(screen.queryByTestId('execution-inspector')).not.toBeInTheDocument();
    });

    it('selection made on Overview is still reflected after navigating to the Executions section', () => {
      const { controller, observability } = makeController();
      render(React.createElement(ControlCenter, { controller }));

      act(() => observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' }));
      fireEvent.click(screen.getByRole('button', { name: 'Inspect execution exec-1' }));
      expect(screen.getByTestId('execution-inspector')).toBeInTheDocument();

      fireEvent.click(screen.getByTestId('control-center-nav-executions'));

      expect(screen.getByTestId('execution-inspector')).toHaveTextContent('exec-1');
      expect(screen.getByRole('button', { name: 'Inspecting execution exec-1' })).toBeInTheDocument();
    });

    it('selection made on the Executions section is still reflected after navigating back to Overview', () => {
      const { controller, observability } = makeController();
      render(React.createElement(ControlCenter, { controller }));
      fireEvent.click(screen.getByTestId('control-center-nav-executions'));

      act(() => observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' }));
      fireEvent.click(screen.getByRole('button', { name: 'Inspect execution exec-1' }));

      fireEvent.click(screen.getByTestId('control-center-nav-overview'));

      expect(screen.getByTestId('execution-inspector')).toHaveTextContent('exec-1');
      expect(screen.getByRole('button', { name: 'Inspecting execution exec-1' })).toBeInTheDocument();
    });
  });

  describe('Routing/Guardrail -> Execution Inspector navigation (Row 14Q)', () => {
    it('clicking Inspect from Routing switches to the Executions section and opens the existing Execution Inspector for the correct execution', () => {
      const { controller, observability } = makeController();
      act(() =>
        observability.trackRoutingDecision({
          executionId: 'exec-routed',
          candidatesConsidered: [{ providerType: 'gemini', modelId: 'a' }],
          selected: { providerType: 'gemini', modelId: 'a' },
        })
      );
      render(React.createElement(ControlCenter, { controller }));
      fireEvent.click(screen.getByTestId('control-center-nav-routing'));

      fireEvent.click(screen.getByRole('button', { name: 'Inspect execution exec-routed' }));

      expect(screen.getByTestId('control-center-nav-executions')).toHaveAttribute('aria-current', 'page');
      expect(screen.getByTestId('control-center-current-section')).toHaveTextContent('Executions');
      expect(screen.getByTestId('execution-inspector')).toHaveTextContent('exec-routed');
    });

    it('clicking Inspect from Guardrails switches to the Executions section and opens the existing Execution Inspector for the correct execution', () => {
      const { controller, observability } = makeController();
      act(() => observability.trackGuardrailDenial({ executionId: 'exec-denied', stage: 'input', code: 'content_too_large' }));
      render(React.createElement(ControlCenter, { controller }));
      fireEvent.click(screen.getByTestId('control-center-nav-guardrails'));

      fireEvent.click(screen.getByRole('button', { name: 'Inspect execution exec-denied' }));

      expect(screen.getByTestId('control-center-nav-executions')).toHaveAttribute('aria-current', 'page');
      expect(screen.getByTestId('control-center-current-section')).toHaveTextContent('Executions');
      expect(screen.getByTestId('execution-inspector')).toHaveTextContent('exec-denied');
    });

    it('Routing/Guardrail Inspect never creates a second inspector — exactly one exists in the assembled Control Center', () => {
      const { controller, observability } = makeController();
      act(() => observability.trackGuardrailDenial({ executionId: 'exec-denied', stage: 'input' }));
      render(React.createElement(ControlCenter, { controller }));
      fireEvent.click(screen.getByTestId('control-center-nav-guardrails'));

      fireEvent.click(screen.getByRole('button', { name: 'Inspect execution exec-denied' }));

      expect(screen.getAllByTestId('execution-inspector')).toHaveLength(1);
    });

    it('Routing itself never renders a second, inline inspector — the destination is the existing Executions workspace only', () => {
      const { controller, observability } = makeController();
      act(() =>
        observability.trackRoutingDecision({ executionId: 'exec-routed', candidatesConsidered: [{ providerType: 'gemini', modelId: 'a' }] })
      );
      render(React.createElement(ControlCenter, { controller }));
      fireEvent.click(screen.getByTestId('control-center-nav-routing'));

      expect(screen.queryByTestId('execution-inspector')).not.toBeInTheDocument();
    });

    it('the selected execution persists correctly after navigating from Routing to Overview', () => {
      const { controller, observability } = makeController();
      act(() =>
        observability.trackRoutingDecision({ executionId: 'exec-routed', candidatesConsidered: [{ providerType: 'gemini', modelId: 'a' }] })
      );
      render(React.createElement(ControlCenter, { controller }));
      fireEvent.click(screen.getByTestId('control-center-nav-routing'));
      fireEvent.click(screen.getByRole('button', { name: 'Inspect execution exec-routed' }));

      fireEvent.click(screen.getByTestId('control-center-nav-overview'));

      expect(screen.getByTestId('execution-inspector')).toHaveTextContent('exec-routed');
      expect(screen.getByRole('button', { name: 'Inspecting execution exec-routed' })).toBeInTheDocument();
    });

    it('existing Overview -> Inspect and Executions -> Inspect (Row 14N) still work unchanged', () => {
      const { controller, observability } = makeController();
      act(() => observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' }));
      render(React.createElement(ControlCenter, { controller }));

      fireEvent.click(screen.getByRole('button', { name: 'Inspect execution exec-1' }));
      expect(screen.getByTestId('execution-inspector')).toHaveTextContent('exec-1');

      fireEvent.click(screen.getByTestId('control-center-nav-executions'));
      expect(screen.getByTestId('execution-inspector')).toHaveTextContent('exec-1');
    });

    it('the mobile drawer remains fully functional after a Routing -> Inspect navigation', () => {
      const { controller, observability } = makeController();
      act(() =>
        observability.trackRoutingDecision({ executionId: 'exec-routed', candidatesConsidered: [{ providerType: 'gemini', modelId: 'a' }] })
      );
      render(React.createElement(ControlCenter, { controller }));
      fireEvent.click(screen.getByTestId('control-center-nav-routing'));
      fireEvent.click(screen.getByRole('button', { name: 'Inspect execution exec-routed' }));

      fireEvent.click(screen.getByTestId('control-center-menu-button'));
      expect(screen.getByTestId('control-center-menu-button')).toHaveAttribute('aria-expanded', 'true');

      fireEvent.keyDown(document, { key: 'Escape' });
      expect(screen.getByTestId('control-center-menu-button')).toHaveAttribute('aria-expanded', 'false');
    });
  });

  describe('shell heading (Row 14N)', () => {
    it.each(['overview', 'executions', 'routing', 'guardrails', 'connections', 'providers', 'ai-control', 'observability'] as const)(
      'exactly one h1 exists when the %s section is active',
      (section) => {
        const { controller } = makeController();
        render(React.createElement(ControlCenter, { controller }));
        fireEvent.click(screen.getByTestId(`control-center-nav-${section}`));

        expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
      }
    );

    it('the persistent h1 reads "AI Control Center" and stays present across navigation', () => {
      const { controller } = makeController();
      render(React.createElement(ControlCenter, { controller }));

      expect(screen.getByRole('heading', { level: 1, name: 'AI Control Center' })).toBeInTheDocument();

      fireEvent.click(screen.getByTestId('control-center-nav-connections'));

      expect(screen.getByRole('heading', { level: 1, name: 'AI Control Center' })).toBeInTheDocument();
    });
  });

  describe('heading hierarchy validity (Row 14P)', () => {
    const SECTION_H2: Record<string, string> = {
      overview: 'AI Control Center',
      executions: 'Recent Executions',
      routing: 'Routing Activity',
      guardrails: 'Guardrail Activity',
      connections: 'Connections',
      providers: 'Providers',
      'ai-control': 'AI Control',
      observability: 'Observability',
    };

    it.each(Object.keys(SECTION_H2))('the %s section has its own real h2 section heading, nested under the shell h1', (section) => {
      const { controller } = makeController();
      render(React.createElement(ControlCenter, { controller }));
      fireEvent.click(screen.getByTestId(`control-center-nav-${section}`));

      expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 2, name: SECTION_H2[section] })).toBeInTheDocument();
    });

    it('AI Control\'s h3 ("Feature Overrides") is preceded by its own h2 ("AI Control") — no orphaned heading level', () => {
      const { controller } = makeController();
      render(React.createElement(ControlCenter, { controller }));
      fireEvent.click(screen.getByTestId('control-center-nav-ai-control'));

      const headings = screen.getAllByRole('heading');
      const levels = headings.map((heading) => Number(heading.tagName.slice(1)));
      const h3Index = levels.indexOf(3);
      expect(h3Index).toBeGreaterThan(-1);
      // Every heading before the h3 includes at least one h2 — no jump straight from h1 to h3.
      expect(levels.slice(0, h3Index)).toContain(2);
    });

    it('Routing\'s h3s ("Candidates considered"/"Attempts"/"Selected") are preceded by their own h2 ("Routing Activity")', () => {
      const { controller, observability } = makeController();
      act(() =>
        observability.trackRoutingDecision({
          executionId: 'exec-routed',
          candidatesConsidered: [{ providerType: 'gemini', modelId: 'a' }],
          selected: { providerType: 'gemini', modelId: 'a' },
        })
      );
      render(React.createElement(ControlCenter, { controller }));
      fireEvent.click(screen.getByTestId('control-center-nav-routing'));

      const headings = screen.getAllByRole('heading');
      const levels = headings.map((heading) => Number(heading.tagName.slice(1)));
      const firstH3Index = levels.indexOf(3);
      expect(firstH3Index).toBeGreaterThan(-1);
      expect(levels.slice(0, firstH3Index)).toContain(2);
    });

    it('cross-framework parity: the Routing section heading reads "Routing Activity", matching @aidex/admin-elements\' <aidex-routing-activity> — not "Routing Detail"', () => {
      const { controller } = makeController();
      render(React.createElement(ControlCenter, { controller }));
      fireEvent.click(screen.getByTestId('control-center-nav-routing'));

      expect(screen.getByRole('heading', { level: 2, name: 'Routing Activity' })).toBeInTheDocument();
      expect(screen.queryByRole('heading', { level: 2, name: 'Routing Detail' })).not.toBeInTheDocument();
    });

    it('no heading level jumps directly from h1 to h3 anywhere — h2 always appears first', () => {
      const { controller } = makeController();
      render(React.createElement(ControlCenter, { controller }));
      fireEvent.click(screen.getByTestId('control-center-nav-ai-control'));

      const headings = screen.getAllByRole('heading');
      const levels = headings.map((heading) => Number(heading.tagName.slice(1)));
      expect(levels[0]).toBe(1);
      // The first non-h1 heading encountered must be h2, not h3+.
      const firstAfterH1 = levels.slice(1).find((level) => level !== 1);
      expect(firstAfterH1).toBe(2);
    });
  });

  describe('Execution Inspector nested Routing Activity heading hierarchy (production patch #2)', () => {
    function openInspectorWithRouting() {
      const { controller, observability } = makeController();
      act(() =>
        observability.trackRoutingDecision({
          executionId: 'exec-routed',
          candidatesConsidered: [{ providerType: 'gemini', modelId: 'a' }],
          selected: { providerType: 'gemini', modelId: 'a' },
        })
      );
      render(React.createElement(ControlCenter, { controller }));
      fireEvent.click(screen.getByRole('button', { name: 'Inspect execution exec-routed' }));
      return { controller, observability };
    }

    it('the Inspector has exactly one h2 — the nested Routing Activity heading is demoted to h3, not a second h2', () => {
      openInspectorWithRouting();

      expect(screen.getAllByRole('heading', { level: 2, name: 'Execution Inspector' })).toHaveLength(1);
      expect(screen.queryByRole('heading', { level: 2, name: 'Routing Activity' })).not.toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 3, name: 'Routing Activity' })).toBeInTheDocument();
    });

    it('the nested Routing Activity\'s own subsections render as h4, one level below its own h3', () => {
      openInspectorWithRouting();

      expect(screen.getByRole('heading', { level: 4, name: 'Candidates considered' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 4, name: 'Attempts' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 4, name: 'Selected' })).toBeInTheDocument();
      expect(screen.queryByRole('heading', { level: 3, name: 'Candidates considered' })).not.toBeInTheDocument();
    });

    it('exactly one h1 exists with the Inspector open, and no heading level ever jumps by more than one', () => {
      openInspectorWithRouting();

      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);

      const levels = screen.getAllByRole('heading').map((heading) => Number(heading.tagName.slice(1)));
      for (let i = 1; i < levels.length; i++) {
        expect(levels[i] - levels[i - 1]).toBeLessThanOrEqual(1);
      }
    });

    it('standalone Routing (not nested in the Inspector) is unaffected — still h2 + h3, never demoted', () => {
      const { controller, observability } = makeController();
      act(() =>
        observability.trackRoutingDecision({
          executionId: 'exec-routed',
          candidatesConsidered: [{ providerType: 'gemini', modelId: 'a' }],
          selected: { providerType: 'gemini', modelId: 'a' },
        })
      );
      render(React.createElement(ControlCenter, { controller }));
      fireEvent.click(screen.getByTestId('control-center-nav-routing'));

      expect(screen.getByRole('heading', { level: 2, name: 'Routing Activity' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 3, name: 'Candidates considered' })).toBeInTheDocument();
      expect(screen.queryByRole('heading', { level: 4 })).not.toBeInTheDocument();
    });
  });

  it('clicking "Routing" renders the real RoutingDetail with real data', () => {
    const { controller, observability } = makeController();
    act(() =>
      observability.trackRoutingDecision({
        executionId: 'exec-routed',
        candidatesConsidered: [{ providerType: 'gemini', modelId: 'a' }],
        selected: { providerType: 'gemini', modelId: 'a' },
      })
    );
    render(React.createElement(ControlCenter, { controller }));

    fireEvent.click(screen.getByTestId('control-center-nav-routing'));

    expect(screen.getByTestId('routing-detail-selected')).toHaveTextContent('gemini / a');
  });

  it('clicking "Guardrails" renders the real GuardrailActivity with real data', () => {
    const { controller, observability } = makeController();
    act(() => observability.trackGuardrailDenial({ executionId: 'exec-denied', stage: 'input', code: 'content_too_large' }));
    render(React.createElement(ControlCenter, { controller }));

    fireEvent.click(screen.getByTestId('control-center-nav-guardrails'));

    expect(screen.getByTestId('guardrail-activity-row-exec-denied')).toBeInTheDocument();
  });

  it('the topbar current-section label updates on navigation', () => {
    const { controller } = makeController();
    render(React.createElement(ControlCenter, { controller }));

    fireEvent.click(screen.getByTestId('control-center-nav-guardrails'));

    expect(screen.getByTestId('control-center-current-section')).toHaveTextContent('Guardrails');
  });

  it('clicking "Connections" renders the real ConnectionsGrid with real data', () => {
    const { controller, connectionManager } = makeController();
    connectionManager.register({ id: 'primary', providerType: 'gemini', config: {} });
    render(React.createElement(ControlCenter, { controller }));

    fireEvent.click(screen.getByTestId('control-center-nav-connections'));

    expect(screen.getByTestId('connections-grid-item-primary')).toBeInTheDocument();
  });

  it('clicking "Providers" renders the real ProvidersGrid with real data', () => {
    const { controller, connectionManager } = makeController();
    connectionManager.register({ id: 'primary', providerType: 'gemini', config: {} });
    render(React.createElement(ControlCenter, { controller }));

    fireEvent.click(screen.getByTestId('control-center-nav-providers'));

    expect(screen.getByTestId('providers-grid-item-primary')).toBeInTheDocument();
  });

  it('clicking "AI Control" renders the real AIControlPanel with real data', () => {
    const { controller } = makeController();
    render(React.createElement(ControlCenter, { controller }));

    fireEvent.click(screen.getByTestId('control-center-nav-ai-control'));

    expect(screen.getByTestId('ai-control-panel-global-value')).toHaveTextContent('Enabled');
  });

  it('clicking "Observability" renders the real ObservabilityPanel with real data', () => {
    const { controller, observability } = makeController();
    render(React.createElement(ControlCenter, { controller }));

    fireEvent.click(screen.getByTestId('control-center-nav-observability'));
    act(() => observability.trackTokens({ totalTokens: 42 }));

    expect(screen.getByTestId('observability-panel-tokens-value')).toHaveTextContent('42');
  });

  it('the placeholder never activates now that every navigation destination is implemented', () => {
    const { controller } = makeController();
    render(React.createElement(ControlCenter, { controller }));

    for (const section of ['overview', 'executions', 'routing', 'guardrails', 'connections', 'providers', 'ai-control', 'observability']) {
      fireEvent.click(screen.getByTestId(`control-center-nav-${section}`));
      expect(screen.queryByTestId('control-center-placeholder')).not.toBeInTheDocument();
    }
  });

  it('exposes navigation via a real <nav> with an accessible name', () => {
    const { controller } = makeController();
    render(React.createElement(ControlCenter, { controller }));

    expect(screen.getByRole('navigation', { name: 'AI Control Center navigation' })).toBeInTheDocument();
  });

  it('every nav item is a real, keyboard-focusable button', () => {
    const { controller } = makeController();
    render(React.createElement(ControlCenter, { controller }));

    const nav = screen.getByRole('navigation');
    const buttons = nav.querySelectorAll('button');
    expect(buttons).toHaveLength(8);
  });

  it('groups navigation items under meaningful category labels', () => {
    const { controller } = makeController();
    render(React.createElement(ControlCenter, { controller }));

    const nav = screen.getByRole('navigation');
    expect(nav).toHaveTextContent('Operations');
    expect(nav).toHaveTextContent('Configuration');
    expect(nav).toHaveTextContent('Observability');
  });

  describe('controlled usage', () => {
    it('activeSection prop drives the visible section and ignores internal clicks unless onSectionChange updates it', () => {
      const { controller } = makeController();
      const onSectionChange = vi.fn();
      const { rerender } = render(
        React.createElement(ControlCenter, { controller, activeSection: 'guardrails', onSectionChange })
      );

      expect(screen.getByTestId('control-center-current-section')).toHaveTextContent('Guardrails');

      fireEvent.click(screen.getByTestId('control-center-nav-routing'));
      expect(onSectionChange).toHaveBeenCalledWith('routing');
      // Controlled: clicking alone must not change the rendered section until the parent updates the prop.
      expect(screen.getByTestId('control-center-current-section')).toHaveTextContent('Guardrails');

      rerender(React.createElement(ControlCenter, { controller, activeSection: 'routing', onSectionChange }));
      expect(screen.getByTestId('control-center-current-section')).toHaveTextContent('Routing');
    });
  });

  describe('uncontrolled usage', () => {
    it('defaultActiveSection sets the initial section and internal clicks update state directly', () => {
      const { controller } = makeController();
      render(React.createElement(ControlCenter, { controller, defaultActiveSection: 'executions' }));

      expect(screen.getByTestId('control-center-current-section')).toHaveTextContent('Executions');

      fireEvent.click(screen.getByTestId('control-center-nav-routing'));
      expect(screen.getByTestId('control-center-current-section')).toHaveTextContent('Routing');
    });

    it('still calls onSectionChange even when uncontrolled', () => {
      const { controller } = makeController();
      const onSectionChange = vi.fn();
      render(React.createElement(ControlCenter, { controller, onSectionChange }));

      fireEvent.click(screen.getByTestId('control-center-nav-guardrails'));

      expect(onSectionChange).toHaveBeenCalledWith('guardrails');
    });
  });

  describe('mobile menu', () => {
    it('the menu button has an accessible name and starts collapsed', () => {
      const { controller } = makeController();
      render(React.createElement(ControlCenter, { controller }));

      const button = screen.getByTestId('control-center-menu-button');
      expect(button).toHaveAttribute('aria-label', 'Open navigation menu');
      expect(button).toHaveAttribute('aria-expanded', 'false');
      expect(button.getAttribute('aria-controls')).toBeTruthy();
    });

    it('clicking the menu button opens the drawer and updates aria-expanded', () => {
      const { controller } = makeController();
      render(React.createElement(ControlCenter, { controller }));

      fireEvent.click(screen.getByTestId('control-center-menu-button'));

      expect(screen.getByTestId('control-center-menu-button')).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByTestId('control-center-menu-button')).toHaveAttribute('aria-label', 'Close navigation menu');
      expect(screen.getByRole('navigation')).toHaveAttribute('data-open', 'true');
    });

    it('clicking the backdrop closes the drawer', () => {
      const { controller } = makeController();
      render(React.createElement(ControlCenter, { controller }));

      fireEvent.click(screen.getByTestId('control-center-menu-button'));
      fireEvent.click(screen.getByTestId('control-center-backdrop'));

      expect(screen.getByTestId('control-center-menu-button')).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByTestId('control-center-backdrop')).not.toBeInTheDocument();
    });

    it('pressing Escape while the drawer is open closes it', () => {
      const { controller } = makeController();
      render(React.createElement(ControlCenter, { controller }));

      fireEvent.click(screen.getByTestId('control-center-menu-button'));
      expect(screen.getByTestId('control-center-menu-button')).toHaveAttribute('aria-expanded', 'true');

      fireEvent.keyDown(document, { key: 'Escape' });

      expect(screen.getByTestId('control-center-menu-button')).toHaveAttribute('aria-expanded', 'false');
    });

    it('selecting a nav item closes an open drawer', () => {
      const { controller } = makeController();
      render(React.createElement(ControlCenter, { controller }));

      fireEvent.click(screen.getByTestId('control-center-menu-button'));
      fireEvent.click(screen.getByTestId('control-center-nav-routing'));

      expect(screen.getByRole('navigation')).toHaveAttribute('data-open', 'false');
    });
  });

  describe('mobile drawer focus behavior (production patch #2)', () => {
    it('A: opening the drawer moves focus to its first nav item', () => {
      const { controller } = makeController();
      render(React.createElement(ControlCenter, { controller }));

      fireEvent.click(screen.getByTestId('control-center-menu-button'));

      expect(document.activeElement).toBe(screen.getByTestId('control-center-nav-overview'));
    });

    it('B: Tab on the last nav item wraps focus back to the first — it does not escape the drawer', () => {
      const { controller } = makeController();
      render(React.createElement(ControlCenter, { controller }));

      fireEvent.click(screen.getByTestId('control-center-menu-button'));
      screen.getByTestId('control-center-nav-observability').focus();

      fireEvent.keyDown(document, { key: 'Tab' });

      expect(document.activeElement).toBe(screen.getByTestId('control-center-nav-overview'));
    });

    it('C: Shift+Tab on the first nav item wraps focus back to the last — it does not escape the drawer', () => {
      const { controller } = makeController();
      render(React.createElement(ControlCenter, { controller }));

      fireEvent.click(screen.getByTestId('control-center-menu-button'));
      expect(document.activeElement).toBe(screen.getByTestId('control-center-nav-overview'));

      fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });

      expect(document.activeElement).toBe(screen.getByTestId('control-center-nav-observability'));
    });

    it('E: Escape restores real focus to the menu trigger, not just aria-expanded', () => {
      const { controller } = makeController();
      render(React.createElement(ControlCenter, { controller }));
      const menuButton = screen.getByTestId('control-center-menu-button');

      fireEvent.click(menuButton);
      expect(document.activeElement).not.toBe(menuButton);

      fireEvent.keyDown(document, { key: 'Escape' });

      expect(document.activeElement).toBe(menuButton);
    });

    it('G: selecting a nav item while the drawer is open restores real focus to the menu trigger (matches the Web Component)', () => {
      const { controller } = makeController();
      render(React.createElement(ControlCenter, { controller }));
      const menuButton = screen.getByTestId('control-center-menu-button');

      fireEvent.click(menuButton);
      fireEvent.click(screen.getByTestId('control-center-nav-routing'));

      expect(document.activeElement).toBe(menuButton);
    });

    it('H: on desktop (drawer never opened), selecting a nav item does not steal focus to the menu trigger', () => {
      const { controller } = makeController();
      render(React.createElement(ControlCenter, { controller }));
      const menuButton = screen.getByTestId('control-center-menu-button');
      const routingButton = screen.getByTestId('control-center-nav-routing');

      routingButton.focus();
      fireEvent.click(routingButton);

      expect(document.activeElement).toBe(routingButton);
      expect(document.activeElement).not.toBe(menuButton);
    });
  });

  it('preserves consumer-provided className', () => {
    const { controller } = makeController();
    render(React.createElement(ControlCenter, { controller, className: 'consumer-class' }));

    expect(screen.getByTestId('control-center')).toHaveClass('consumer-class');
  });

  it('reflects controller changes reactively while a non-Overview section is active', () => {
    const { controller, observability } = makeController();
    render(React.createElement(ControlCenter, { controller }));

    fireEvent.click(screen.getByTestId('control-center-nav-executions'));

    act(() => observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-live' }));

    expect(screen.getByTestId('recent-executions-row-exec-live')).toBeInTheDocument();
  });

  describe('navigation icons (Phase C)', () => {
    const SECTIONS = ['overview', 'executions', 'routing', 'guardrails', 'connections', 'providers', 'ai-control', 'observability'];

    it('each nav item renders exactly one icon before its label text', () => {
      const { controller } = makeController();
      render(React.createElement(ControlCenter, { controller }));

      for (const section of SECTIONS) {
        const button = screen.getByTestId(`control-center-nav-${section}`);
        expect(button.querySelectorAll('svg')).toHaveLength(1);
      }
    });

    it('existing nav label text-content assertions remain valid alongside the added icon', () => {
      const { controller } = makeController();
      render(React.createElement(ControlCenter, { controller }));

      expect(screen.getByTestId('control-center-nav-overview')).toHaveTextContent('Overview');
      expect(screen.getByTestId('control-center-nav-ai-control')).toHaveTextContent('AI Control');
    });

    it('every nav icon is decorative (aria-hidden), since the button label already carries the accessible name', () => {
      const { controller } = makeController();
      render(React.createElement(ControlCenter, { controller }));

      for (const section of SECTIONS) {
        const svg = screen.getByTestId(`control-center-nav-${section}`).querySelector('svg')!;
        expect(svg.getAttribute('aria-hidden')).toBe('true');
      }
    });
  });

  it('unmounts cleanly and stops updating after unmount', () => {
    const { controller, observability } = makeController();
    const { unmount } = render(React.createElement(ControlCenter, { controller }));

    unmount();

    expect(() => {
      act(() => observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-after-unmount' }));
    }).not.toThrow();
  });
});
