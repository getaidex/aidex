// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { render, screen, act, cleanup } from '@testing-library/react';
import React from 'react';
import { AdminController } from '@aidex/admin';
import { ConnectionManager } from '@aidex/connections';
import { InMemoryAIFeatureControl } from '@aidex/ai-control';
import { StubProvider } from '@aidex/providers';
import { ProvidersGrid } from './ProvidersGrid.js';

afterEach(cleanup);

function makeController(connectionManager = new ConnectionManager()) {
  const controller = new AdminController({ connectionManager, aiControl: new InMemoryAIFeatureControl() });
  return { controller, connectionManager };
}

describe('ProvidersGrid', () => {
  it('shows a polished empty state when there are no providers', () => {
    const { controller } = makeController();
    render(React.createElement(ProvidersGrid, { controller }));

    expect(screen.getByTestId('providers-grid-empty')).toHaveTextContent('No providers to display');
  });

  it('renders a provider card with connection id, provider type, and Enabled status', () => {
    const connectionManager = new ConnectionManager();
    connectionManager.registerProviderFactory('stub-capable', (config) => new StubProvider(config as { name?: string }));
    connectionManager.register({ id: 'primary', providerType: 'stub-capable', config: {} });
    const { controller } = makeController(connectionManager);
    render(React.createElement(ProvidersGrid, { controller }));

    const card = screen.getByTestId('providers-grid-item-primary');
    expect(card).toHaveTextContent('primary');
    expect(card).toHaveTextContent('stub-capable');
    expect(card.querySelector('[data-status="success"]')).toHaveTextContent('Enabled');
  });

  it('renders each supported capability as an individual chip, never JSON.stringify', () => {
    const connectionManager = new ConnectionManager();
    connectionManager.registerProviderFactory('stub-capable', (config) => new StubProvider(config as { name?: string }));
    connectionManager.register({ id: 'primary', providerType: 'stub-capable', config: {} });
    const { controller } = makeController(connectionManager);
    render(React.createElement(ProvidersGrid, { controller }));

    const chips = screen.getByTestId('providers-grid-capabilities-primary');
    expect(chips.querySelectorAll('.aidex-capability-chip').length).toBeGreaterThan(0);
    expect(chips).toHaveTextContent('text-generation');
    expect(document.body.innerHTML).not.toMatch(/"text-generation"\s*:\s*true/);
  });

  it('shows "No capabilities reported." when the provider is not a CapableProvider', () => {
    const connectionManager = new ConnectionManager();
    connectionManager.registerProviderFactory('plain', () => ({ generate: async () => ({}) }) as never);
    connectionManager.register({ id: 'plain-conn', providerType: 'plain', config: {} });
    const { controller } = makeController(connectionManager);
    render(React.createElement(ProvidersGrid, { controller }));

    const card = screen.getByTestId('providers-grid-item-plain-conn');
    expect(card).toHaveTextContent('No capabilities reported.');
    expect(screen.queryByTestId('providers-grid-capabilities-plain-conn')).not.toBeInTheDocument();
  });

  it('shows a resolution issue (error.name only) for a disabled connection, never reinterpreted as health', () => {
    const connectionManager = new ConnectionManager();
    connectionManager.registerProviderFactory('stub-capable', (config) => new StubProvider(config as { name?: string }));
    connectionManager.register({ id: 'primary', providerType: 'stub-capable', config: {}, enabled: false });
    const { controller } = makeController(connectionManager);
    render(React.createElement(ProvidersGrid, { controller }));

    const errorBadge = screen.getByTestId('providers-grid-error-primary');
    expect(errorBadge).toHaveTextContent('Resolution issue: DisabledConnectionError');
    expect(errorBadge).toHaveAttribute('data-status', 'danger');
  });

  it('does not render a capability section at all when resolutionError is present', () => {
    const connectionManager = new ConnectionManager();
    connectionManager.registerProviderFactory('stub-capable', (config) => new StubProvider(config as { name?: string }));
    connectionManager.register({ id: 'primary', providerType: 'stub-capable', config: {}, enabled: false });
    const { controller } = makeController(connectionManager);
    render(React.createElement(ProvidersGrid, { controller }));

    expect(screen.getByTestId('providers-grid-item-primary')).not.toHaveTextContent('No capabilities reported.');
  });

  it('renders multiple providers as separate cards', () => {
    const connectionManager = new ConnectionManager();
    connectionManager.registerProviderFactory('stub-capable', (config) => new StubProvider(config as { name?: string }));
    connectionManager.register({ id: 'a', providerType: 'stub-capable', config: {} });
    connectionManager.register({ id: 'b', providerType: 'stub-capable', config: {} });
    const { controller } = makeController(connectionManager);
    render(React.createElement(ProvidersGrid, { controller }));

    expect(screen.getByTestId('providers-grid-item-a')).toBeInTheDocument();
    expect(screen.getByTestId('providers-grid-item-b')).toBeInTheDocument();
  });

  it('never renders connection config/secrets into the DOM', () => {
    const connectionManager = new ConnectionManager();
    connectionManager.registerProviderFactory('stub-capable', (config) => new StubProvider(config as { name?: string }));
    connectionManager.register({ id: 'primary', providerType: 'stub-capable', config: { apiKey: 'sk-super-secret' } });
    const { controller } = makeController(connectionManager);
    render(React.createElement(ProvidersGrid, { controller }));

    expect(document.body.innerHTML).not.toContain('sk-super-secret');
  });

  it('updates reactively when a new connection/provider is registered through the controller', () => {
    const connectionManager = new ConnectionManager();
    connectionManager.registerProviderFactory('stub-capable', (config) => new StubProvider(config as { name?: string }));
    const { controller } = makeController(connectionManager);
    render(React.createElement(ProvidersGrid, { controller }));

    expect(screen.getByTestId('providers-grid-empty')).toBeInTheDocument();

    act(() => controller.registerConnection({ id: 'live', providerType: 'stub-capable', config: {} }));

    expect(screen.getByTestId('providers-grid-item-live')).toBeInTheDocument();
  });

  it('preserves consumer-provided className', () => {
    const { controller } = makeController();
    render(React.createElement(ProvidersGrid, { controller, className: 'consumer-class' }));

    expect(screen.getByTestId('providers-grid')).toHaveClass('consumer-class');
  });
});
