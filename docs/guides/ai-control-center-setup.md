# Setting up the AI Control Center

Each `@aidex/admin-*` package's own README documents its individual API in
detail. This guide is the practical companion: the full chain from your
application's existing state to a rendered Control Center, in the order
you'd wire it up, for whichever framework you use.

The real current architecture, end to end:

```
Application
  → Aidex / providers
  → ConnectionManager
  → AIFeatureControl
  → ObservabilityBus
  → AdminController
  → framework adapter / Web Components
  → ControlCenter
```

## What the AI Control Center provides

A full admin UI over everything an Aidex application already tracks at
runtime — connections, provider capabilities, AI enablement, and recent
executions — composed over one framework-agnostic layer,
[`@aidex/admin`](../../packages/admin)'s `AdminController`. Nothing in the
Control Center keeps a second copy of your application's state: every
read and command goes straight through the same `ConnectionManager`/
`AIFeatureControl`/`ObservabilityBus` instances your application already
constructed.

The fastest way to add it to an existing project is
[`npx getaidex init`](../../packages/getaidex/README.md), which detects
your framework and installs the correct packages for you. This guide
covers the same integration manually, and in more depth.

## Installation

Every usage example below imports directly from `@aidex/admin-theme`,
`@aidex/connections`, `@aidex/ai-control`, and `@aidex/observability`, so
each needs to be a direct dependency of your project — not just something
your chosen adapter happens to pull in transitively.

**React:**
```sh
pnpm add @aidex/admin-react @aidex/admin @aidex/admin-theme @aidex/connections @aidex/ai-control @aidex/observability react
```

**Angular:**
```sh
pnpm add @aidex/admin-angular @aidex/admin @aidex/admin-theme @aidex/connections @aidex/ai-control @aidex/observability @angular/core
```

**Vue:**
```sh
pnpm add @aidex/admin-vue @aidex/admin @aidex/admin-theme @aidex/connections @aidex/ai-control @aidex/observability vue
```

**Web Components (framework-independent):**
```sh
pnpm add @aidex/admin-elements @aidex/admin @aidex/admin-theme @aidex/connections @aidex/ai-control @aidex/observability
```

(`npm install` works identically in place of `pnpm add` for all four.)

## Theme setup

```ts
import '@aidex/admin-theme/tokens.css'; // once, globally
```

Every `@aidex/admin-elements` Shadow DOM root and every
`@aidex/admin-react` component reads its styling entirely through
`@aidex/admin-theme`'s `--aidex-*` CSS custom properties. It's required
for the Control Center to look correct — omitting it still *renders*
(every consuming rule ships its own literal light-mode fallback value),
but you'll get unstyled/default-fallback appearance rather than the real
theme, including its light/dark/system support. See that package's own
README for the token list and the light/dark/system model.

## `AdminController` setup

`AdminController` composes three instances your application constructs
once and reuses — it never copies their state:

### `ConnectionManager`

```ts
import { ConnectionManager } from '@aidex/connections';
import { GeminiProvider } from '@aidex/providers';

const connectionManager = new ConnectionManager();
connectionManager.registerProviderFactory('gemini', (config) => new GeminiProvider(config));
connectionManager.register({ id: 'primary', providerType: 'gemini', config: { apiKey: process.env.GEMINI_KEY } });
```

### `InMemoryAIFeatureControl`

```ts
import { AIFeatureControlPlugin, InMemoryAIFeatureControl } from '@aidex/ai-control';

const aiControl = new InMemoryAIFeatureControl();
```

### `ObservabilityBus`

```ts
import { ObservabilityBus } from '@aidex/observability';

const observability = new ObservabilityBus();
```

### Wiring into `AdminController` (and into `Aidex` itself)

```ts
import { Aidex } from '@aidex/core';
import { AdminController } from '@aidex/admin';

const provider = connectionManager.resolve('primary');
const aidex = new Aidex({ provider, plugins: [new AIFeatureControlPlugin(aiControl)] });

const admin = new AdminController({ connectionManager, aiControl, observability });
```

Using the **same three instances** for both `aidex` and `admin` is what
makes the Control Center live: disabling AI through the UI immediately
blocks the next `aidex.execute()` call, because there's no second store to
go out of sync.

## React: `ControlCenter` / `useAdmin()`

```tsx
import { ControlCenter } from '@aidex/admin-react';
import '@aidex/admin-theme/tokens.css';

function App() {
  return <ControlCenter controller={admin} />;
}
```

`useAdmin(controller)` (a `useSyncExternalStore`-backed hook) is also
available for building your own surface directly from `AdminSnapshot`
instead of the full shell. See
[`examples/src/21-admin-panel/`](../../examples/src/21-admin-panel/README.md)
for a complete, runnable, tested React integration.

## Angular: `AdminService` hosting `<aidex-control-center>`

```ts
import { AdminService } from '@aidex/admin-angular';
import '@aidex/admin-elements'; // registers <aidex-control-center> and friends

const adminService = new AdminService(admin, destroyRef);
```

```html
<aidex-control-center #cc></aidex-control-center>
```

```ts
// after view init:
cc.nativeElement.controller = admin; // a plain DOM property — a live object, not a string
```

`AdminService` is state-only (an Angular `Signal` over `AdminController`);
the dashboard itself is `@aidex/admin-elements`' Web Component, hosted
rather than reimplemented natively. See
[`examples/src/23-admin-panel-angular/`](../../examples/src/23-admin-panel-angular/README.md)
for a complete, runnable, tested integration.

## Vue: `useAdmin()` hosting `<aidex-control-center>`

