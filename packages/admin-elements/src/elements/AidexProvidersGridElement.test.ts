// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { AdminController } from '@aidex/admin';
import { ConnectionManager } from '@aidex/connections';
import { InMemoryAIFeatureControl } from '@aidex/ai-control';
import { StubProvider } from '@aidex/providers';
import { AidexProvidersGridElement } from './AidexProvidersGridElement.js';

function mount(connectionManager = new ConnectionManager()): { element: AidexProvidersGridElement } {
  const controller = new AdminController({ connectionManager, aiControl: new InMemoryAIFeatureControl() });
  const element = new AidexProvidersGridElement();
  document.body.append(element);
  element.controller = controller;
  return { element };
}

describe('<aidex-providers-grid>', () => {
  afterEach(() => {
    document.querySelectorAll('aidex-providers-grid').forEach((el) => el.remove());
  });

  it('registers as a custom element', () => {
    expect(customElements.get('aidex-providers-grid')).toBe(AidexProvidersGridElement);
  });

  it('shows a polished empty state when there are no providers', () => {
    const { element } = mount();
    expect(element.shadowRoot?.querySelector('.aidex-providers-grid-empty')?.textContent).toContain('No providers to display');
    expect(element.shadowRoot?.querySelector('[data-testid="aidex-providers-grid"]')).toBeNull();
  });

  it("renders a provider card with connection id, provider type, and Enabled status", () => {
    const connectionManager = new ConnectionManager();
    connectionManager.registerProviderFactory('stub-capable', (config) => new StubProvider(config as { name?: string }));
    connectionManager.register({ id: 'primary', providerType: 'stub-capable', config: {} });
    const { element } = mount(connectionManager);

    const card = element.shadowRoot?.querySelector('[data-testid="aidex-providers-grid-item-primary"]');
    expect(card?.textContent).toContain('primary');
    expect(card?.textContent).toContain('stub-capable');
    expect(card?.querySelector('[data-status="success"]')?.textContent).toBe('Enabled');
  });

  it('renders each supported capability as an individual chip, never JSON.stringify', () => {
    const connectionManager = new ConnectionManager();
    connectionManager.registerProviderFactory('stub-capable', (config) => new StubProvider(config as { name?: string }));
    connectionManager.register({ id: 'primary', providerType: 'stub-capable', config: {} });
    const { element } = mount(connectionManager);

    const chips = element.shadowRoot?.querySelector('[data-testid="aidex-providers-grid-capabilities-primary"]');
    expect(chips?.querySelectorAll('.aidex-capability-chip').length).toBeGreaterThan(0);
    expect(chips?.textContent).toContain('text-generation');
    expect(element.shadowRoot?.innerHTML).not.toContain('{"text-generation"');
  });

  it('shows "No capabilities reported." when the provider is not a CapableProvider', () => {
    const connectionManager = new ConnectionManager();
    connectionManager.registerProviderFactory('plain', () => ({ generate: async () => ({}) }) as never);
    connectionManager.register({ id: 'plain-conn', providerType: 'plain', config: {} });
    const { element } = mount(connectionManager);

    const card = element.shadowRoot?.querySelector('[data-testid="aidex-providers-grid-item-plain-conn"]');
    expect(card?.textContent).toContain('No capabilities reported.');
    expect(card?.querySelector('[data-testid="aidex-providers-grid-capabilities-plain-conn"]')).toBeNull();
  });

  it('shows a resolution issue (error.name only) for a disabled connection, never reinterpreted as health', () => {
    const connectionManager = new ConnectionManager();
    connectionManager.registerProviderFactory('stub-capable', (config) => new StubProvider(config as { name?: string }));
    connectionManager.register({ id: 'primary', providerType: 'stub-capable', config: {}, enabled: false });
    const { element } = mount(connectionManager);

    const errorBadge = element.shadowRoot?.querySelector('[data-testid="aidex-providers-grid-error-primary"]');
    expect(errorBadge?.textContent).toBe('Resolution issue: DisabledConnectionError');
    expect(errorBadge?.getAttribute('data-status')).toBe('danger');
    // No capability section and no fabricated health/status word for this card.
    expect(element.shadowRoot?.querySelector('[data-testid="aidex-providers-grid-capabilities-primary"]')).toBeNull();
  });

  it('does not render a capability section at all when resolutionError is present', () => {
    const connectionManager = new ConnectionManager();
    connectionManager.registerProviderFactory('stub-capable', (config) => new StubProvider(config as { name?: string }));
    connectionManager.register({ id: 'primary', providerType: 'stub-capable', config: {}, enabled: false });
    const { element } = mount(connectionManager);

    const card = element.shadowRoot?.querySelector('[data-testid="aidex-providers-grid-item-primary"]');
    expect(card?.textContent).not.toContain('No capabilities reported.');
  });

  it('renders multiple providers as separate cards', () => {
    const connectionManager = new ConnectionManager();
    connectionManager.registerProviderFactory('stub-capable', (config) => new StubProvider(config as { name?: string }));
    connectionManager.register({ id: 'a', providerType: 'stub-capable', config: {} });
    connectionManager.register({ id: 'b', providerType: 'stub-capable', config: {} });
    const { element } = mount(connectionManager);

    expect(element.shadowRoot?.querySelectorAll('[data-testid^="aidex-providers-grid-item-"]')).toHaveLength(2);
  });

  it('never renders connection config/secrets into the DOM', () => {
    const connectionManager = new ConnectionManager();
    connectionManager.registerProviderFactory('stub-capable', (config) => new StubProvider(config as { name?: string }));
    connectionManager.register({ id: 'primary', providerType: 'stub-capable', config: { apiKey: 'sk-super-secret' } });
    const { element } = mount(connectionManager);

    expect(element.shadowRoot?.innerHTML).not.toContain('sk-super-secret');
  });

  it('updates reactively when a new connection/provider is registered through the controller', () => {
    const connectionManager = new ConnectionManager();
    connectionManager.registerProviderFactory('stub-capable', (config) => new StubProvider(config as { name?: string }));
    const { element } = mount(connectionManager);

    expect(element.shadowRoot?.querySelector('[data-testid="aidex-providers-grid"]')).toBeNull();

    element.controller?.registerConnection({ id: 'live', providerType: 'stub-capable', config: {} });

    expect(element.shadowRoot?.querySelector('[data-testid="aidex-providers-grid-item-live"]')).not.toBeNull();
  });
});
