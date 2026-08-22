// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { render, screen, act, cleanup } from '@testing-library/react';
import React from 'react';
import { AdminController } from '@aidex/admin';
import { ConnectionManager } from '@aidex/connections';
import { InMemoryAIFeatureControl } from '@aidex/ai-control';
import { AIControlPanel } from './AIControlPanel.js';

afterEach(cleanup);

function makeController(aiControl = new InMemoryAIFeatureControl()) {
  const controller = new AdminController({ connectionManager: new ConnectionManager(), aiControl });
  return { controller, aiControl };
}

describe('AIControlPanel', () => {
  it('renders the global Enabled state by default', () => {
    const { controller } = makeController();
    render(React.createElement(AIControlPanel, { controller }));

    const badge = screen.getByTestId('ai-control-panel-global-value');
    expect(badge).toHaveTextContent('Enabled');
    expect(badge).toHaveAttribute('data-status', 'success');
  });

  it('renders the global Disabled state', () => {
    const aiControl = new InMemoryAIFeatureControl();
    aiControl.setEnabled(false);
    const { controller } = makeController(aiControl);
    render(React.createElement(AIControlPanel, { controller }));

    const badge = screen.getByTestId('ai-control-panel-global-value');
    expect(badge).toHaveTextContent('Disabled');
    expect(badge).toHaveAttribute('data-status', 'neutral');
  });

  it('shows the empty-features state when no overrides are configured, while still showing global state', () => {
    const { controller } = makeController();
    render(React.createElement(AIControlPanel, { controller }));

    expect(screen.getByTestId('ai-control-panel-features-empty')).toHaveTextContent('No feature overrides configured');
    expect(screen.getByTestId('ai-control-panel-global-value')).toBeInTheDocument();
  });

  it('renders a real feature override as Enabled', () => {
    const aiControl = new InMemoryAIFeatureControl();
    aiControl.setFeatureEnabled('summarize', true);
    const { controller } = makeController(aiControl);
    render(React.createElement(AIControlPanel, { controller }));

    const row = screen.getByTestId('ai-control-panel-feature-summarize');
    expect(row).toHaveTextContent('summarize');
    expect(row.querySelector('[data-status="success"]')).toHaveTextContent('Enabled (override)');
  });

  it('renders a real feature override as Disabled', () => {
    const aiControl = new InMemoryAIFeatureControl();
    aiControl.setFeatureEnabled('translate', false);
    const { controller } = makeController(aiControl);
    render(React.createElement(AIControlPanel, { controller }));

    const row = screen.getByTestId('ai-control-panel-feature-translate');
    expect(row.querySelector('[data-status="neutral"]')).toHaveTextContent('Disabled (override)');
  });

  it('renders multiple feature overrides', () => {
    const aiControl = new InMemoryAIFeatureControl();
    aiControl.setFeatureEnabled('summarize', true);
    aiControl.setFeatureEnabled('translate', false);
    const { controller } = makeController(aiControl);
    render(React.createElement(AIControlPanel, { controller }));

    expect(screen.getByTestId('ai-control-panel-feature-summarize')).toBeInTheDocument();
    expect(screen.getByTestId('ai-control-panel-feature-translate')).toBeInTheDocument();
  });

  it('never renders JSON.stringify output for feature data', () => {
    const aiControl = new InMemoryAIFeatureControl();
    aiControl.setFeatureEnabled('summarize', true);
    const { controller } = makeController(aiControl);
    render(React.createElement(AIControlPanel, { controller }));

    expect(document.body.innerHTML).not.toContain('{"summarize"');
  });

  it('has no clickable controls — this panel is read-only', () => {
    const aiControl = new InMemoryAIFeatureControl();
    aiControl.setFeatureEnabled('summarize', true);
    const { controller } = makeController(aiControl);
    render(React.createElement(AIControlPanel, { controller }));

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('updates reactively when a feature override is set through the controller', () => {
    const { controller } = makeController();
    render(React.createElement(AIControlPanel, { controller }));

    expect(screen.queryByTestId('ai-control-panel-features')).not.toBeInTheDocument();

    act(() => controller.setFeatureEnabled('live-feature', true));

    expect(screen.getByTestId('ai-control-panel-feature-live-feature')).toBeInTheDocument();
  });

  it('updates reactively when global AI is disabled through the controller', () => {
    const { controller } = makeController();
    render(React.createElement(AIControlPanel, { controller }));

    act(() => controller.setAIEnabled(false));

    expect(screen.getByTestId('ai-control-panel-global-value')).toHaveTextContent('Disabled');
  });

  it('preserves consumer-provided className', () => {
    const { controller } = makeController();
    render(React.createElement(AIControlPanel, { controller, className: 'consumer-class' }));

    expect(screen.getByTestId('ai-control-panel')).toHaveClass('consumer-class');
  });

  describe('feature-override wording (Row 14P)', () => {
    it('never renders the old "Override: Enabled"/"Override: Disabled" wording', () => {
      const aiControl = new InMemoryAIFeatureControl();
      aiControl.setFeatureEnabled('summarize', true);
      aiControl.setFeatureEnabled('translate', false);
      const { controller } = makeController(aiControl);
      render(React.createElement(AIControlPanel, { controller }));

      expect(document.body.innerHTML).not.toContain('Override: Enabled');
      expect(document.body.innerHTML).not.toContain('Override: Disabled');
    });

    it('uses the exact same wording as <aidex-ai-control-panel>: "Enabled (override)" / "Disabled (override)"', () => {
      const aiControl = new InMemoryAIFeatureControl();
      aiControl.setFeatureEnabled('summarize', true);
      aiControl.setFeatureEnabled('translate', false);
      const { controller } = makeController(aiControl);
      render(React.createElement(AIControlPanel, { controller }));

      expect(screen.getByTestId('ai-control-panel-feature-summarize')).toHaveTextContent('Enabled (override)');
      expect(screen.getByTestId('ai-control-panel-feature-translate')).toHaveTextContent('Disabled (override)');
    });

    it('never implies runtime health — no Healthy/Online/Operational/Active/Working wording anywhere in the panel', () => {
      const aiControl = new InMemoryAIFeatureControl();
      aiControl.setFeatureEnabled('summarize', true);
      const { controller } = makeController(aiControl);
      render(React.createElement(AIControlPanel, { controller }));

      const text = screen.getByTestId('ai-control-panel').textContent?.toLowerCase() ?? '';
      for (const forbidden of ['healthy', 'online', 'operational', 'active', 'working']) {
        expect(text).not.toContain(forbidden);
      }
    });
  });
});