```ts
import { useAdmin } from '@aidex/admin-vue';
import '@aidex/admin-elements'; // registers <aidex-control-center> and friends

const snapshot = useAdmin(admin); // a Vue ref
```

```vue
<template>
  <aidex-control-center ref="cc" />
</template>
```

```ts
// onMounted:
cc.value.controller = admin; // a plain DOM property — a live object, not a string
```

Commands are called directly on `admin` — `useAdmin()` only exposes the
reactive snapshot, it never wraps commands. See
[`examples/src/24-admin-panel-vue/`](../../examples/src/24-admin-panel-vue/README.md)
for a complete, runnable, tested integration.

## Web Components: `@aidex/admin-elements` directly

```ts
import '@aidex/admin-elements'; // registers all <aidex-*> elements
import '@aidex/admin-theme/tokens.css';

const shell = document.querySelector('aidex-control-center');
shell.controller = admin; // a live object, not a string attribute
```

```html
<aidex-control-center></aidex-control-center>
```

Usable from any framework, or plain JS — this is exactly what the
Angular and Vue adapters above host rather than reimplement.
`@aidex/admin-elements` requires a DOM (a browser, or Node with a DOM
shim like `jsdom`).

## What's actually in the Control Center today

The shell's sidebar navigation covers these areas — every one below is
real, implemented, and backed by live data, not a placeholder:

- **Overview** — operational metric cards, including a derived health
  badge summarizing connection/provider state, plus recent executions.
- **Connections** — identity/provider/enabled state; enable, disable,
  register, inspect.
- **AI Control** — the global AI enabled/disabled switch, plus
  per-feature overrides, toggled live.
- **Providers** — each connection's discovered capabilities (modalities,
  tool-calling, structured output, Gateway routing support).
- **Executions** — recent requests: requested-vs-actual model/provider,
  tokens, cost, duration, success/error, with an Execution Inspector for
  any single execution's full detail.
- **Routing** — for executions that went through `@aidex/gateway`, the
  candidates considered, the retry/fallback attempt sequence, and which
  candidate was ultimately selected.
- **Guardrails** — every observed guardrail denial (stage and a
  structural code, never the guardrail's own free-form reason).
- **Observability** — an operational summary: tokens, cost, error count,
  execution count, last activity.
- **Usage/Cost** — folded into Observability and into each execution's
  own `tokens`/`totalCostUsd` fields, rather than a separate dedicated
  screen.

**Not currently surfaced as dedicated screens:** a browsable Model
Catalog view (`@aidex/catalog`'s `ModelCatalog` has no UI representation
today — "Providers" shows live per-connection capabilities, a related but
different concept) and an audit-trail viewer (`AdminController` emits a
structured `'admin'` observability event on every mutating command, but
nothing in the Control Center reads it back into a screen — an
application that wants one today has to subscribe to `ObservabilityBus`
itself).

## Live routing/guardrail observability

The Routing and Guardrails sections above are populated by wiring the
**same `ObservabilityBus` instance** into both `GatewayExecutor`
(`@aidex/gateway`) and `AdminController` — no separate wiring, no second
event bus. See [Using the AI Gateway](gateway-usage.md) for the Gateway
side of this, and `@aidex/admin`'s own README, "Gateway routing/attempt
observability," for exactly how `AdminController` correlates the events
it receives.

## Runnable examples

- [`examples/src/21-admin-panel/`](../../examples/src/21-admin-panel/README.md) — React.
- [`examples/src/23-admin-panel-angular/`](../../examples/src/23-admin-panel-angular/README.md) — Angular.
- [`examples/src/24-admin-panel-vue/`](../../examples/src/24-admin-panel-vue/README.md) — Vue.

Each one's test file is the authoritative verification for that
framework's integration — asserting on rendered Control Center state and
controller data, not on printed output.

## Troubleshooting

- **Control Center renders unstyled or with default/fallback colors** —
  you likely haven't imported `@aidex/admin-theme/tokens.css` anywhere
  globally. It's required for the real theme; every rule falls back to
  its literal light-mode default without it (see "Theme setup" above).
- **A direct import fails, or `pnpm` warns about an undeclared
  dependency** — you're importing a package (`@aidex/admin-theme`,
  `@aidex/connections`, `@aidex/ai-control`, `@aidex/observability`) that
  isn't listed directly in your own `package.json`, only pulled in
  transitively through an adapter. Add it directly — see "Installation"
  above.
- **The Control Center renders but shows no data / doesn't update** —
  confirm `.controller` was actually assigned as a DOM/JS property (`el.controller = admin`,
  or React's `controller={admin}` prop, or the framework binding your
  adapter documents) — it's a live object assignment, never a string
  attribute, and every adapter's README calls this out explicitly for
  exactly this reason.
- **Angular/Vue: `<aidex-control-center>` isn't recognized / template
  compiler errors** — Angular needs `CUSTOM_ELEMENTS_SCHEMA` on the
  hosting component; Vue needs `app.config.compilerOptions.isCustomElement = (tag) => tag.startsWith('aidex-')`
  (or the equivalent Vite `vue()` plugin option). Both are documented in
  `@aidex/admin-angular`'s and `@aidex/admin-vue`'s own READMEs,
  "Rendering the AI Control Center."
- **Angular/Vue peer dependency warnings** — `@angular/core`/`vue` are
  real peer dependencies of `@aidex/admin-angular`/`@aidex/admin-vue`
  respectively; install the matching version directly (see
  "Installation" above) rather than relying on it being present
  transitively.
