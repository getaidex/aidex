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
    expect(element.shadowRoot?.querySelector('aidex-ai-control-panel')).not.toBeNull();
    expect(element.shadowRoot?.querySelector('aidex-observability-panel')).not.toBeNull();
  });

  it('defaults to the Overview section: only <aidex-overview> is visible', () => {
    const { element } = mount();
    expect(element.activeSection).toBe('overview');
    expect((element.shadowRoot?.querySelector('aidex-overview') as HTMLElement).hidden).toBe(false);
    expect((element.shadowRoot?.querySelector('[data-testid="aidex-control-center-executions-workspace"]') as HTMLElement).hidden).toBe(
      true
    );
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

  it('each of the 8 nav items renders exactly one decorative icon before its label text', () => {
    const { element } = mount();
    const sections = [
      'overview',
      'executions',
      'routing',
      'guardrails',
      'connections',
      'providers',
      'ai-control',
      'observability',
    ];
    for (const section of sections) {
      const button = element.shadowRoot?.querySelector(`[data-testid="aidex-control-center-nav-${section}"]`);
      const icons = button?.querySelectorAll('svg');
      expect(icons?.length).toBe(1);
      expect(icons?.[0]?.getAttribute('aria-hidden')).toBe('true');
      expect(button?.textContent?.trim().length).toBeGreaterThan(0);
    }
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
    expect((element.shadowRoot?.querySelector('[data-testid="aidex-control-center-overview-workspace"]') as HTMLElement).hidden).toBe(
      true
    );
    expect((element.shadowRoot?.querySelector('aidex-recent-executions') as HTMLElement).hidden).toBe(false);
    expect(button?.getAttribute('aria-current')).toBe('page');
  });

  describe('execution inspection workflow (Row 14L)', () => {
    it('does not render the inspector until an execution is inspected', () => {
      const { element, observability } = mount();
      element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-executions"]')?.click();
      observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' });

      const inspector = element.shadowRoot?.querySelector('aidex-execution-inspector') as HTMLElement;
      expect(inspector.hidden).toBe(true);
    });

    it('clicking Inspect opens the inspector showing the correct execution', () => {
      const { element, observability } = mount();
      element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-executions"]')?.click();
      observability.trackProvider({ provider: 'gemini', requestedModel: 'gemini-2.0-flash', success: true, executionId: 'exec-1' });
      observability.trackProvider({ provider: 'openai', requestedModel: 'gpt-4o', success: true, executionId: 'exec-2' });

      element.shadowRoot?.querySelector('aidex-recent-executions')?.shadowRoot?.querySelector<HTMLButtonElement>('button[aria-label="Inspect execution exec-1"]')?.click();

      const inspector = element.shadowRoot?.querySelector('aidex-execution-inspector') as HTMLElement;
      expect(inspector.hidden).toBe(false);
      expect(inspector.shadowRoot?.textContent).toContain('exec-1');
      expect(inspector.shadowRoot?.textContent).toContain('gemini-2.0-flash');
      expect(inspector.shadowRoot?.textContent).not.toContain('gpt-4o');
    });

    it('switching to inspect a different execution updates the displayed detail', () => {
      const { element, observability } = mount();
      element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-executions"]')?.click();
      observability.trackProvider({ provider: 'gemini', requestedModel: 'gemini-2.0-flash', success: true, executionId: 'exec-1' });
      observability.trackProvider({ provider: 'openai', requestedModel: 'gpt-4o', success: true, executionId: 'exec-2' });

      element.shadowRoot?.querySelector('aidex-recent-executions')?.shadowRoot?.querySelector<HTMLButtonElement>('button[aria-label="Inspect execution exec-1"]')?.click();
      const inspector = element.shadowRoot?.querySelector('aidex-execution-inspector') as HTMLElement;
      expect(inspector.shadowRoot?.textContent).toContain('gemini-2.0-flash');

      element.shadowRoot?.querySelector('aidex-recent-executions')?.shadowRoot?.querySelector<HTMLButtonElement>('button[aria-label="Inspect execution exec-2"]')?.click();
      expect(inspector.shadowRoot?.textContent).toContain('gpt-4o');
      expect(inspector.shadowRoot?.textContent).not.toContain('gemini-2.0-flash');
    });

    it('the "Close inspection" button closes the inspector', () => {
      const { element, observability } = mount();
      element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-executions"]')?.click();
      observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' });

      element.shadowRoot?.querySelector('aidex-recent-executions')?.shadowRoot?.querySelector<HTMLButtonElement>('button[aria-label="Inspect execution exec-1"]')?.click();
      const inspector = element.shadowRoot?.querySelector('aidex-execution-inspector') as HTMLElement;
      expect(inspector.hidden).toBe(false);

      inspector.shadowRoot?.querySelector<HTMLButtonElement>('[aria-label="Close inspection"]')?.click();

      expect(inspector.hidden).toBe(true);
    });

    it('clicking "Inspecting" again toggles the inspector closed', () => {
      const { element, observability } = mount();
      element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-executions"]')?.click();
      observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' });

      element.shadowRoot?.querySelector('aidex-recent-executions')?.shadowRoot?.querySelector<HTMLButtonElement>('button[aria-label="Inspect execution exec-1"]')?.click();
      const inspector = element.shadowRoot?.querySelector('aidex-execution-inspector') as HTMLElement;
      expect(inspector.hidden).toBe(false);

      element.shadowRoot?.querySelector('aidex-recent-executions')?.shadowRoot?.querySelector<HTMLButtonElement>('button[aria-label="Inspecting execution exec-1"]')?.click();

      expect(inspector.hidden).toBe(true);
    });

    it('sets data-has-selection on the workspace to drive the responsive split, CSS only', () => {
      const { element, observability } = mount();
      element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-executions"]')?.click();

      const workspace = element.shadowRoot?.querySelector('[data-testid="aidex-control-center-executions-workspace"]');
      expect(workspace?.getAttribute('data-has-selection')).toBe('false');

      observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' });
      element.shadowRoot?.querySelector('aidex-recent-executions')?.shadowRoot?.querySelector<HTMLButtonElement>('button[aria-label="Inspect execution exec-1"]')?.click();

      expect(workspace?.getAttribute('data-has-selection')).toBe('true');
    });

    it('the inspector reflects new controller data reactively while open', () => {
      const { element, observability } = mount();
      element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-executions"]')?.click();
      observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' });
      element.shadowRoot?.querySelector('aidex-recent-executions')?.shadowRoot?.querySelector<HTMLButtonElement>('button[aria-label="Inspect execution exec-1"]')?.click();

      const inspector = element.shadowRoot?.querySelector('aidex-execution-inspector') as HTMLElement;
      expect(inspector.shadowRoot?.textContent).not.toContain('250ms');

      observability.trackDuration({ durationMs: 250, executionId: 'exec-1' });

      expect(inspector.shadowRoot?.textContent).toContain('250ms');
    });
  });

  describe('no dead View routing/View guardrail controls (Row 14N)', () => {
    it('never renders a "View routing" button anywhere in the assembled shell, even when routing data exists', () => {
      const { element, observability } = mount();
      observability.trackRoutingDecision({ executionId: 'exec-routed', candidatesConsidered: [{ providerType: 'gemini', modelId: 'a' }] });

      expect(element.shadowRoot?.querySelector('button[aria-label^="View routing"]')).toBeNull();

      element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-executions"]')?.click();
      expect(element.shadowRoot?.querySelector('button[aria-label^="View routing"]')).toBeNull();
    });

    it('never renders a "View guardrail" button anywhere in the assembled shell, even when a denial exists', () => {
      const { element, observability } = mount();
      observability.trackGuardrailDenial({ executionId: 'exec-denied', stage: 'input' });

      expect(element.shadowRoot?.querySelector('button[aria-label^="View guardrail"]')).toBeNull();

      element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-executions"]')?.click();
      expect(element.shadowRoot?.querySelector('button[aria-label^="View guardrail"]')).toBeNull();
    });
  });

  describe('execution inspection from Overview (Row 14N)', () => {
    it('renders an "Inspect" button on Overview\'s embedded Recent Executions', () => {
      const { element, observability } = mount();
      observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' });

      const overview = element.shadowRoot?.querySelector('aidex-overview');
      const recentExecutions = overview?.shadowRoot?.querySelector('aidex-recent-executions');
      expect(
        recentExecutions?.shadowRoot?.querySelector('button[aria-label="Inspect execution exec-1"]')
      ).not.toBeNull();
    });

    it('clicking Inspect from Overview opens the same <aidex-execution-inspector>, showing the correct execution', () => {
      const { element, observability } = mount();
      observability.trackProvider({ provider: 'gemini', requestedModel: 'gemini-2.0-flash', success: true, executionId: 'exec-1' });

      const overview = element.shadowRoot?.querySelector('aidex-overview');
      const recentExecutions = overview?.shadowRoot?.querySelector('aidex-recent-executions');
      recentExecutions?.shadowRoot?.querySelector<HTMLButtonElement>('button[aria-label="Inspect execution exec-1"]')?.click();

      const inspector = element.shadowRoot?.querySelector('aidex-execution-inspector') as HTMLElement;
      expect(inspector.hidden).toBe(false);
      expect(inspector.shadowRoot?.textContent).toContain('exec-1');
      expect(inspector.shadowRoot?.textContent).toContain('gemini-2.0-flash');
    });

    it('routing and guardrail detail still appear through the Inspector when opened from Overview', () => {
      const { element, observability } = mount();
      observability.trackRoutingDecision({
        executionId: 'exec-routed',
        candidatesConsidered: [{ providerType: 'gemini', modelId: 'a' }],
        selected: { providerType: 'gemini', modelId: 'a' },
      });

      const overview = element.shadowRoot?.querySelector('aidex-overview');
      const recentExecutions = overview?.shadowRoot?.querySelector('aidex-recent-executions');
      recentExecutions?.shadowRoot?.querySelector<HTMLButtonElement>('button[aria-label="Inspect execution exec-routed"]')?.click();

      const inspector = element.shadowRoot?.querySelector('aidex-execution-inspector');
      const routing = inspector?.shadowRoot?.querySelector('aidex-routing-activity');
      expect(routing?.shadowRoot?.querySelector('[data-testid="aidex-routing-selected"]')?.textContent).toBe('gemini / a');
    });

    it('"Close inspection" from Overview closes the inspector', () => {
      const { element, observability } = mount();
      observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' });

      const overview = element.shadowRoot?.querySelector('aidex-overview');
      const recentExecutions = overview?.shadowRoot?.querySelector('aidex-recent-executions');
      const inspectButton = recentExecutions?.shadowRoot?.querySelector<HTMLButtonElement>('button[aria-label="Inspect execution exec-1"]');
      expect(inspectButton?.tagName).toBe('BUTTON');
      inspectButton?.click();

      const inspector = element.shadowRoot?.querySelector('aidex-execution-inspector') as HTMLElement;
      expect(inspector.hidden).toBe(false);

      inspector.shadowRoot?.querySelector<HTMLButtonElement>('[aria-label="Close inspection"]')?.click();

      expect(inspector.hidden).toBe(true);
    });

    it('selection made on Overview is still reflected after navigating to the Executions section', () => {
      const { element, observability } = mount();
      observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' });

      const overview = element.shadowRoot?.querySelector('aidex-overview');
      overview?.shadowRoot
        ?.querySelector('aidex-recent-executions')
        ?.shadowRoot?.querySelector<HTMLButtonElement>('button[aria-label="Inspect execution exec-1"]')
        ?.click();

      element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-executions"]')?.click();

      const inspector = element.shadowRoot?.querySelector('aidex-execution-inspector') as HTMLElement;
      expect(inspector.hidden).toBe(false);
      expect(inspector.shadowRoot?.textContent).toContain('exec-1');
      const executionsRecentExecutions = element.shadowRoot?.querySelector('aidex-recent-executions');
      expect(
        executionsRecentExecutions?.shadowRoot?.querySelector('button[aria-label="Inspecting execution exec-1"]')
      ).not.toBeNull();
    });

    it('selection made on the Executions section is still reflected after navigating back to Overview', () => {
      const { element, observability } = mount();
      element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-executions"]')?.click();
      observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' });
      element.shadowRoot
        ?.querySelector('aidex-recent-executions')
        ?.shadowRoot?.querySelector<HTMLButtonElement>('button[aria-label="Inspect execution exec-1"]')
        ?.click();

      element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-overview"]')?.click();

      const inspector = element.shadowRoot?.querySelector('aidex-execution-inspector') as HTMLElement;
      expect(inspector.hidden).toBe(false);
      expect(inspector.shadowRoot?.textContent).toContain('exec-1');
    });
  });

  describe('Routing/Guardrail -> Execution Inspector navigation (Row 14Q)', () => {
    it('clicking Inspect from Routing switches to the Executions section and opens the existing Execution Inspector for the correct execution', () => {
      const { element, observability } = mount();
      observability.trackRoutingDecision({
        executionId: 'exec-routed',
        candidatesConsidered: [{ providerType: 'gemini', modelId: 'a' }],
        selected: { providerType: 'gemini', modelId: 'a' },
      });
      element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-routing"]')?.click();

      const routing = element.shadowRoot?.querySelector('aidex-routing-activity');
      routing?.shadowRoot?.querySelector<HTMLButtonElement>('button[aria-label="Inspect execution exec-routed"]')?.click();

      expect(element.activeSection).toBe('executions');
      expect(
        element.shadowRoot?.querySelector('[data-testid="aidex-control-center-nav-executions"]')?.getAttribute('aria-current')
      ).toBe('page');
      const inspector = element.shadowRoot?.querySelector('aidex-execution-inspector') as HTMLElement;
      expect(inspector.hidden).toBe(false);
      expect(inspector.shadowRoot?.textContent).toContain('exec-routed');
    });

    it('clicking Inspect from Guardrails switches to the Executions section and opens the existing Execution Inspector for the correct execution', () => {
      const { element, observability } = mount();
      observability.trackGuardrailDenial({ executionId: 'exec-denied', stage: 'input', code: 'content_too_large' });
      element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-guardrails"]')?.click();

      const guardrails = element.shadowRoot?.querySelector('aidex-guardrail-activity');
      guardrails?.shadowRoot?.querySelector<HTMLButtonElement>('button[aria-label="Inspect execution exec-denied"]')?.click();

      expect(element.activeSection).toBe('executions');
      const inspector = element.shadowRoot?.querySelector('aidex-execution-inspector') as HTMLElement;
      expect(inspector.hidden).toBe(false);
      expect(inspector.shadowRoot?.textContent).toContain('exec-denied');
    });

    it('Routing/Guardrail Inspect never creates a second inspector — exactly one <aidex-execution-inspector> exists in the assembled shell', () => {
      const { element, observability } = mount();
      observability.trackGuardrailDenial({ executionId: 'exec-denied', stage: 'input' });
      element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-guardrails"]')?.click();

      const guardrails = element.shadowRoot?.querySelector('aidex-guardrail-activity');
      guardrails?.shadowRoot?.querySelector<HTMLButtonElement>('button[aria-label="Inspect execution exec-denied"]')?.click();

      expect(element.shadowRoot?.querySelectorAll('aidex-execution-inspector')).toHaveLength(1);
    });

    it('Routing itself never renders a second, inline inspector — the destination is the existing Executions workspace only', () => {
      const { element, observability } = mount();
      observability.trackRoutingDecision({
        executionId: 'exec-routed',
        candidatesConsidered: [{ providerType: 'gemini', modelId: 'a' }],
      });
      element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-routing"]')?.click();

      const routing = element.shadowRoot?.querySelector('aidex-routing-activity');
      expect(routing?.shadowRoot?.querySelector('aidex-execution-inspector')).toBeNull();
    });

    it('the selected execution persists correctly after navigating from Routing to Overview', () => {
      const { element, observability } = mount();
      observability.trackRoutingDecision({
        executionId: 'exec-routed',
        candidatesConsidered: [{ providerType: 'gemini', modelId: 'a' }],
      });
      element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-routing"]')?.click();
      element.shadowRoot
        ?.querySelector('aidex-routing-activity')
        ?.shadowRoot?.querySelector<HTMLButtonElement>('button[aria-label="Inspect execution exec-routed"]')
        ?.click();

      element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-overview"]')?.click();

      const inspector = element.shadowRoot?.querySelector('aidex-execution-inspector') as HTMLElement;
      expect(inspector.hidden).toBe(false);
      expect(inspector.shadowRoot?.textContent).toContain('exec-routed');
    });

    it('existing Overview -> Inspect and Executions -> Inspect (Row 14N) still work unchanged', () => {
      const { element, observability } = mount();
      observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' });
      element.shadowRoot
        ?.querySelector('aidex-overview')
        ?.shadowRoot?.querySelector('aidex-recent-executions')
        ?.shadowRoot?.querySelector<HTMLButtonElement>('button[aria-label="Inspect execution exec-1"]')
        ?.click();

      let inspector = element.shadowRoot?.querySelector('aidex-execution-inspector') as HTMLElement;
      expect(inspector.hidden).toBe(false);
      expect(inspector.shadowRoot?.textContent).toContain('exec-1');

      element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-executions"]')?.click();
      inspector = element.shadowRoot?.querySelector('aidex-execution-inspector') as HTMLElement;
      expect(inspector.hidden).toBe(false);
      expect(inspector.shadowRoot?.textContent).toContain('exec-1');
    });

    it('the mobile drawer remains fully functional after a Routing -> Inspect navigation', () => {
      const { element, observability } = mount();
      observability.trackRoutingDecision({
        executionId: 'exec-routed',
        candidatesConsidered: [{ providerType: 'gemini', modelId: 'a' }],
      });
      element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-routing"]')?.click();
      element.shadowRoot
        ?.querySelector('aidex-routing-activity')
        ?.shadowRoot?.querySelector<HTMLButtonElement>('button[aria-label="Inspect execution exec-routed"]')
        ?.click();

      const menuButton = element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-menu-button"]');
      menuButton?.click();
      expect(menuButton?.getAttribute('aria-expanded')).toBe('true');

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      expect(menuButton?.getAttribute('aria-expanded')).toBe('false');
    });

    it('production fix: opening the inspector from Overview for an execution with routing data stays on Overview — the nested Routing view renders no Inspect action to navigate away with', () => {
      const { element, observability } = mount();
      observability.trackRoutingDecision({
        executionId: 'exec-routed',
        candidatesConsidered: [{ providerType: 'gemini', modelId: 'a' }],
        selected: { providerType: 'gemini', modelId: 'a' },
      });

      element.shadowRoot
        ?.querySelector('aidex-overview')
        ?.shadowRoot?.querySelector('aidex-recent-executions')
        ?.shadowRoot?.querySelector<HTMLButtonElement>('button[aria-label="Inspect execution exec-routed"]')
        ?.click();

      expect(element.activeSection).toBe('overview');
      const inspector = element.shadowRoot?.querySelector('aidex-execution-inspector') as HTMLElement;
      expect(inspector.hidden).toBe(false);
      expect(inspector.shadowRoot?.textContent).toContain('exec-routed');

      const nestedRouting = inspector.shadowRoot?.querySelector('aidex-routing-activity');
      expect(nestedRouting?.shadowRoot?.querySelector('button')).toBeNull();
      expect(element.activeSection).toBe('overview');
    });
  });

  describe('shell heading (Row 14N)', () => {
    it.each(['overview', 'executions', 'routing', 'guardrails', 'connections', 'providers', 'ai-control', 'observability'] as const)(
      'exactly one h1 exists when the %s section is active',
      (section) => {
        const { element } = mount();
        element.shadowRoot?.querySelector<HTMLButtonElement>(`[data-testid="aidex-control-center-nav-${section}"]`)?.click();

        expect(element.shadowRoot?.querySelectorAll('h1')).toHaveLength(1);
      }
    );

    it('the persistent h1 reads "AI Control Center" and stays present across navigation', () => {
      const { element } = mount();
      expect(element.shadowRoot?.querySelector('h1')?.textContent).toBe('AI Control Center');

      element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-connections"]')?.click();

      expect(element.shadowRoot?.querySelector('h1')?.textContent).toBe('AI Control Center');
    });
  });

  describe('heading hierarchy validity (Row 14P)', () => {
    const SECTION_CHILD_TAG: Record<string, string> = {
      overview: 'aidex-overview',
      executions: 'aidex-recent-executions',
      routing: 'aidex-routing-activity',
      guardrails: 'aidex-guardrail-activity',
      connections: 'aidex-connections-grid',
      providers: 'aidex-providers-grid',
      'ai-control': 'aidex-ai-control-panel',
      observability: 'aidex-observability-panel',
    };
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

    it.each(Object.keys(SECTION_CHILD_TAG))(
      'the %s section has its own real h2 section heading, one shadow tree below the shell h1',
      (section) => {
        const { element } = mount();
        element.shadowRoot?.querySelector<HTMLButtonElement>(`[data-testid="aidex-control-center-nav-${section}"]`)?.click();

        expect(element.shadowRoot?.querySelector('h1')?.textContent).toBe('AI Control Center');
        const child = element.shadowRoot?.querySelector(SECTION_CHILD_TAG[section]);
        expect(child?.shadowRoot?.querySelector('h2')?.textContent).toBe(SECTION_H2[section]);
        // No h1 exists anywhere inside a composed section's own shadow tree — the shell owns the only one.
        expect(child?.shadowRoot?.querySelector('h1')).toBeNull();
      }
    );

    it('AI Control\'s h3 ("Feature Overrides") is preceded by its own h2 ("AI Control") — no orphaned heading level', () => {
      const { element } = mount();
      element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-ai-control"]')?.click();

      const aiControl = element.shadowRoot?.querySelector('aidex-ai-control-panel');
      const headings = [...(aiControl?.shadowRoot?.querySelectorAll('h1, h2, h3') ?? [])];
      const levels = headings.map((heading) => Number(heading.tagName.slice(1)));
      const h3Index = levels.indexOf(3);
      expect(h3Index).toBeGreaterThan(-1);
      expect(levels.slice(0, h3Index)).toContain(2);
    });

    it('Routing\'s h3s ("Candidates considered"/"Attempts"/"Selected") are preceded by their own h2 ("Routing Activity")', () => {
      const { element, observability } = mount();
      observability.trackRoutingDecision({
        executionId: 'exec-routed',
        candidatesConsidered: [{ providerType: 'gemini', modelId: 'a' }],
        selected: { providerType: 'gemini', modelId: 'a' },
      });
      element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-routing"]')?.click();

      const routing = element.shadowRoot?.querySelector('aidex-routing-activity');
      const headings = [...(routing?.shadowRoot?.querySelectorAll('h1, h2, h3') ?? [])];
      const levels = headings.map((heading) => Number(heading.tagName.slice(1)));
      const firstH3Index = levels.indexOf(3);
      expect(firstH3Index).toBeGreaterThan(-1);
      expect(levels.slice(0, firstH3Index)).toContain(2);
    });

    it('cross-framework parity: the Routing section heading reads "Routing Activity", matching @aidex/admin-react\'s <RoutingDetail> — not "Routing Detail"', () => {
      const { element } = mount();
      element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-routing"]')?.click();

      const routing = element.shadowRoot?.querySelector('aidex-routing-activity');
      expect(routing?.shadowRoot?.querySelector('h2')?.textContent).toBe('Routing Activity');
    });
  });

  describe('Execution Inspector nested Routing Activity heading hierarchy (production patch #2)', () => {
    function openInspectorWithRouting() {
      const { element, observability } = mount();
      observability.trackRoutingDecision({
        executionId: 'exec-routed',
        candidatesConsidered: [{ providerType: 'gemini', modelId: 'a' }],
        selected: { providerType: 'gemini', modelId: 'a' },
      });
      element.shadowRoot
        ?.querySelector('aidex-overview')
        ?.shadowRoot?.querySelector('aidex-recent-executions')
        ?.shadowRoot?.querySelector<HTMLButtonElement>('button[aria-label="Inspect execution exec-routed"]')
        ?.click();
      return { element, observability };
    }

    it('the Inspector has exactly one h2 — the nested Routing Activity heading is demoted to h3, not a second h2', () => {
      const { element } = openInspectorWithRouting();

      const inspector = element.shadowRoot?.querySelector('aidex-execution-inspector');
      expect(inspector?.shadowRoot?.querySelectorAll('h2')).toHaveLength(1);
      expect(inspector?.shadowRoot?.querySelector('h2')?.textContent).toBe('Execution Inspector');

      const routing = inspector?.shadowRoot?.querySelector('aidex-routing-activity');
      expect(routing?.shadowRoot?.querySelector('h2')).toBeNull();
      expect(routing?.shadowRoot?.querySelector('h3')?.textContent).toBe('Routing Activity');
    });

    it('the nested Routing Activity\'s own subsections render as h4, one level below its own h3', () => {
      const { element } = openInspectorWithRouting();

      const routing = element.shadowRoot?.querySelector('aidex-execution-inspector')?.shadowRoot?.querySelector('aidex-routing-activity');
      expect(routing?.shadowRoot?.querySelectorAll('h4')).toHaveLength(3);
      expect(routing?.shadowRoot?.querySelector('h3')).not.toBeNull();
      const h4Texts = [...(routing?.shadowRoot?.querySelectorAll('h4') ?? [])].map((h) => h.textContent);
      expect(h4Texts).toEqual(['Candidates considered', 'Attempts', 'Selected']);
    });

    it('exactly one h1 exists in the assembled shell with the Inspector open, and no heading level ever jumps by more than one across the composed shadow trees', () => {
      const { element } = openInspectorWithRouting();

      expect(element.shadowRoot?.querySelectorAll('h1')).toHaveLength(1);

      const inspector = element.shadowRoot?.querySelector('aidex-execution-inspector');
      const inspectorHeadings = [...(inspector?.shadowRoot?.querySelectorAll('h1, h2, h3') ?? [])].map((h) =>
        Number(h.tagName.slice(1))
      );
      const routing = inspector?.shadowRoot?.querySelector('aidex-routing-activity');
      const routingHeadings = [...(routing?.shadowRoot?.querySelectorAll('h1, h2, h3, h4') ?? [])].map((h) =>
        Number(h.tagName.slice(1))
      );
      // Inspector's own tree: h2 then h3s only (no h1). Routing's own nested tree: h3 then h4s only.
      expect(inspectorHeadings.every((level) => level === 2 || level === 3)).toBe(true);
      expect(routingHeadings[0]).toBe(3);
      expect(routingHeadings.slice(1).every((level) => level === 4)).toBe(true);
    });

    it('standalone Routing (not nested in the Inspector) is unaffected — still h2 + h3, never demoted', () => {
      const { element, observability } = mount();
      observability.trackRoutingDecision({
        executionId: 'exec-routed',
        candidatesConsidered: [{ providerType: 'gemini', modelId: 'a' }],
        selected: { providerType: 'gemini', modelId: 'a' },
      });
      element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-routing"]')?.click();

      const routing = element.shadowRoot?.querySelector('aidex-routing-activity');
      expect(routing?.shadowRoot?.querySelector('h2')?.textContent).toBe('Routing Activity');
      expect(routing?.shadowRoot?.querySelectorAll('h3')).toHaveLength(3);
      expect(routing?.shadowRoot?.querySelector('h4')).toBeNull();
    });
  });

  describe('responsive design-system consistency (Row 14O)', () => {
    it('establishes a named inline-size container on .aidex-shell-content, so descendant grids can query the actual sidebar-narrowed content width', () => {
      const { element } = mount();
      const style = element.shadowRoot?.querySelector('style')?.textContent ?? '';

      const contentBlock = /\.aidex-shell-content \{[^}]*\}/.exec(style)?.[0] ?? '';
      expect(contentBlock).toContain('container-type: inline-size');
      expect(contentBlock).toContain('container-name: aidex-content');
    });

    it('preserves the existing 768px shell drawer breakpoint unchanged', () => {
      const { element } = mount();
      const style = element.shadowRoot?.querySelector('style')?.textContent ?? '';

      expect(style).toContain('@media (max-width: 768px)');
      expect(style).toContain('.aidex-shell-menu-button { display: inline-flex; }');
    });

    it('preserves the existing 1024px execution workspace split breakpoint unchanged', () => {
      const { element } = mount();
      const style = element.shadowRoot?.querySelector('style')?.textContent ?? '';

      expect(style).toContain('@media (min-width: 1024px)');
      expect(style).toContain("grid-template-columns: minmax(0, 1fr) 380px;");
    });

    it('the mobile drawer toggle, backdrop, Escape-to-close, and focus-return behavior are unaffected by the container-query change', () => {
      const { element } = mount();
      const menuButton = element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-menu-button"]');
      menuButton?.click();

      expect(menuButton?.getAttribute('aria-expanded')).toBe('true');
      expect(element.shadowRoot?.querySelector('nav')?.getAttribute('data-open')).toBe('true');

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

      expect(menuButton?.getAttribute('aria-expanded')).toBe('false');
    });

    it('.aidex-shell-content keeps overflow-x:auto scoped to itself only — never a page-wide horizontal scroll', () => {
      const { element } = mount();
      const style = element.shadowRoot?.querySelector('style')?.textContent ?? '';
      const contentBlock = /\.aidex-shell-content \{[^}]*\}/.exec(style)?.[0] ?? '';

      expect(contentBlock).toContain('overflow-x: auto');
      expect(style).not.toMatch(/:host\s*\{[^}]*overflow/);
    });

    /**
     * jsdom does not resolve real CSS cascade/specificity, so it cannot
     * observe this bug directly: `.aidex-executions-workspace { display:
     * grid; ... }` is an ordinary author rule, and an ordinary author rule
     * always beats the UA stylesheet's `[hidden] { display: none }` —
     * regardless of specificity — so setting `.hidden = true` on the
     * Overview/Executions workspace wrapper left it visibly `display:
     * grid` in a real browser (confirmed via Playwright/Chromium), even
     * though `.hidden` read back as `true`. Both existing jsdom tests
     * elsewhere in this file that assert `.hidden === true` after
     * navigating away from Overview/Executions were passing the whole
     * time and never caught this. This test is the only thing in the
     * suite that can guard the fix — a real-browser check that the
     * override rule actually exists in the injected stylesheet text.
     */
    it('the hidden Overview/Executions workspace wrapper actually collapses — [hidden] overrides the class display:grid, not merely the DOM property', () => {
      const { element } = mount();
      const style = element.shadowRoot?.querySelector('style')?.textContent ?? '';

      expect(style).toContain('.aidex-executions-workspace[hidden] { display: none; }');
    });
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

  it('clicking "AI Control" shows the real AI Control panel with real data', () => {
    const { element } = mount();

    element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-ai-control"]')?.click();

    expect(element.activeSection).toBe('ai-control');
    const aiControl = element.shadowRoot?.querySelector('aidex-ai-control-panel');
    expect(aiControl?.shadowRoot?.querySelector('[data-testid="aidex-ai-control-panel-global-value"]')?.textContent).toBe('Enabled');
  });

  it('clicking "Observability" shows the real Observability panel with real data', () => {
    const { element, observability } = mount();
    observability.trackTokens({ totalTokens: 42 });

    element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-observability"]')?.click();

    expect(element.activeSection).toBe('observability');
    const panel = element.shadowRoot?.querySelector('aidex-observability-panel');
    expect(panel?.shadowRoot?.querySelector('[data-testid="aidex-observability-panel-tokens-value"]')?.textContent).toBe('42');
  });

  it('the placeholder machinery never activates now that every navigation destination is implemented', () => {
    const { element } = mount();
    for (const section of ['overview', 'executions', 'routing', 'guardrails', 'connections', 'providers', 'ai-control', 'observability']) {
      element.shadowRoot?.querySelector<HTMLButtonElement>(`[data-testid="aidex-control-center-nav-${section}"]`)?.click();
      const placeholder = element.shadowRoot?.querySelector('[data-testid="aidex-control-center-placeholder"]');
      expect((placeholder as HTMLElement).hidden).toBe(true);
    }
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

  describe('mobile drawer focus behavior (production patch #2)', () => {
    it('A: opening the drawer moves focus to its first nav item', () => {
      const { element } = mount();
      const menuButton = element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-menu-button"]');
      menuButton?.click();

      const overviewButton = element.shadowRoot?.querySelector('[data-testid="aidex-control-center-nav-overview"]');
      expect(element.shadowRoot?.activeElement).toBe(overviewButton);
    });

    it('B: Tab on the last nav item wraps focus back to the first — it does not escape the drawer', () => {
      const { element } = mount();
      element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-menu-button"]')?.click();
      element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-observability"]')?.focus();

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));

      const overviewButton = element.shadowRoot?.querySelector('[data-testid="aidex-control-center-nav-overview"]');
      expect(element.shadowRoot?.activeElement).toBe(overviewButton);
    });

    it('C: Shift+Tab on the first nav item wraps focus back to the last — it does not escape the drawer', () => {
      const { element } = mount();
      element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-menu-button"]')?.click();
      const overviewButton = element.shadowRoot?.querySelector('[data-testid="aidex-control-center-nav-overview"]');
      expect(element.shadowRoot?.activeElement).toBe(overviewButton);

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true }));

      const observabilityButton = element.shadowRoot?.querySelector('[data-testid="aidex-control-center-nav-observability"]');
      expect(element.shadowRoot?.activeElement).toBe(observabilityButton);
    });

    it('E: Escape restores real focus to the menu trigger, not just aria-expanded', () => {
      const { element } = mount();
      const menuButton = element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-menu-button"]');
      menuButton?.click();
      expect(element.shadowRoot?.activeElement).not.toBe(menuButton);

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

      expect(element.shadowRoot?.activeElement).toBe(menuButton);
    });

    it('G: selecting a nav item while the drawer is open restores real focus to the menu trigger', () => {
      const { element } = mount();
      const menuButton = element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-menu-button"]');
      menuButton?.click();

      element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-routing"]')?.click();

      expect(element.shadowRoot?.activeElement).toBe(menuButton);
    });

    it('H: on desktop (drawer never opened), selecting a nav item does not steal focus to the menu trigger', () => {
      const { element } = mount();
      const menuButton = element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-menu-button"]');
      const routingButton = element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-routing"]');

      routingButton?.focus();
      routingButton?.click();

      expect(element.shadowRoot?.activeElement).toBe(routingButton);
      expect(element.shadowRoot?.activeElement).not.toBe(menuButton);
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

  it('reserves the accent color for the active navigation item only, using existing accent tokens', () => {
    const { element } = mount();
    const style = element.shadowRoot?.querySelector('style')?.textContent ?? '';
    expect(style).toContain("aidex-shell-nav-item[aria-current='page']");
    expect(style).toContain('var(--aidex-accent-subtle');
    expect(style).toContain('var(--aidex-accent,');
  });

  it('respects prefers-reduced-motion', () => {
    const { element } = mount();
    const style = element.shadowRoot?.querySelector('style')?.textContent ?? '';
    expect(style).toContain('prefers-reduced-motion: reduce');
  });

  it('reflects controller changes reactively while a non-Overview section is active', () => {
    const { element, observability } = mount();
    element.shadowRoot?.querySelector<HTMLButtonElement>('[data-testid="aidex-control-center-nav-executions"]')?.click();

    observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-live' });

    const executions = element.shadowRoot?.querySelector('aidex-recent-executions');
    expect(executions?.shadowRoot?.querySelector('[data-testid="aidex-recent-executions-row-exec-live"]')).not.toBeNull();
  });
});
