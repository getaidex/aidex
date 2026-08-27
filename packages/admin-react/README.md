# @aidex/admin-react

## Installation

```sh
pnpm add @aidex/admin-react @aidex/admin @aidex/admin-theme @aidex/connections @aidex/ai-control @aidex/observability react
```

```sh
npm install @aidex/admin-react @aidex/admin @aidex/admin-theme @aidex/connections @aidex/ai-control @aidex/observability react
```

The React implementation of the Aidex AI Control Center — a full
`ControlCenter` shell plus every section it composes — built on
`useAdmin(controller)`, a single hook adapting `@aidex/admin`'s
`AdminController` to React (`useSyncExternalStore` under the hood). No
business logic lives here — every read and command still goes through the
same `AdminController` your application already constructed.

## Usage

The full AI Control Center shell:

```tsx
import { AdminController } from '@aidex/admin';
import { ControlCenter } from '@aidex/admin-react';
import '@aidex/admin-theme/tokens.css'; // once, globally

const admin = new AdminController({ connectionManager, aiControl, observability });

function App() {
  return <ControlCenter controller={admin} />;
}
```

Or use a single hook/component directly:

```tsx
import { AdminController } from '@aidex/admin';
import { useAdmin } from '@aidex/admin-react';

const admin = new AdminController({ connectionManager, aiControl, observability });

function AdminPanel() {
  const snapshot = useAdmin(admin);

  return (
    <div>
      <p>Health: {snapshot.health}</p>
      <p>AI enabled: {String(snapshot.aiControl.enabled)}</p>
      <p>Connections: {snapshot.connections.length}</p>

      {/* Continue using controller commands directly — no wrapped
             command API, no dispatch layer. */}
      <button onClick={() => admin.setAIEnabled(!snapshot.aiControl.enabled)}>
        Toggle AI
      </button>
    </div>
  );
}
```

## Components

### AI Control Center (`ControlCenter` and its composed components)

| Component | Renders |
|---|---|
| `ControlCenter` | The full application shell — sidebar navigation across 8 sections, mobile drawer, and the shared `ExecutionInspector` |
| `Overview` | Overview section: operational metric cards plus embedded `RecentExecutions` |
| `RecentExecutions` | Recent executions table with an `onInspectExecution` callback per row |
| `ExecutionInspector` | Detail panel for one inspected execution — overview, metadata, error, routing, and guardrail-denial sections, each rendered only when that execution actually has the data |
| `RoutingDetail` | One execution's Gateway routing decision: candidates considered, the ordered attempt sequence, and the selected candidate, with an `onInspectExecution` callback |
| `GuardrailActivity` | Every observed guardrail denial (stage + code only, never the guardrail's free-form reason), with an `onInspectExecution` callback per row |
| `ConnectionsGrid` | Card-based connection listing (identity/provider/enabled state) |
| `ProvidersGrid` | Card-based provider capability discovery, including Gateway routing flags |
| `AIControlPanel` | Read-only presentation of global AI enabled/disabled and per-feature overrides |
| `ObservabilityPanel` | Operational summary: tokens, cost, error count, execution count, last activity |

Each component's props type is exported alongside it (e.g. `ControlCenterProps`,
`RoutingDetailProps`) — import types the same way: `import type { ControlCenterProps } from '@aidex/admin-react'`.

### Standalone building blocks (independent of `ControlCenter`)

| Component | Renders |
|---|---|
| `AdminOverview` | A minimal, health-only summary — predates `Overview` and remains a deliberately separate, smaller surface some existing consumer may already depend on |
| `AIControl` | Global AI enabled/disabled + per-feature overrides, interactively (`setAIEnabled`/`setFeatureEnabled`/`clearFeatureOverride`) |
| `ConnectionList` | Connections, identity/provider/enabled state |
| `ObservabilitySummary` | Tokens, cost, error count, last activity — a compact summary line |

These four components predate the Control Center shell and remain fully
independent of it — `AdminOverview` is not `Overview` under a different
name; it's a deliberately separate, smaller surface, not composed by
`ControlCenter`.

## Design notes

- **No `AdminProvider`, no React Context.** `admin` is passed to `useAdmin`
  as a plain argument, the same way you'd pass any object to a hook — there
  is no ambient/global Admin state to provide. `AdminController` itself
  remains the single source of truth; this hook never caches or copies its
  state.
- **Pass the same `controller` reference across renders** (construct it once
  — module scope, a ref, or `useMemo`) so the subscription stays stable; a
  new `controller` identity on every render would resubscribe on every
  render, which is correct behavior for "the controller actually changed"
  but wasteful if unintended.
- **SSR-safe.** `AdminController.getSnapshot()` is a synchronous in-memory
  read with no `window`/`document` access, so the hook's server snapshot is
  identical to its client one — no hydration mismatch, no extra code.
- **New `AdminSnapshot` fields need no adapter change.** `useAdmin()` hands
  back the whole snapshot generically — `snapshot.providers` (capability
  discovery) and `snapshot.executions` (requested-vs-actual, tokens, cost,
  duration, success/error) are already available with zero changes to this
  package. See `@aidex/admin`'s own README for their shape.
- **Themed via `@aidex/admin-theme`.** `styles.css` consumes `--aidex-*`
  custom properties via `var(...)`; import `@aidex/admin-theme/tokens.css`
  once, globally, in the host application — see that package's README for
  the light/dark/system model. Omitting it still renders correctly for
  almost every rule, using each rule's own literal fallback value.
- **Three exceptions have no fallback value: icon sizing and the two
  control-height tokens** (`--aidex-icon-size`, `--aidex-control-height-md`,
  `--aidex-control-height-sm`). These don't degrade gracefully like every
  other token this package's components and `styles.css` reference —
  omitting the `tokens.css` import leaves every icon component (see
  `icons.tsx`) rendering an `<svg>` with no numeric `width`/`height`, so it
  renders at the browser's default replaced-element size (roughly
  150–300px) instead of its intended size, and the two `min-height` rules
  in `styles.css` simply collapse.
