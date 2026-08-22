// @vitest-environment jsdom
/**
 * Proves the Row 14J architectural decision: Vue consumes
 * `@aidex/admin-elements`' `<aidex-control-center>` directly rather than
 * receiving a duplicate, native Vue dashboard implementation. `useAdmin()`
 * is unchanged by this — these tests exist to prove the two integration
 * paths (`useAdmin()`'s ref, and the hosted Custom Element) genuinely
 * observe the *same* `AdminController`, with no second store and no
 * framework glue code required beyond a plain DOM property assignment
 * (`element.controller = controller`), exactly like the plain-DOM usage
 * already documented for `@aidex/admin-elements` itself.
 */
import { describe, expect, it } from 'vitest';
import { effectScope } from 'vue';
import { AdminController } from '@aidex/admin';
import { ConnectionManager } from '@aidex/connections';
import { InMemoryAIFeatureControl } from '@aidex/ai-control';
import { ObservabilityBus } from '@aidex/observability';
import '@aidex/admin-elements';
import type { AidexControlCenterElement } from '@aidex/admin-elements';
import { useAdmin } from './useAdmin.js';

function makeController(observability = new ObservabilityBus()) {
  const connectionManager = new ConnectionManager();
  const aiControl = new InMemoryAIFeatureControl();
  const controller = new AdminController({ connectionManager, aiControl, observability });
  return { controller, connectionManager, observability };
}

/** Runs `fn` inside a disposable Vue effect scope — the composable-testing equivalent of mounting/unmounting a component. */
function withScope<T>(fn: () => T): { result: T; dispose: () => void } {
  const scope = effectScope();
  const result = scope.run(fn) as T;
  return { result, dispose: () => scope.stop() };
}

function mountShell(controller: AdminController): AidexControlCenterElement {
  const shell = document.createElement('aidex-control-center') as AidexControlCenterElement;
  document.body.append(shell);
  shell.controller = controller;
  return shell;
}

describe('@aidex/admin-elements hosting — Vue integration', () => {
  it('registers <aidex-control-center> as a real custom element (side-effect import from @aidex/admin-elements)', () => {
    expect(customElements.get('aidex-control-center')).toBeDefined();
  });

  it('renders real Admin data when given the exact same AdminController useAdmin() wraps', () => {
    const { controller } = makeController();
    const { result: snapshot } = withScope(() => useAdmin(controller));
    const shell = mountShell(controller);

    const health = shell.shadowRoot
      ?.querySelector('aidex-overview')
      ?.shadowRoot?.querySelector('[data-testid="aidex-overview-health-value"]');
    expect(health?.textContent).toBe('Operational');
    expect(snapshot.value.health).toBe('ok');

    shell.remove();
  });

  it('a controller command updates useAdmin()\'s ref and the hosted Control Center together — no duplicate store', () => {
    const { controller } = makeController();
    const { result: snapshot } = withScope(() => useAdmin(controller));
    const shell = mountShell(controller);

    controller.setAIEnabled(false);

    expect(snapshot.value.aiControl.enabled).toBe(false);
    const health = shell.shadowRoot
      ?.querySelector('aidex-overview')
      ?.shadowRoot?.querySelector('[data-testid="aidex-overview-health-value"]');
    expect(health?.textContent).toBe('AI Disabled');

    shell.remove();
  });

  it('useAdmin() remains fully functional standalone, with no Control Center element present — preserved, not required', () => {
    const { controller } = makeController();
    const { result: snapshot } = withScope(() => useAdmin(controller));

    controller.setAIEnabled(false);

    expect(snapshot.value.aiControl.enabled).toBe(false);
  });

  it('navigating within the hosted Control Center reads the same controller — no second store', () => {
    const { controller } = makeController();
    withScope(() => useAdmin(controller));
    const shell = mountShell(controller);

    controller.registerConnection({ id: 'primary', providerType: 'gemini', config: {} });
    shell.activeSection = 'connections';

    const item = shell.shadowRoot
      ?.querySelector('aidex-connections-grid')
      ?.shadowRoot?.querySelector('[data-testid="aidex-connections-grid-item-primary"]');
    expect(item).not.toBeNull();

    shell.remove();
  });

  it('disposing the Vue effect scope does not affect the hosted Control Center — each owns its own subscription', () => {
    const { controller } = makeController();
    const { dispose } = withScope(() => useAdmin(controller));
    const shell = mountShell(controller);

    dispose();
    controller.setAIEnabled(false);

    const health = shell.shadowRoot
      ?.querySelector('aidex-overview')
      ?.shadowRoot?.querySelector('[data-testid="aidex-overview-health-value"]');
    expect(health?.textContent).toBe('AI Disabled');

    shell.remove();
  });
});
