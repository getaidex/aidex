// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { render, screen, act, cleanup } from '@testing-library/react';
import React from 'react';
import { AdminController } from '@aidex/admin';
import { ConnectionManager } from '@aidex/connections';
import { InMemoryAIFeatureControl } from '@aidex/ai-control';
import { ConnectionsGrid } from './ConnectionsGrid.js';

afterEach(cleanup);

function makeController(connectionManager = new ConnectionManager()) {
  const controller = new AdminController({ connectionManager, aiControl: new InMemoryAIFeatureControl() });
  return { controller, connectionManager };
}

describe('ConnectionsGrid', () => {
  it('shows a polished empty state when there are no connections', () => {
    const { controller } = makeController();
    render(React.createElement(ConnectionsGrid, { controller }));

    expect(screen.getByTestId('connections-grid-empty')).toHaveTextContent('No connections registered yet');
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('renders a connection card with id, provider type, and Enabled status', () => {
    const connectionManager = new ConnectionManager();
    connectionManager.register({ id: 'primary', providerType: 'gemini', config: {}, enabled: true });
    const { controller } = makeController(connectionManager);
    render(React.createElement(ConnectionsGrid, { controller }));

    const card = screen.getByTestId('connections-grid-item-primary');
    expect(card).toHaveTextContent('primary');
    expect(card).toHaveTextContent('gemini');
    expect(card.querySelector('[data-status="success"]')).toHaveTextContent('Enabled');
  });

  it('renders Disabled status, never Healthy/Online/Connected/Operational', () => {
    const connectionManager = new ConnectionManager();
    connectionManager.register({ id: 'off', providerType: 'gemini', config: {}, enabled: false });
    const { controller } = makeController(connectionManager);
    render(React.createElement(ConnectionsGrid, { controller }));

    const card = screen.getByTestId('connections-grid-item-off');
    expect(card.querySelector('[data-status="neutral"]')).toHaveTextContent('Disabled');
    const text = card.textContent?.toLowerCase() ?? '';
    expect(text).not.toContain('healthy');
    expect(text).not.toContain('online');
    expect(text).not.toContain('connected');
    expect(text).not.toContain('operational');
  });

  it('renders multiple connections as separate cards', () => {
    const connectionManager = new ConnectionManager();
    connectionManager.register({ id: 'a', providerType: 'gemini', config: {} });
    connectionManager.register({ id: 'b', providerType: 'openai', config: {} });
    const { controller } = makeController(connectionManager);
    render(React.createElement(ConnectionsGrid, { controller }));

    expect(screen.getByTestId('connections-grid-item-a')).toBeInTheDocument();
    expect(screen.getByTestId('connections-grid-item-b')).toBeInTheDocument();
  });

  it('never renders connection config/secrets into the DOM', () => {
    const connectionManager = new ConnectionManager();
    connectionManager.register({ id: 'primary', providerType: 'gemini', config: { apiKey: 'sk-super-secret' } });
    const { controller } = makeController(connectionManager);
    render(React.createElement(ConnectionsGrid, { controller }));

    expect(document.body.innerHTML).not.toContain('sk-super-secret');
  });

  it('never renders arbitrary caller-supplied metadata (unsafe, unstructured field)', () => {
    const connectionManager = new ConnectionManager();
    connectionManager.register({
      id: 'primary',
      providerType: 'gemini',
      config: {},
      metadata: { internalNote: 'SECRET_METADATA_SHOULD_NOT_APPEAR' },
    });
    const { controller } = makeController(connectionManager);
    render(React.createElement(ConnectionsGrid, { controller }));

    expect(document.body.innerHTML).not.toContain('SECRET_METADATA_SHOULD_NOT_APPEAR');
  });

  it('updates reactively when a connection is registered through the controller', () => {
    const { controller } = makeController();
    render(React.createElement(ConnectionsGrid, { controller }));

    expect(screen.getByTestId('connections-grid-empty')).toBeInTheDocument();

    act(() => controller.registerConnection({ id: 'live', providerType: 'gemini', config: {} }));

    expect(screen.getByTestId('connections-grid-item-live')).toBeInTheDocument();
    expect(screen.queryByTestId('connections-grid-empty')).not.toBeInTheDocument();
  });

  it('preserves consumer-provided className', () => {
    const { controller } = makeController();
    render(React.createElement(ConnectionsGrid, { controller, className: 'consumer-class' }));

    expect(screen.getByTestId('connections-grid')).toHaveClass('consumer-class');
  });
});
