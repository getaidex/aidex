// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { AdminController } from '@aidex/admin';
import { ConnectionManager } from '@aidex/connections';
import { InMemoryAIFeatureControl } from '@aidex/ai-control';
import { AidexConnectionsElement } from './AidexConnectionsElement.js';

function makeController(): { controller: AdminController; connectionManager: ConnectionManager } {
  const connectionManager = new ConnectionManager();
  connectionManager.registerProviderFactory('stub', () => ({
    name: 'stub',
    async generate(prompt) {
      return { content: prompt.content };
    },
  }));
  const controller = new AdminController({ connectionManager, aiControl: new InMemoryAIFeatureControl() });
  return { controller, connectionManager };
}

describe('<aidex-connections>', () => {
  it('renders one row per connection with identity/provider/status', () => {
    const { controller, connectionManager } = makeController();
    connectionManager.register({ id: 'primary', providerType: 'stub', config: {} });
    const element = new AidexConnectionsElement();
    document.body.append(element);
    element.controller = controller;

    const item = element.shadowRoot?.querySelector('[data-testid="aidex-connections-item-primary"]');
    expect(item?.textContent).toContain('primary');
    expect(item?.textContent).toContain('stub');
    expect(item?.textContent).toContain('enabled');

    element.remove();
  });

  it('disable/enable/remove buttons call through to AdminController and re-render', () => {
    const { controller, connectionManager } = makeController();
    connectionManager.register({ id: 'primary', providerType: 'stub', config: {} });
    const element = new AidexConnectionsElement();
    document.body.append(element);
    element.controller = controller;

    (
      element.shadowRoot?.querySelector('button[aria-label="Disable connection primary"]') as HTMLButtonElement
    ).click();
    expect(controller.getSnapshot().connections[0]?.enabled).toBe(false);

    (
      element.shadowRoot?.querySelector('button[aria-label="Remove connection primary"]') as HTMLButtonElement
    ).click();
    expect(controller.getSnapshot().connections).toEqual([]);
    expect(element.shadowRoot?.querySelector('[data-testid="aidex-connections-item-primary"]')).toBeNull();

    element.remove();
  });

  it('never renders connection config/secrets into the DOM', () => {
    const { controller, connectionManager } = makeController();
    connectionManager.register({ id: 'primary', providerType: 'stub', config: { apiKey: 'sk-super-secret' } });
    const element = new AidexConnectionsElement();
    document.body.append(element);
    element.controller = controller;

    expect(element.shadowRoot?.innerHTML).not.toContain('sk-super-secret');

    element.remove();
  });
});
