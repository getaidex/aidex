// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { AdminController } from '@aidex/admin';
import { ConnectionManager } from '@aidex/connections';
import { InMemoryAIFeatureControl } from '@aidex/ai-control';
import { AidexAIControlElement } from './AidexAIControlElement.js';

function makeController(): { controller: AdminController; aiControl: InMemoryAIFeatureControl } {
  const aiControl = new InMemoryAIFeatureControl();
  const controller = new AdminController({ connectionManager: new ConnectionManager(), aiControl });
  return { controller, aiControl };
}

describe('<aidex-ai-control>', () => {
  it('shows the global enabled state and toggles it on click', () => {
    const { controller } = makeController();
    const element = new AidexAIControlElement();
    document.body.append(element);
    element.controller = controller;

    const button = element.shadowRoot?.querySelector('button[aria-label="Disable AI"]') as HTMLButtonElement;
    expect(button).toBeTruthy();
    button.click();

    expect(controller.getSnapshot().aiControl.enabled).toBe(false);
    expect(element.shadowRoot?.querySelector('button[aria-label="Enable AI"]')).toBeTruthy();

    element.remove();
  });

  it('lists per-feature overrides and toggles/clears them', () => {
    const { controller, aiControl } = makeController();
    aiControl.setFeatureEnabled('text-generation', false);
    const element = new AidexAIControlElement();
    document.body.append(element);
    element.controller = controller;

    const row = element.shadowRoot?.querySelector('[data-testid="aidex-ai-control-feature-text-generation"]');
    expect(row?.textContent).toContain('text-generation: disabled');

    const enableButton = row?.querySelector('button[aria-label="Enable feature text-generation"]') as HTMLButtonElement;
    enableButton.click();
    expect(controller.getSnapshot().aiControl.features['text-generation']).toBe(true);

    const clearButton = element.shadowRoot
      ?.querySelector('[data-testid="aidex-ai-control-feature-text-generation"]')
      ?.querySelector('button[aria-label="Clear override for feature text-generation"]') as HTMLButtonElement;
    clearButton.click();
    expect(controller.getSnapshot().aiControl.features).toEqual({});

    element.remove();
  });
});
