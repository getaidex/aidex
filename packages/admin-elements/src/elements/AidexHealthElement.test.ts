// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { AdminController } from '@aidex/admin';
import { ConnectionManager } from '@aidex/connections';
import { InMemoryAIFeatureControl } from '@aidex/ai-control';
import { AidexHealthElement } from './AidexHealthElement.js';

function makeController(enabled = true): AdminController {
  return new AdminController({
    connectionManager: new ConnectionManager(),
    aiControl: new InMemoryAIFeatureControl({ enabled }),
  });
}

describe('<aidex-health>', () => {
  it('registers as a custom element', () => {
    expect(customElements.get('aidex-health')).toBe(AidexHealthElement);
  });

  it('renders the current health status', () => {
    const element = new AidexHealthElement();
    document.body.append(element);
    element.controller = makeController();

    const badge = element.shadowRoot?.querySelector('[data-testid="aidex-health-badge"]');
    expect(badge?.textContent).toBe('ok');
    expect(badge?.getAttribute('data-health')).toBe('ok');

    element.remove();
  });

  it('updates when the underlying state changes', () => {
    const element = new AidexHealthElement();
    document.body.append(element);
    const controller = makeController();
    element.controller = controller;

    controller.setAIEnabled(false);

    const badge = element.shadowRoot?.querySelector('[data-testid="aidex-health-badge"]');
    expect(badge?.textContent).toBe('ai-disabled');

    element.remove();
  });
});
