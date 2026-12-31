# @aidex/admin-react

React components and a useAdmin hook for the AI Control Center.

[Documentation](https://getaidex.github.io/aidex/packages/admin-react) · [All packages](https://github.com/getaidex/aidex#package-ecosystem) · [Changelog](https://github.com/getaidex/aidex/blob/main/CHANGELOG.md) · [Issues](https://github.com/getaidex/aidex/issues)

This README documents version 2.0.0. `npm view @aidex/admin-react version` shows the version npm serves. The quick start imports `@aidex/admin/browser`, which needs 2.0.0 or later.

## When to use it

Use it in a React application.

## Installation

```sh
npm install @aidex/admin-react @aidex/admin-theme
```

Peer dependency: `react` 18 or 19.

## Quick start

```tsx
import { AdminController } from '@aidex/admin/browser';
import { InMemoryAIFeatureControl } from '@aidex/ai-control';
import { ConnectionManager } from '@aidex/connections';
import { ObservabilityBus } from '@aidex/observability';

const admin = new AdminController({
  connectionManager: new ConnectionManager(),
  aiControl: new InMemoryAIFeatureControl(),
  observability: new ObservabilityBus(),
});
import { ControlCenter } from '@aidex/admin-react';
import '@aidex/admin-theme/tokens.css';

export function App() {
  return <ControlCenter controller={admin} />;
}
```

## Capabilities

- `ControlCenter` shell and its sections as React components
- `useAdmin(controller)` for custom views

## API overview

`ControlCenter`, `Overview`, `RecentExecutions`, `ExecutionInspector`, `RoutingDetail`, `GuardrailActivity`, `ConnectionsGrid`, `ProvidersGrid`, `AIControlPanel`, `ObservabilityPanel`, the plain `AdminOverview`, `AIControl`, `ConnectionList`, `ObservabilitySummary`, and `useAdmin`.

## Configuration

Load `@aidex/admin-theme/tokens.css` once. `@aidex/admin-react/styles.css` is also exported.

## API reference

| Props type | Fields |
| --- | --- |
| `ControlCenterProps` | `controller`, and optional `className`, `activeSection`, `defaultActiveSection`, `onSectionChange` |
| `RoutingDetailProps` | `controller`, and optional `executionId`, `className`, `onInspectExecution`, `headingLevel` |

Each component has a matching `…Props` type that takes `controller`.

All other exports are described in the [`@aidex/admin-react` API reference](https://github.com/getaidex/aidex/blob/main/docs/api/admin-react.md).

## Compatibility

- **Runtime:** Browser, with React 18 or later.
- **Modules:** ESM and CommonJS, with TypeScript declarations

## Security

Anyone who can reach the UI can use its controls. Gate it behind your own authentication. Do not put provider API keys in browser code.

## Limitations

- The UI has no authentication or authorization. Protect the page and its data in your application.
- It shows and changes the objects in the same process. A browser app managing a server needs your own API between them.

## Related packages

- [`@aidex/admin`](https://github.com/getaidex/aidex/tree/main/packages/admin): the controller
- [`@aidex/admin-theme`](https://github.com/getaidex/aidex/tree/main/packages/admin-theme): tokens

## License

MIT. See [LICENSE](https://github.com/getaidex/aidex/blob/main/LICENSE).
