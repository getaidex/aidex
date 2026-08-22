// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { AdminController } from '@aidex/admin';
import { ConnectionManager } from '@aidex/connections';
import { InMemoryAIFeatureControl } from '@aidex/ai-control';
import { AidexAIControlPanelElement } from './AidexAIControlPanelElement.js';

function mount(aiControl = new InMemoryAIFeatureControl()): { element: AidexAIControlPanelElement; aiControl: InMemoryAIFeatureControl } {
  const controller = new AdminController({ connectionManager: new ConnectionManager(), aiControl });
  const element = new AidexAIControlPanelElement();
  document.body.append(element);
  element.controller = controller;
  return { element, aiControl };
}

describe('<aidex-ai-control-panel>', () => {
  afterEach(() => {
    document.querySelectorAll('aidex-ai-control-panel').forEach((el) => el.remove());
  });

  it('registers as a custom element', () => {
    expect(customElements.get('aidex-ai-control-panel')).toBe(AidexAIControlPanelElement);
  });

  it('renders the global Enabled state by default', () => {
    const { element } = mount();
    const badge = element.shadowRoot?.querySelector('[data-testid="aidex-ai-control-panel-global-value"]');
    expect(badge?.textContent).toBe('Enabled');
    expect(badge?.getAttribute('data-status')).toBe('success');
  });

  it('renders the global Disabled state', () => {
    const aiControl = new InMemoryAIFeatureControl();
    aiControl.setEnabled(false);
    const { element } = mount(aiControl);

    const badge = element.shadowRoot?.querySelector('[data-testid="aidex-ai-control-panel-global-value"]');
    expect(badge?.textContent).toBe('Disabled');
    expect(badge?.getAttribute('data-status')).toBe('neutral');
  });

  it('shows the empty-features state when no overrides are configured, while still showing global state', () => {
    const { element } = mount();
    expect(element.shadowRoot?.querySelector('.aidex-ai-control-panel-empty')?.textContent).toContain(
      'No feature overrides configured'
    );
    expect(element.shadowRoot?.querySelector('[data-testid="aidex-ai-control-panel-global-value"]')).not.toBeNull();
  });

  it('renders a real feature override as Enabled', () => {
    const aiControl = new InMemoryAIFeatureControl();
    aiControl.setFeatureEnabled('summarize', true);
    const { element } = mount(aiControl);

    const row = element.shadowRoot?.querySelector('[data-testid="aidex-ai-control-panel-feature-summarize"]');
    expect(row?.textContent).toContain('summarize');
    expect(row?.querySelector('[data-status="success"]')?.textContent).toBe('Enabled (override)');
  });

  it('renders a real feature override as Disabled', () => {
    const aiControl = new InMemoryAIFeatureControl();
    aiControl.setFeatureEnabled('translate', false);
    const { element } = mount(aiControl);

    const row = element.shadowRoot?.querySelector('[data-testid="aidex-ai-control-panel-feature-translate"]');
    expect(row?.querySelector('[data-status="neutral"]')?.textContent).toBe('Disabled (override)');
  });

  it('renders multiple feature overrides', () => {
    const aiControl = new InMemoryAIFeatureControl();
    aiControl.setFeatureEnabled('summarize', true);
    aiControl.setFeatureEnabled('translate', false);
    const { element } = mount(aiControl);

    expect(element.shadowRoot?.querySelectorAll('[data-testid^="aidex-ai-control-panel-feature-"]')).toHaveLength(2);
  });

  it('never renders JSON.stringify output for feature data', () => {
    const aiControl = new InMemoryAIFeatureControl();
    aiControl.setFeatureEnabled('summarize', true);
    const { element } = mount(aiControl);

    expect(element.shadowRoot?.innerHTML).not.toContain('{"summarize"');
  });

  it('has no clickable controls — this panel is read-only', () => {
    const aiControl = new InMemoryAIFeatureControl();
    aiControl.setFeatureEnabled('summarize', true);
    const { element } = mount(aiControl);

    expect(element.shadowRoot?.querySelector('button')).toBeNull();
    expect(element.shadowRoot?.querySelector('input')).toBeNull();
  });

  it('uses only var(--aidex-*) token references, never a bare hex/rgb literal', () => {
    const { element } = mount();
    const style = element.shadowRoot?.querySelector('style')?.textContent ?? '';
    const withoutVarCalls = style.replace(/var\([^)]*\)/g, '');
    expect(withoutVarCalls).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(style).toContain('var(--aidex-');
  });

  it('updates reactively when a feature override is set through the controller', () => {
    const { element } = mount();
    expect(element.shadowRoot?.querySelector('[data-testid="aidex-ai-control-panel-features"]')).toBeNull();

    element.controller?.setFeatureEnabled('live-feature', true);

    expect(element.shadowRoot?.querySelector('[data-testid="aidex-ai-control-panel-feature-live-feature"]')).not.toBeNull();
  });

  it('updates reactively when global AI is disabled through the controller', () => {
    const { element } = mount();
    element.controller?.setAIEnabled(false);

    const badge = element.shadowRoot?.querySelector('[data-testid="aidex-ai-control-panel-global-value"]');
    expect(badge?.textContent).toBe('Disabled');
  });

  describe('feature-override wording (Row 14P)', () => {
    it('never renders the old "Override: Enabled"/"Override: Disabled" wording', () => {
      const aiControl = new InMemoryAIFeatureControl();
      aiControl.setFeatureEnabled('summarize', true);
      aiControl.setFeatureEnabled('translate', false);
      const { element } = mount(aiControl);

      expect(element.shadowRoot?.innerHTML).not.toContain('Override: Enabled');
      expect(element.shadowRoot?.innerHTML).not.toContain('Override: Disabled');
    });

    it('uses the exact same wording as AIControlPanel: "Enabled (override)" / "Disabled (override)"', () => {
      const aiControl = new InMemoryAIFeatureControl();
      aiControl.setFeatureEnabled('summarize', true);
      aiControl.setFeatureEnabled('translate', false);
      const { element } = mount(aiControl);

      expect(element.shadowRoot?.querySelector('[data-testid="aidex-ai-control-panel-feature-summarize"]')?.textContent).toContain(
        'Enabled (override)'
      );
      expect(element.shadowRoot?.querySelector('[data-testid="aidex-ai-control-panel-feature-translate"]')?.textContent).toContain(
        'Disabled (override)'
      );
    });

    it('never implies runtime health — no Healthy/Online/Operational/Active/Working wording anywhere in the panel\'s rendered content', () => {
      const aiControl = new InMemoryAIFeatureControl();
      aiControl.setFeatureEnabled('summarize', true);
      const { element } = mount(aiControl);

      // Excludes the <style> element's own text — its CSS comments are free
      // prose (e.g. "the shell's active nav item") that never renders as
      // visible content, so they're not part of what a user actually reads.
      const bodyText = [...(element.shadowRoot?.children ?? [])]
        .filter((child) => child.tagName !== 'STYLE')
        .map((child) => child.textContent ?? '')
        .join(' ')
        .toLowerCase();
      for (const forbidden of ['healthy', 'online', 'operational', 'active', 'working']) {
        expect(bodyText).not.toContain(forbidden);
      }
    });
  });
});
