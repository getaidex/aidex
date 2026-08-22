// @vitest-environment jsdom
/**
 * Proves the Row 14J architectural decision: Angular consumes
 * `@aidex/admin-elements`' `<aidex-control-center>` directly rather than
 * receiving a duplicate, native Angular dashboard implementation.
 * `AdminService` is unchanged by this — these tests exist to prove the
 * two integration paths (AdminService's Signal, and the hosted Custom
 * Element) genuinely observe the *same* `AdminController`, with no second
 * store and no framework glue code required beyond a plain DOM property
 * assignment (`element.controller = controller`), exactly like
 * `@aidex/admin-react`'s `useAdmin(controller)` and `@aidex/admin-vue`'s
 * `useAdmin(controller)` already do.
 */
import { describe, expect, it } from 'vitest';
import type { DestroyRef } from '@angular/core';
import { AdminController } from '@aidex/admin';
import { ConnectionManager } from '@aidex/connections';
import { InMemoryAIFeatureControl } from '@aidex/ai-control';
import { ObservabilityBus } from '@aidex/observability';
import '@aidex/admin-elements';
import type { AidexControlCenterElement } from '@aidex/admin-elements';
import { AdminService } from './AdminService.js';

class FakeDestroyRef implements DestroyRef {
  private callbacks: Array<() => void> = [];

  onDestroy(callback: () => void): () => void {
    this.callbacks.push(callback);
    return () => {
      this.callbacks = this.callbacks.filter((registered) => registered !== callback);
    };
  }

  destroy(): void {
    for (const callback of this.callbacks) {
      callback();
    }
  }
}

function makeController(observability = new ObservabilityBus()) {
  const connectionManager = new ConnectionManager();
  const aiControl = new InMemoryAIFeatureControl();
  const controller = new AdminController({ connectionManager, aiControl, observability });
  return { controller, connectionManager, observability };
}

function mountShell(controller: AdminController): AidexControlCenterElement {
  const shell = document.createElement('aidex-control-center') as AidexControlCenterElement;
  document.body.append(shell);
  shell.controller = controller;
  return shell;
}

describe('@aidex/admin-elements hosting — Angular integration', () => {
  it('registers <aidex-control-center> as a real custom element (side-effect import from @aidex/admin-elements)', () => {
    expect(customElements.get('aidex-control-center')).toBeDefined();
  });

  it('renders real Admin data when given the exact same AdminController AdminService wraps', () => {
    const { controller } = makeController();
    const service = new AdminService(controller, new FakeDestroyRef());
    const shell = mountShell(controller);

    const health = shell.shadowRoot
      ?.querySelector('aidex-overview')
      ?.shadowRoot?.querySelector('[data-testid="aidex-overview-health-value"]');
    expect(health?.textContent).toBe('Operational');
    expect(service.snapshot().health).toBe('ok');

    shell.remove();
  });

  it('a controller command updates AdminService.snapshot() and the hosted Control Center together — no duplicate store', () => {
    const { controller } = makeController();
    const service = new AdminService(controller, new FakeDestroyRef());
    const shell = mountShell(controller);

    controller.setAIEnabled(false);

    expect(service.snapshot().aiControl.enabled).toBe(false);
    const health = shell.shadowRoot
      ?.querySelector('aidex-overview')
      ?.shadowRoot?.querySelector('[data-testid="aidex-overview-health-value"]');
    expect(health?.textContent).toBe('AI Disabled');

    shell.remove();
  });

  it('a command issued through AdminService is immediately visible in the hosted Control Center', () => {
    const { controller } = makeController();
    const service = new AdminService(controller, new FakeDestroyRef());
    const shell = mountShell(controller);

    service.setAIEnabled(false);

    const health = shell.shadowRoot
      ?.querySelector('aidex-overview')
      ?.shadowRoot?.querySelector('[data-testid="aidex-overview-health-value"]');
    expect(health?.textContent).toBe('AI Disabled');

    shell.remove();
  });

  it('AdminService remains fully functional standalone, with no Control Center element present — preserved, not required', () => {
    const { controller } = makeController();
    const service = new AdminService(controller, new FakeDestroyRef());

    service.setAIEnabled(false);

    expect(service.snapshot().aiControl.enabled).toBe(false);
  });

  it('navigating within the hosted Control Center reads the same controller — no second store', () => {
    const { controller } = makeController();
    new AdminService(controller, new FakeDestroyRef());
    const shell = mountShell(controller);

    controller.registerConnection({ id: 'primary', providerType: 'gemini', config: {} });
    shell.activeSection = 'connections';

    const item = shell.shadowRoot
      ?.querySelector('aidex-connections-grid')
      ?.shadowRoot?.querySelector('[data-testid="aidex-connections-grid-item-primary"]');
    expect(item).not.toBeNull();

    shell.remove();
  });

  it('destroying the Angular consumer (DestroyRef) does not affect the hosted Control Center — each owns its own subscription', () => {
    const { controller } = makeController();
    const destroyRef = new FakeDestroyRef();
    new AdminService(controller, destroyRef);
    const shell = mountShell(controller);

    destroyRef.destroy();
    controller.setAIEnabled(false);

    const health = shell.shadowRoot
      ?.querySelector('aidex-overview')
      ?.shadowRoot?.querySelector('[data-testid="aidex-overview-health-value"]');
    expect(health?.textContent).toBe('AI Disabled');

    shell.remove();
  });
});
