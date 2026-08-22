// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { AdminController } from '@aidex/admin';
import { ConnectionManager } from '@aidex/connections';
import { InMemoryAIFeatureControl } from '@aidex/ai-control';
import { AidexConnectionsGridElement } from './AidexConnectionsGridElement.js';

function mount(connectionManager = new ConnectionManager()): { element: AidexConnectionsGridElement; connectionManager: ConnectionManager } {
  const controller = new AdminController({ connectionManager, aiControl: new InMemoryAIFeatureControl() });
  const element = new AidexConnectionsGridElement();
  document.body.append(element);
  element.controller = controller;
  return { element, connectionManager };
}

describe('<aidex-connections-grid>', () => {
  afterEach(() => {
    document.querySelectorAll('aidex-connections-grid').forEach((el) => el.remove());
  });

  it('registers as a custom element', () => {
    expect(customElements.get('aidex-connections-grid')).toBe(AidexConnectionsGridElement);
  });

  it('shows a polished empty state when there are no connections', () => {
    const { element } = mount();
    expect(element.shadowRoot?.querySelector('.aidex-connections-grid-empty')?.textContent).toContain(
      'No connections registered yet'
    );
    expect(element.shadowRoot?.querySelector('[data-testid="aidex-connections-grid"]')).toBeNull();
  });

  it('renders a connection card with id, provider type, and Enabled status', () => {
    const connectionManager = new ConnectionManager();
    connectionManager.register({ id: 'primary', providerType: 'gemini', config: {}, enabled: true });
    const { element } = mount(connectionManager);

    const card = element.shadowRoot?.querySelector('[data-testid="aidex-connections-grid-item-primary"]');
    expect(card?.textContent).toContain('primary');
    expect(card?.textContent).toContain('gemini');
    expect(card?.querySelector('[data-status="success"]')?.textContent).toBe('Enabled');
  });

  it('renders Disabled status for a disabled connection, using the same wording as the connection state — never Healthy/Online/Connected/Operational', () => {
    const connectionManager = new ConnectionManager();
    connectionManager.register({ id: 'off', providerType: 'gemini', config: {}, enabled: false });
    const { element } = mount(connectionManager);

    const card = element.shadowRoot?.querySelector('[data-testid="aidex-connections-grid-item-off"]');
    expect(card?.querySelector('[data-status="neutral"]')?.textContent).toBe('Disabled');
    expect(card?.textContent?.toLowerCase()).not.toContain('healthy');
    expect(card?.textContent?.toLowerCase()).not.toContain('online');
    expect(card?.textContent?.toLowerCase()).not.toContain('connected');
    expect(card?.textContent?.toLowerCase()).not.toContain('operational');
  });

  it('renders multiple connections as separate cards', () => {
    const connectionManager = new ConnectionManager();
    connectionManager.register({ id: 'a', providerType: 'gemini', config: {} });
    connectionManager.register({ id: 'b', providerType: 'openai', config: {} });
    const { element } = mount(connectionManager);

    expect(element.shadowRoot?.querySelectorAll('[data-testid^="aidex-connections-grid-item-"]')).toHaveLength(2);
  });

  it('never renders connection config/secrets into the DOM', () => {
    const connectionManager = new ConnectionManager();
    connectionManager.register({ id: 'primary', providerType: 'gemini', config: { apiKey: 'sk-super-secret' } });
    const { element } = mount(connectionManager);

    expect(element.shadowRoot?.innerHTML).not.toContain('sk-super-secret');
  });

  it('never renders arbitrary caller-supplied metadata (unsafe, unstructured field)', () => {
    const connectionManager = new ConnectionManager();
    connectionManager.register({
      id: 'primary',
      providerType: 'gemini',
      config: {},
      metadata: { internalNote: 'SECRET_METADATA_SHOULD_NOT_APPEAR' },
    });
    const { element } = mount(connectionManager);

    expect(element.shadowRoot?.innerHTML).not.toContain('SECRET_METADATA_SHOULD_NOT_APPEAR');
  });

  it('updates reactively when a connection is registered through the controller', () => {
    const { element } = mount();
    expect(element.shadowRoot?.querySelector('[data-testid="aidex-connections-grid"]')).toBeNull();

    element.controller?.registerConnection({ id: 'live', providerType: 'gemini', config: {} });

    expect(element.shadowRoot?.querySelector('[data-testid="aidex-connections-grid-item-live"]')).not.toBeNull();
  });
});
