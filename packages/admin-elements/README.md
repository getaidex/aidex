# @aidex/admin-elements

## Installation

```sh
pnpm add @aidex/admin-elements
```

```sh
npm install @aidex/admin-elements
```

Universal, framework-independent Admin UI: seven native [Custom
Elements](https://developer.mozilla.org/en-US/docs/Web/API/Web_components)
rendering `@aidex/admin`'s `AdminController` — no React/Angular/Vue/Lit
dependency. Works from vanilla JS, or from any framework via its own thin
adapter (`@aidex/admin-react` and friends compose these, or wrap
`AdminController` directly — see each adapter's own README).

**Requires a DOM** (browser, or Node with a DOM shim like `jsdom`) —
importing this package registers Custom Elements via `customElements.define`
and extends `HTMLElement`, so it throws `ReferenceError: HTMLElement is not
defined` under plain Node.js with no DOM global. Expected for a Custom
Elements package; not an issue in a browser or an SSR framework's
client-side bundle.

## Usage

```ts
import '@aidex/admin-elements'; // registers all seven <aidex-*> elements
import { AdminController } from '@aidex/admin';

const controller = new AdminController({ connectionManager, aiControl, observability });

const dashboard = document.querySelector('aidex-admin');
dashboard.controller = controller; // a live object, not a string attribute
```

```html
<aidex-admin></aidex-admin>
```

Or use one element standalone:

```html
<aidex-connections></aidex-connections>
<script type="module">
  import '@aidex/admin-elements';
  document.querySelector('aidex-connections').controller = controller;
</script>
```

## Elements

| Element | Renders | Commands |
|---|---|---|
| `<aidex-admin>` | The full dashboard — composes every element below | — |
| `<aidex-ai-control>` | Global AI enabled/disabled + per-feature overrides | `setAIEnabled`, `setFeatureEnabled`, `clearFeatureOverride` |
| `<aidex-connections>` | Connections, identity/provider/enabled state | `enableConnection`, `disableConnection`, `removeConnection` |
| `<aidex-providers>` | Capability discovery per connection (`ProviderSummary`), including gateway-routing flags | — (read-only) |
| `<aidex-health>` | Derived health badge (`AdminSnapshot.health`) | — (read-only) |
| `<aidex-observability>` | Tokens, cost, error count, last activity — covers usage and cost, no separate elements for those | — (read-only) |
| `<aidex-executions>` | Recent executions: requested vs. actual model/provider/routing, duration, tokens, cost, success/error | — (read-only) |

## Design notes

- **`.controller` is a JS property, not an HTML attribute.** An
  `AdminController` is a live object (`subscribe()`/`getSnapshot()`), not a
  string — the same reason `<video>` uses `.srcObject` rather than an
  attribute. Every framework sets it the same way: a React ref callback, an
  Angular `[controller]` binding, a Vue `:controller`, or plain
  `el.controller = x` in vanilla JS.
- **Every element extends `AidexElement`** (also exported, for building
  your own), which owns subscribing/unsubscribing/re-rendering — each
  concrete element's `render(snapshot)` is its entire business.
- **Shadow DOM, `createElement`/`textContent` only — never `innerHTML` with
  interpolated snapshot data.** Connection ids/metadata are
  application-supplied strings, not Aidex-controlled; building markup by
  string interpolation would be an XSS vector the same way string-built SQL
  is an injection vector. Every element's test suite asserts secrets/error
  messages never reach the DOM.
- **`<aidex-admin>` builds its children once** (on first controller
  assignment) and reuses them across snapshot changes — each child already
  subscribes to the controller itself and re-renders independently; the
  dashboard only re-propagates `controller` when its reference changes.
- **No separate `<aidex-routing>`, `<aidex-usage>`, `<aidex-cost>`
  elements.** Routing capability (`model-routing`/`provider-routing`) is
  part of `<aidex-providers>`'s capability list; usage and cost are both
  already in `<aidex-observability>`'s summary — a second element for the
  same numbers would be a speculative abstraction, not a new capability.
- **No styling/theming system.** Each shadow root gets a minimal
  layout-only stylesheet (no colors/branding) — a host application owns
  theming via its own CSS, not implemented here in this first release.
