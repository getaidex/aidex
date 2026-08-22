import type { AdminController, AdminSnapshot } from '@aidex/admin';

/**
 * Base class every `aidex-*` custom element extends. Owns the one thing
 * every element needs — subscribing to an `AdminController` and
 * re-rendering on change — and nothing else; each concrete element's own
 * `render()` is its entire business.
 *
 * `controller` is a plain JS property, not an HTML attribute: an
 * `AdminController` is a live object (subscribe/getSnapshot), not a string,
 * so it can't round-trip through an attribute — same reason `<video>` uses
 * `.srcObject` rather than a `srcobject=""` attribute. Every framework
 * adapter (React ref callback, Angular `[controller]`, Vue `:controller`,
 * or plain `el.controller = x` in vanilla JS) sets this the same way.
 *
 * Rendering happens into a `shadowRoot` (open mode, so tests/tooling can
 * still reach in) — encapsulates each element's own markup/structure
 * without requiring any styling framework. `render()` implementations build
 * DOM with `createElement`/`textContent`, never `innerHTML` with
 * interpolated snapshot data (connection ids/metadata are
 * application-supplied strings, not Aidex-controlled) — the same
 * discipline as avoiding string-built SQL, applied to markup.
 *
 * Theming: every element's shadow stylesheet (see `dom.ts`'s `baseStyle`)
 * consumes @aidex/admin-theme's `--aidex-*` custom properties via `var()`.
 * Those properties inherit from the host document into any open shadow
 * root automatically — this package neither loads nor redefines them. The
 * host application is responsible for including
 * `@aidex/admin-theme/tokens.css` once, globally, and for setting
 * `data-theme="light"`/`"dark"` on a document ancestor (typically
 * `<html>`) to override the system-preference default; omitting both
 * still renders correctly, using each rule's own literal fallback value.
 */
export abstract class AidexElement extends HTMLElement {
  #controller?: AdminController;
  #unsubscribe?: () => void;
  protected readonly shadow: ShadowRoot;

  constructor() {
    super();
    this.shadow = this.attachShadow({ mode: 'open' });
  }

  get controller(): AdminController | undefined {
    return this.#controller;
  }

  set controller(value: AdminController | undefined) {
    this.#unsubscribe?.();
    this.#unsubscribe = undefined;
    this.#controller = value;

    if (!value) {
      this.shadow.replaceChildren();
      return;
    }
    if (this.isConnected) {
      this.#subscribe(value);
    }
  }

  connectedCallback(): void {
    if (this.#controller) {
      this.#subscribe(this.#controller);
    }
  }

  disconnectedCallback(): void {
    this.#unsubscribe?.();
    this.#unsubscribe = undefined;
  }

  #subscribe(controller: AdminController): void {
    this.#unsubscribe?.();
    this.render(controller.getSnapshot());
    this.#unsubscribe = controller.subscribe((snapshot) => this.render(snapshot));
  }

  /** Called with the current AdminSnapshot on connect, controller assignment, and every subsequent change. */
  protected abstract render(snapshot: AdminSnapshot): void;
}
