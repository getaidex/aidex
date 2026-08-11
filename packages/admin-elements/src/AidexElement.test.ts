// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import type { AdminSnapshot } from '@aidex/admin';
import { AdminController } from '@aidex/admin';
import { ConnectionManager } from '@aidex/connections';
import { InMemoryAIFeatureControl } from '@aidex/ai-control';
import { AidexElement } from './AidexElement.js';

class TestElement extends AidexElement {
  renderCount = 0;
  lastSnapshot?: AdminSnapshot;

  protected render(snapshot: AdminSnapshot): void {
    this.renderCount += 1;
    this.lastSnapshot = snapshot;
    this.shadow.replaceChildren();
    const span = document.createElement('span');
    span.textContent = snapshot.health;
    this.shadow.append(span);
  }
}

if (!customElements.get('aidex-test-element')) {
  customElements.define('aidex-test-element', TestElement);
}

function makeController(): AdminController {
  const connectionManager = new ConnectionManager();
  return new AdminController({ connectionManager, aiControl: new InMemoryAIFeatureControl() });
}

describe('AidexElement', () => {
  it('renders nothing when no controller is assigned', () => {
    const element = new TestElement();
    document.body.append(element);

    expect(element.renderCount).toBe(0);
    expect(element.shadowRoot?.textContent).toBe('');

    element.remove();
  });

  it('renders once immediately when a controller is assigned while connected', () => {
    const element = new TestElement();
    document.body.append(element);

    element.controller = makeController();

    expect(element.renderCount).toBe(1);
    expect(element.shadowRoot?.textContent).toBe('ok');

    element.remove();
  });

  it('re-renders when the controller notifies a change', () => {
    const element = new TestElement();
    document.body.append(element);
    const controller = makeController();
    element.controller = controller;

    controller.setAIEnabled(false);

    expect(element.renderCount).toBe(2);
    expect(element.shadowRoot?.textContent).toBe('ai-disabled');

    element.remove();
  });

  it('stops re-rendering after disconnectedCallback (unsubscribes)', () => {
    const element = new TestElement();
    document.body.append(element);
    const controller = makeController();
    element.controller = controller;
    expect(element.renderCount).toBe(1);

    element.remove(); // triggers disconnectedCallback

    controller.setAIEnabled(false);
    expect(element.renderCount).toBe(1);
  });

  it('reassigning a different controller unsubscribes from the previous one', () => {
    const element = new TestElement();
    document.body.append(element);
    const first = makeController();
    const second = makeController();
    element.controller = first;
    expect(element.renderCount).toBe(1);

    element.controller = second;
    expect(element.renderCount).toBe(2);

    first.setAIEnabled(false);
    expect(element.renderCount).toBe(2); // no more reacting to `first`

    second.setAIEnabled(false);
    expect(element.renderCount).toBe(3);

    element.remove();
  });

  it('clearing the controller (undefined) clears the shadow root and unsubscribes', () => {
    const element = new TestElement();
    document.body.append(element);
    const controller = makeController();
    element.controller = controller;

    element.controller = undefined;
    expect(element.shadowRoot?.textContent).toBe('');

    controller.setAIEnabled(false);
    expect(element.renderCount).toBe(1); // unchanged — no longer subscribed

    element.remove();
  });

  it('assigning a controller before the element is connected defers subscribing until connectedCallback', () => {
    const element = new TestElement();
    const controller = makeController();
    element.controller = controller; // not yet in the document

    expect(element.renderCount).toBe(0);

    document.body.append(element);
    expect(element.renderCount).toBe(1);

    element.remove();
  });

  it('reacts correctly across multiple independent elements sharing one controller', () => {
    const controller = makeController();
    const first = new TestElement();
    const second = new TestElement();
    document.body.append(first, second);
    first.controller = controller;
    second.controller = controller;

    controller.setAIEnabled(false);

    expect(first.renderCount).toBe(2);
    expect(second.renderCount).toBe(2);

    first.remove();
    second.remove();
  });
});
