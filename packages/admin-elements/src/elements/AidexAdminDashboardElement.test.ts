// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { AdminController } from '@aidex/admin';
import { ConnectionManager } from '@aidex/connections';
import { InMemoryAIFeatureControl } from '@aidex/ai-control';
import { AidexAdminDashboardElement } from './AidexAdminDashboardElement.js';

function makeController(): AdminController {
  const connectionManager = new ConnectionManager();
  connectionManager.registerProviderFactory('stub', () => ({
    name: 'stub',
    async generate(prompt) {
      return { content: prompt.content };
    },
  }));
  connectionManager.register({ id: 'primary', providerType: 'stub', config: {} });
  return new AdminController({ connectionManager, aiControl: new InMemoryAIFeatureControl() });
}

describe('<aidex-admin>', () => {
  it('composes every child element and propagates the controller to each', () => {
    const controller = makeController();
    const element = new AidexAdminDashboardElement();
    document.body.append(element);
    element.controller = controller;

    expect(element.shadowRoot?.querySelector('aidex-health')).toBeTruthy();
    expect(element.shadowRoot?.querySelector('aidex-ai-control')).toBeTruthy();
    expect(element.shadowRoot?.querySelector('aidex-connections')).toBeTruthy();
    expect(element.shadowRoot?.querySelector('aidex-providers')).toBeTruthy();
    expect(element.shadowRoot?.querySelector('aidex-observability')).toBeTruthy();
    expect(element.shadowRoot?.querySelector('aidex-executions')).toBeTruthy();

    element.remove();
  });

  it('a child element renders live data through the dashboard-propagated controller', () => {
    const controller = makeController();
    const element = new AidexAdminDashboardElement();
    document.body.append(element);
    element.controller = controller;

    const connections = element.shadowRoot?.querySelector('aidex-connections');
    const item = connections?.shadowRoot?.querySelector('[data-testid="aidex-connections-item-primary"]');
    expect(item?.textContent).toContain('primary');

    element.remove();
  });

  it('does not rebuild child DOM nodes on a snapshot change — same element identities across renders', () => {
    const controller = makeController();
    const element = new AidexAdminDashboardElement();
    document.body.append(element);
    element.controller = controller;

    const healthBefore = element.shadowRoot?.querySelector('aidex-health');
    controller.setAIEnabled(false);
    const healthAfter = element.shadowRoot?.querySelector('aidex-health');

    expect(healthAfter).toBe(healthBefore);

    element.remove();
  });

  it('clearing the controller clears the dashboard and its children', () => {
    const controller = makeController();
    const element = new AidexAdminDashboardElement();
    document.body.append(element);
    element.controller = controller;

    element.controller = undefined;

    expect(element.shadowRoot?.querySelector('aidex-health')).toBeNull();

    element.remove();
  });
});
