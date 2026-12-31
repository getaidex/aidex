# @aidex/admin

The framework-agnostic controller behind the AI Control Center.

[Documentation](https://getaidex.github.io/aidex/packages/admin) · [All packages](https://github.com/getaidex/aidex#package-ecosystem) · [Changelog](https://github.com/getaidex/aidex/blob/main/CHANGELOG.md) · [Issues](https://github.com/getaidex/aidex/issues)

This README documents version 2.0.0. `npm view @aidex/admin version` shows the version npm serves. `@aidex/admin/browser` and the Security Center types need 2.0.0 or later.

`AdminController` reads and commands the same `ConnectionManager`, `AIFeatureControl` and `ObservabilityBus` your application uses. It keeps no second copy of that state.

## When to use it

Use it to build an operations view, or as the model for one of the Control Center UI packages.

## Installation

```sh
npm install @aidex/admin @aidex/connections @aidex/ai-control @aidex/observability
```

## Quick start

```ts
import { AdminController } from '@aidex/admin/browser';
import { InMemoryAIFeatureControl } from '@aidex/ai-control';
import { ConnectionManager } from '@aidex/connections';
import { ObservabilityBus } from '@aidex/observability';

const admin = new AdminController({
  connectionManager: new ConnectionManager(),
  aiControl: new InMemoryAIFeatureControl(),
  observability: new ObservabilityBus(),
});

admin.setAIEnabled(false, 'operator-1');
console.log(admin.getSnapshot().aiControl.enabled); // false
```

## Capabilities

- Snapshot of connections, AI control, health, providers and executions
- Enable, disable and register connections
- Global and per-feature AI switches
- Routing attempts and guardrail denials per execution
- Optional snapshot persistence

## API overview

| Entry point | Exports |
| --- | --- |
| `@aidex/admin/browser` | `AdminController`, `MemoryAdminSnapshotStore`, `SECURITY_DOMAINS` |
| `@aidex/admin` | The same, plus `FileAdminSnapshotStore` (Node.js) |

## Configuration

`new AdminController({ connectionManager, aiControl, observability?, ... })`.

## API reference

| Type | Purpose |
| --- | --- |
| `AdminSnapshotStore` | Implement `save()` and `load()` to persist snapshots. `MemoryAdminSnapshotStore` and `FileAdminSnapshotStore` are included |
| `ExecutionRecord` | One entry of `snapshot.executions`: requested and actual model, tokens, cost, duration, outcome and routing |
| `RoutingCandidateInfo` | A `providerType` and `modelId` pair in routing records |
| `AttemptOutcome` | `success`, `retry`, `fallback` or `exhausted` |
| `AdminConfigurationError` | A command needs a dependency that the controller was not given |
| `SecurityCenterSource` and `Security…` types | Host-supplied security findings shown by the Security Center. `SECURITY_DOMAINS` lists the domains (2.0.0 or later) |

```ts
import type { AdminSnapshot, AdminSnapshotStore } from '@aidex/admin/browser';

let saved: AdminSnapshot | undefined;
export const store: AdminSnapshotStore = {
  save: (snapshot) => { saved = snapshot; },
  load: () => saved,
};
```

All other exports are described in the [`@aidex/admin` API reference](https://github.com/getaidex/aidex/blob/main/docs/api/admin.md).

## Compatibility

- **Runtime:** Use `@aidex/admin/browser` in browsers. The main entry needs Node.js.
- **Node.js:** >=20.19.0
- **Modules:** ESM and CommonJS, with TypeScript declarations

## Security

Anyone who can reach the UI can use its controls. Gate it behind your own authentication. Do not put provider API keys in browser code.

## Limitations

- The UI has no authentication or authorization. Protect the page and its data in your application.
- It shows and changes the objects in the same process. A browser app managing a server needs your own API between them.

## Related packages

- [`@aidex/admin-react`](https://github.com/getaidex/aidex/tree/main/packages/admin-react): React UI
- [`@aidex/admin-elements`](https://github.com/getaidex/aidex/tree/main/packages/admin-elements): Web Components UI
- [`@aidex/admin-angular`](https://github.com/getaidex/aidex/tree/main/packages/admin-angular): Angular service
- [`@aidex/admin-vue`](https://github.com/getaidex/aidex/tree/main/packages/admin-vue): Vue composable
- [`@aidex/admin-theme`](https://github.com/getaidex/aidex/tree/main/packages/admin-theme): design tokens

## License

MIT. See [LICENSE](https://github.com/getaidex/aidex/blob/main/LICENSE).
