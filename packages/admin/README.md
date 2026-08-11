# @aidex/admin

## Installation

```sh
pnpm add @aidex/admin
```

```sh
npm install @aidex/admin
```

Framework-agnostic composition layer over `@aidex/connections`,
`@aidex/ai-control`, and `@aidex/observability`. `AdminController` owns no
state of its own — every read and command goes straight to the same
manager/control/bus instances your application already handed to `Aidex`.
This is the foundation for future `@aidex/admin-react`/`-angular`/`-vue`
adapters; no UI is implemented here. See [ADR-003](../../docs/decisions/ADR-003-admin-composition-layer.md).

## Usage

```ts
import { Aidex } from '@aidex/core';
import { ConnectionManager } from '@aidex/connections';
import { AIFeatureControlPlugin, InMemoryAIFeatureControl } from '@aidex/ai-control';
import { ObservabilityBus } from '@aidex/observability';
import { AdminController } from '@aidex/admin';

// 1. Application creates a ConnectionManager
const connectionManager = new ConnectionManager();
connectionManager.registerProviderFactory('gemini', (config) => new GeminiProvider(config));
connectionManager.register({ id: 'primary', providerType: 'gemini', config: { apiKey: process.env.GEMINI_KEY } });

// 2. Application creates an AIFeatureControl
const aiControl = new InMemoryAIFeatureControl();

// 3. Application creates Aidex, wiring the same aiControl into the plugin
const observability = new ObservabilityBus();
const provider = connectionManager.resolve('primary');
const aidex = new Aidex({ provider, plugins: [new AIFeatureControlPlugin(aiControl)] });

// 4. Application creates AdminController using the SAME instances —
//    Admin and Aidex share state; Admin never copies it into a parallel store.
const admin = new AdminController({ connectionManager, aiControl, observability });

// 5. Admin reads a snapshot — safe to serialize, log, or send to any UI
const snapshot = admin.getSnapshot();
// { connections, aiControl, observability, health, providers, executions }

// 6. Admin changes AI state — observed by aidex.execute() on the very next call
// The optional last argument (`actor`) is attached to the resulting audit
// event when observability is wired — Admin has no auth model of its own,
// this is just a label your application's own auth layer supplies.
admin.setAIEnabled(false, 'user-42');
admin.setFeatureEnabled('text-generation', true); // per-feature override

// 7. Admin manages connections — through the same ConnectionManager Aidex's provider came from
admin.disableConnection('primary');
admin.registerConnection({ id: 'fallback', providerType: 'gemini', config: { apiKey: '...' } });

// 8. Admin discovers provider capabilities and routing — resolved live from
// each connection via ConnectionManager, never a config/secret leak
snapshot.providers;
// [{ connectionId: 'primary', providerType: 'gemini', enabled: true,
//    capabilities: { 'text-generation': true, 'model-routing': false, ... } }]

// 9. Admin reads recent executions — requested-vs-actual model/provider/
// routing, tokens, cost, duration, success/error, grouped by executionId
// from ObservabilityBus's existing event stream
snapshot.executions;
// [{ executionId, provider: 'openrouter', requestedModel: 'openrouter/auto',
//    actualModel: 'anthropic/claude-3-haiku', actualProvider: 'anthropic',
//    routingMode: 'auto', durationMs, tokens, totalCostUsd, success, errorCode }]

// React to changes (fires after every command, and after every
// observability event when an ObservabilityBus was supplied)
const unsubscribe = admin.subscribe((next) => console.log(next.health));
```

## Persistence (optional)

`AdminController` still owns no state (see ADR-003) — but an application
that wants a persisted or last-known-good admin view can opt into
`AdminSnapshotStore`, a small storage-agnostic port `@aidex/admin` also
exports:

```ts
import { FileAdminSnapshotStore } from '@aidex/admin';

const store = new FileAdminSnapshotStore('./admin-snapshot.json');
admin.subscribe((snapshot) => void store.save(snapshot));
```

`MemoryAdminSnapshotStore` (in-process, no I/O) is also provided as a
default/test double. `AdminSnapshot` is already safe to serialize by
construction, so neither implementation needs its own redaction pass.
Applications targeting a non-Node runtime, or wanting a database instead,
implement `AdminSnapshotStore` themselves — nothing in `AdminController`
references it.

## Design notes

- **Composition, not ownership.** `AdminController` holds references to your
  existing `ConnectionManager`/`AIFeatureControl`/`ObservabilityBus` — it
  never copies their state into a second store. See ADR-003.
- **`AdminSnapshot` is always safe to serialize.** `connections` is exactly
  `ConnectionManager.list()`'s output (`Connection` has no `config` field —
  a structural guarantee, not a redaction pass); `aiControl` has no
  knowledge of providers at all; the observability summary is a pure
  numeric reduction that never echoes raw event payloads; `providers` reads
  only a resolved provider's public `getCapabilities()`; `executions` reads
  only `ObservabilityBus`'s own event metadata and never a raw error message
  (only `error.code`/`error.name`).
- **Provider capability discovery** resolves each connection's `Provider` via
  `ConnectionManager.resolve()` and reads `getCapabilities()` when it
  implements `CapableProvider` (`@aidex/providers`) — a connection that fails
  to resolve (disabled, unregistered `providerType`) gets `resolutionError`
  instead of throwing, so one bad connection never breaks the snapshot.
- **Executions** are derived, not stored — every `ObservabilityBus` event
  carrying a matching `metadata.executionId` (emitted by every
  `@aidex/providers` implementation) is folded into one `ExecutionRecord`.
  Bounded to the most recent 50 executions Admin has observed since
  construction (500 tracked internally) — the same accepted "can't see
  before construction" limitation as `ObservabilitySummary.lastEventAt`.
- **Every mutating command emits an audit-friendly `'admin'` observability
  event** (`{ action, actor, ...detail }`) when an `ObservabilityBus` is
  wired — one single-notify path (`commit()`), so subscribers still fire
  exactly once per command.
- **Correctness never depends on `subscribe()`.** Every command works
  identically with zero subscribers; `getSnapshot()` always reflects live
  state.
