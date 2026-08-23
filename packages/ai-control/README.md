# @aidex/ai-control

## Installation

```sh
pnpm add @aidex/ai-control @aidex/core
```

```sh
npm install @aidex/ai-control @aidex/core
```

Framework-agnostic global and per-feature AI enable/disable, enforced before
any `Provider` is called. This is the foundation a future `@aidex/admin`
adapter (React/Angular/Vue/etc.) will read from and write to — this package
itself has no UI, no admin dashboard, and no knowledge of any specific
application's feature names.

## Usage

```ts
import { Aidex } from '@aidex/core';
import { AIFeatureControlPlugin, InMemoryAIFeatureControl } from '@aidex/ai-control';

const control = new InMemoryAIFeatureControl(); // enabled: true by default

const aidex = new Aidex({
  provider: myProvider,
  plugins: [new AIFeatureControlPlugin(control)],
});

// ...later, e.g. from an admin adapter:
control.setEnabled(false); // every subsequent aidex.execute() rejects with AIDisabledError
control.setFeatureEnabled('text-generation', false); // disable just one strategy/feature
control.getState(); // { enabled: false, features: { 'text-generation': false } } — safe to log/serialize
```

`AIFeatureControlPlugin` hooks into the existing `Plugin.beforeExecute` /
`Lifecycle` extension point in `@aidex/core` — no kernel changes were
required. When AI is disabled, `Aidex.execute()` throws `AIDisabledError`
(carrying `executionId`) before it looks up or runs any `Strategy`, so no
`Provider` is ever called and non-AI application code is entirely
unaffected.

The feature id defaults to the invoked `Strategy`'s `name` (e.g.
`'text-generation'`, `'structured-output'`) — no separate feature-naming
system to keep in sync.

## Persistence (optional)

`InMemoryAIFeatureControl` is still fully synchronous and in-memory-only
by default — persistence is opt-in, and every existing method behaves
identically whether or not it's configured:

```ts
import { InMemoryAIFeatureControl, InMemoryFeatureControlStore } from '@aidex/ai-control';

const store = new InMemoryFeatureControlStore();
const control = new InMemoryAIFeatureControl({ store });

control.setFeatureEnabled('text-generation', false);
await control.persist(); // writes the current { enabled, features } state to the store

// Elsewhere — a fresh instance sharing the same store:
const control2 = new InMemoryAIFeatureControl({ store });
await control2.load(); // hydrates in-memory state FROM the store
control2.isEnabled('text-generation'); // false
```

- **`load()`** hydrates state from the store, overwriting current
  in-memory state entirely — including clearing any local feature
  override the loaded state doesn't have. A no-op when no store is
  configured.
- **`persist()`** writes the current `getState()` snapshot to the store.
  A no-op when no store is configured.
- **Nothing is automatic.** `setEnabled()`/`setFeatureEnabled()`/
  `clearFeatureOverride()` never touch the store themselves — an
  application decides when to call `persist()`, and whether to call
  `load()` at startup.
- **`InMemoryFeatureControlStore` is process-local — it does not survive
  a restart.** It defaults to the same `{ enabled: true, features: {} }`
  state `InMemoryAIFeatureControl` itself defaults to, before anything is
  saved. A concrete persistent implementation (Firestore, Redis, Postgres,
  ...) is application code; this package does not ship one.

## Design notes

- **Global always wins.** A feature can be turned off while AI is globally
  on; no feature-level override can turn AI back on while globally disabled.
  One authoritative flag, not two.
- **No secrets, ever.** This package never sees `Provider` or Connection
  config — `getState()` is always safe to log or hand to an admin UI.
- **Not a kill switch for the host application.** Only Aidex AI execution is
  gated; everything else in the application keeps working normally.
