// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { AdminController } from '@aidex/admin';
import { ConnectionManager } from '@aidex/connections';
import { InMemoryAIFeatureControl } from '@aidex/ai-control';
import { StubProvider } from '@aidex/providers';
import { AidexProvidersElement } from './AidexProvidersElement.js';

describe('<aidex-providers>', () => {
  it('lists a capable provider\'s supported capabilities', () => {
    const connectionManager = new ConnectionManager();
    connectionManager.registerProviderFactory('stub-capable', (config) => new StubProvider(config as { name?: string }));
    connectionManager.register({ id: 'primary', providerType: 'stub-capable', config: { apiKey: 'secret' } });
    const controller = new AdminController({ connectionManager, aiControl: new InMemoryAIFeatureControl() });

    const element = new AidexProvidersElement();
    document.body.append(element);
    element.controller = controller;

    const item = element.shadowRoot?.querySelector('[data-testid="aidex-providers-item-primary"]');
    expect(item?.textContent).toContain('primary (stub-capable)');
    expect(item?.textContent).toContain('text-generation');

    element.remove();
  });

  it('shows resolutionError instead of throwing for a disabled connection', () => {
    const connectionManager = new ConnectionManager();
    connectionManager.registerProviderFactory('stub-capable', (config) => new StubProvider(config as { name?: string }));
    connectionManager.register({ id: 'primary', providerType: 'stub-capable', config: {}, enabled: false });
    const controller = new AdminController({ connectionManager, aiControl: new InMemoryAIFeatureControl() });

    const element = new AidexProvidersElement();
    document.body.append(element);
    element.controller = controller;

    const item = element.shadowRoot?.querySelector('[data-testid="aidex-providers-item-primary"]');
    expect(item?.textContent).toContain('unresolved (DisabledConnectionError)');

    element.remove();
  });

  it('never renders connection config/secrets into the DOM', () => {
    const connectionManager = new ConnectionManager();
    connectionManager.registerProviderFactory('stub-capable', (config) => new StubProvider(config as { name?: string }));
    connectionManager.register({ id: 'primary', providerType: 'stub-capable', config: { apiKey: 'sk-super-secret' } });
    const controller = new AdminController({ connectionManager, aiControl: new InMemoryAIFeatureControl() });

    const element = new AidexProvidersElement();
    document.body.append(element);
    element.controller = controller;

    expect(element.shadowRoot?.innerHTML).not.toContain('sk-super-secret');

    element.remove();
  });
});
