// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { AdminController } from '@aidex/admin';
import { ConnectionManager } from '@aidex/connections';
import { InMemoryAIFeatureControl } from '@aidex/ai-control';
import { ObservabilityBus } from '@aidex/observability';
import { AidexControlCenterElement } from './AidexControlCenterElement.js';

function mount(): { element: AidexControlCenterElement; observability: ObservabilityBus; connectionManager: ConnectionManager } {
  const observability = new ObservabilityBus();
  const connectionManager = new ConnectionManager();
  const controller = new AdminController({
    connectionManager,
    aiControl: new InMemoryAIFeatureControl(),
    observability,
  });
  const element = new AidexControlCenterElement();
  document.body.append(element);
  element.controller = controller;
  return { element, observability, connectionManager };
}

describe('<aidex-control-center>', () => {
  afterEach(() => {
    document.querySelectorAll('aidex-control-center').forEach((el) => el.remove());
  });

  it('registers as a custom element', () => {
    expect(customElements.get('aidex-control-center')).toBe(AidexControlCenterElement);
  });

  it('composes the existing section elements rather than duplicating their markup', () => {
    const { element } = mount();
    expect(element.shadowRoot?.querySelector('aidex-overview')).not.toBeNull();
    expect(element.shadowRoot?.querySelector('aidex-recent-executions')).not.toBeNull();
    expect(element.shadowRoot?.querySelector('aidex-routing-activity')).not.toBeNull();
    expect(element.shadowRoot?.querySelector('aidex-guardrail-activity')).not.toBeNull();
    expect(element.shadowRoot?.querySelector('aidex-connections-grid')).not.toBeNull();
    expect(element.shadowRoot?.querySelector('aidex-providers-grid')).not.toBeNull();
  });

  it('defaults to the Overview section: only <aidex-overview> is visible', () => {
    const { element } = mount();
    expect(element.activeSection).toBe('overview');
    expect((element.shadowRoot?.querySelector('aidex-overview') as HTMLElement).hidden).toBe(false);
    expect((element.shadowRoot?.querySelector('aidex-recent-executions') as HTMLElement).hidden).toBe(true);
    expect((element.shadowRoot?.querySelector('aidex-routing-activity') as HTMLElement).hidden).toBe(true);
    expect((element.shadowRoot?.querySelector('aidex-guardrail-activity') as HTMLElement).hidden).toBe(true);
  });

  it('marks the default Overview nav item as the current page', () => {
    const { element } = mount();
    const overviewButton = element.shadowRoot?.querySelector('[data-testid="aidex-control-center-nav-overview"]');
    expect(overviewButton?.getAttribute('aria-current')).toBe('page');
    const executionsButton = element.shadowRoot?.querySelector('[data-testid="aidex-control-center-nav-executions"]');
    expect(executionsButton?.getAttribute('aria-current')).toBeNull();
  });

  it('renders the real Overview content — actual health/executions data, not fabricated', () => {
    const { element, observability } = mount();
    observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-real' });

    const overview = element.shadowRoot?.querySelector('aidex-overview');
    expect(overview?.shadowRoot?.querySelector('[data-testid="aidex-overview-executions-value"]')?.textContent).toBe('1');
  });

  it('clicking "Executions" switches the active section and shows only Recent Executions', () => {
    const { element } = mount();
    const button = element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-executions"]');
    button?.click();

    expect(element.activeSection).toBe('executions');
    expect((element.shadowRoot?.querySelector('aidex-overview') as HTMLElement).hidden).toBe(true);
    expect((element.shadowRoot?.querySelector('aidex-recent-executions') as HTMLElement).hidden).toBe(false);
    expect(button?.getAttribute('aria-current')).toBe('page');
  });

  it('clicking "Routing" shows the real Routing Activity element with real data', () => {
    const { element, observability } = mount();
    observability.trackRoutingDecision({
      executionId: 'exec-routed',
      candidatesConsidered: [{ providerType: 'gemini', modelId: 'a' }],
      selected: { providerType: 'gemini', modelId: 'a' },
    });

    element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-routing"]')?.click();

    expect(element.activeSection).toBe('routing');
    const routing = element.shadowRoot?.querySelector('aidex-routing-activity');
    expect(routing?.shadowRoot?.querySelector('[data-testid="aidex-routing-candidates"]')?.textContent).toContain('gemini / a');
  });

  it('clicking "Guardrails" shows the real Guardrail Activity element with real data', () => {
    const { element, observability } = mount();
    observability.trackGuardrailDenial({ executionId: 'exec-denied', stage: 'input', code: 'content_too_large' });

    element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-guardrails"]')?.click();

    expect(element.activeSection).toBe('guardrails');
    const guardrails = element.shadowRoot?.querySelector('aidex-guardrail-activity');
    expect(guardrails?.shadowRoot?.querySelector('[data-testid="aidex-guardrail-row-exec-denied"]')).not.toBeNull();
  });

  it('the topbar current-section label updates on navigation', () => {
    const { element } = mount();
    expect(element.shadowRoot?.querySelector('[data-testid="aidex-control-center-current-section"]')?.textContent).toBe('Overview');

    element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-guardrails"]')?.click();

    expect(element.shadowRoot?.querySelector('[data-testid="aidex-control-center-current-section"]')?.textContent).toBe('Guardrails');
  });

  it('clicking "Connections" shows the real Connections grid with real data', () => {
    const { element } = mount();
    element.controller?.registerConnection({ id: 'primary', providerType: 'gemini', config: {} });

    element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-connections"]')?.click();

    expect(element.activeSection).toBe('connections');
    const connections = element.shadowRoot?.querySelector('aidex-connections-grid');
    expect(connections?.shadowRoot?.querySelector('[data-testid="aidex-connections-grid-item-primary"]')).not.toBeNull();
  });

  it('clicking "Providers" shows the real Providers grid with real data', () => {
    const { element } = mount();
    element.controller?.registerConnection({ id: 'primary', providerType: 'gemini', config: {} });

    element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-providers"]')?.click();

    expect(element.activeSection).toBe('providers');
    const providers = element.shadowRoot?.querySelector('aidex-providers-grid');
    expect(providers?.shadowRoot?.querySelector('[data-testid="aidex-providers-grid-item-primary"]')).not.toBeNull();
  });

  describe.each(['ai-control', 'observability'] as const)('unimplemented section: %s', (section) => {
    it('shows an honest "not available yet" placeholder, never fake data', () => {
      const { element } = mount();
      element.shadowRoot?.querySelector<HTMLButtonElement>(`[data-testid="aidex-control-center-nav-${section}"]`)?.click();

      const placeholder = element.shadowRoot?.querySelector('[data-testid="aidex-control-center-placeholder"]');
      expect((placeholder as HTMLElement).hidden).toBe(false);
      expect(placeholder?.textContent).toContain('This section is not available yet.');
      expect(element.shadowRoot?.querySelector('table')).toBeNull();
    });
  });

  it('never fabricates metrics/config data for an unimplemented section', () => {
    const { element } = mount();
    element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-ai-control"]')?.click();

    const content = element.shadowRoot?.querySelector('[data-testid="aidex-control-center-content"]');
    expect(content?.textContent).not.toMatch(/\$\d/);
  });

  it('exposes navigation via a real <nav> with an accessible name', () => {
    const { element } = mount();
    const nav = element.shadowRoot?.querySelector('nav');
    expect(nav).not.toBeNull();
    expect(nav?.getAttribute('aria-label')).toBe('AI Control Center navigation');
  });

  it('every nav item is a real, keyboard-focusable <button>', () => {
    const { element } = mount();
    const buttons = element.shadowRoot?.querySelectorAll('nav button');
    expect(buttons?.length).toBe(8);
    buttons?.forEach((button) => expect(button.tagName).toBe('BUTTON'));
  });

  it('groups navigation items under real, meaningful category labels', () => {
    const { element } = mount();
    const text = element.shadowRoot?.querySelector('nav')?.textContent ?? '';
    expect(text).toContain('Operations');
    expect(text).toContain('Configuration');
    expect(text).toContain('Observability');
  });

  describe('mobile menu', () => {
    it('the menu button has an accessible name and starts collapsed', () => {
      const { element } = mount();
      const button = element.shadowRoot?.querySelector('[data-testid="aidex-control-center-menu-button"]');
      expect(button?.getAttribute('aria-label')).toBe('Open navigation menu');
      expect(button?.getAttribute('aria-expanded')).toBe('false');
      expect(button?.getAttribute('aria-controls')).toBeTruthy();
    });

    it('clicking the menu button opens the drawer and updates aria-expanded', () => {
      const { element } = mount();
      const button = element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-menu-button"]');
      button?.click();

      expect(button?.getAttribute('aria-expanded')).toBe('true');
      expect(button?.getAttribute('aria-label')).toBe('Close navigation menu');
      expect(element.shadowRoot?.querySelector('nav')?.getAttribute('data-open')).toBe('true');
    });

    it('clicking the backdrop closes the drawer', () => {
      const { element } = mount();
      const button = element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-menu-button"]');
      button?.click();

      element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-backdrop"]')?.click();

      expect(button?.getAttribute('aria-expanded')).toBe('false');
      expect(element.shadowRoot?.querySelector('nav')?.getAttribute('data-open')).toBe('false');
    });

    it('pressing Escape while the drawer is open closes it', () => {
      const { element } = mount();
      const button = element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-menu-button"]');
      button?.click();
      expect(button?.getAttribute('aria-expanded')).toBe('true');

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

      expect(button?.getAttribute('aria-expanded')).toBe('false');
    });

    it('selecting a nav item closes an open drawer', () => {
      const { element } = mount();
      element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-menu-button"]')?.click();

      element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-routing"]')?.click();

      expect(element.shadowRoot?.querySelector('nav')?.getAttribute('data-open')).toBe('false');
    });

    it('removing the element while the drawer is open does not leak the Escape listener', () => {
      const { element } = mount();
      element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-menu-button"]')?.click();

      expect(() => element.remove()).not.toThrow();
      expect(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))).not.toThrow();
    });
  });

  it('activeSection is a settable property that re-renders without a nav click', () => {
    const { element } = mount();
    element.activeSection = 'guardrails';

    expect((element.shadowRoot?.querySelector('aidex-guardrail-activity') as HTMLElement).hidden).toBe(false);
    expect(element.shadowRoot?.querySelector('[data-testid="aidex-control-center-nav-guardrails"]')?.getAttribute('aria-current')).toBe(
      'page'
    );
  });

  it('dispatches a bubbling, composed aidex-section-change CustomEvent when the section changes', () => {
    const { element } = mount();
    let detail: unknown;
    document.addEventListener('aidex-section-change', (event) => {
      detail = (event as CustomEvent).detail;
    });

    element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-providers"]')?.click();

    expect(detail).toEqual({ section: 'providers' });
  });

  it('propagates the same controller to every composed child (no second AdminController)', () => {
    const { element } = mount();
    const controller = element.controller;

    const overview = element.shadowRoot?.querySelector('aidex-overview') as unknown as { controller?: unknown };
    const executions = element.shadowRoot?.querySelector('aidex-recent-executions') as unknown as { controller?: unknown };
    expect(overview.controller).toBe(controller);
    expect(executions.controller).toBe(controller);
  });

  it('uses only var(--aidex-*) token references for color, never a bare hex/rgb literal', () => {
    const { element } = mount();
    const style = element.shadowRoot?.querySelector('style')?.textContent ?? '';
    const withoutVarCalls = style.replace(/var\([^)]*\)/g, '');
    expect(withoutVarCalls).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(style).toContain('var(--aidex-');
  });

  it('reflects controller changes reactively while a non-Overview section is active', () => {
    const { element, observability } = mount();
    element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-executions"]')?.click();

    observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-live' });

    const executions = element.shadowRoot?.querySelector('aidex-recent-executions');
    expect(executions?.shadowRoot?.querySelector('[data-testid="aidex-recent-executions-row-exec-live"]')).not.toBeNull();
  });
});
