# 25 — Gateway Routing

**Bonus · Package Coverage · Intermediate · ~10 min**

## What problem does this solve?
`@aidex/gateway`'s README shows the routing/retry/fallback/guardrails
pattern in code, but there's nowhere to actually run it and watch it
work. This example is that missing runnable proof — real routing, a real
retry-then-fallback sequence, and a real guardrail denial, all against a
real `GatewayExecutor`, with the resulting observability events printed
as they happen.

## Why would I use this Aidex feature?
Beyond a single `Provider`, `GatewayExecutor` selects among ranked
candidates (`@aidex/catalog`'s `ModelCatalog` + `DefaultRoutingPolicy`),
retries a candidate on a retryable error, falls back to the next
candidate once retries are exhausted, and — via
`executeWithGuardrails()` — enforces `@aidex/guardrails` validators
before/after dispatch. Every routing decision, attempt, and guardrail
denial is reported through the same `ObservabilityBus` your application
already uses, correlated by `executionId` — the same data
`@aidex/admin`'s Routing and Guardrails sections read (see example
[21](../21-admin-panel/README.md)).

## When should I use this in a real project?
Any application dispatching to more than one model/provider candidate,
or that wants transient failures (rate limits, temporary unavailability)
handled automatically instead of surfacing a raw error on the first
failure.

## The pattern to copy

```ts
import { ModelCatalog } from '@aidex/catalog';
import {
  DefaultFallbackPolicy,
  DefaultRetryPolicy,
  DefaultRoutingPolicy,
  GatewayExecutor,
} from '@aidex/gateway';
import { ObservabilityBus } from '@aidex/observability';

const catalog = new ModelCatalog();
catalog.register({ providerType: 'gemini', modelId: 'gemini-2.5-flash', /* ... */ });
catalog.register({ providerType: 'claude', modelId: 'claude-sonnet-4', /* ... */ });

const candidates = new DefaultRoutingPolicy().selectCandidates({}, catalog);
const observability = new ObservabilityBus();

const executor = new GatewayExecutor({
  retryPolicy: new DefaultRetryPolicy(),
  fallbackPolicy: new DefaultFallbackPolicy(),
  resolveProvider: (candidate) => /* your own connection → Provider mapping */,
  observability,
});

const response = await executor.execute({ candidates, prompt: { content: 'Hello' } });
```

`resolveProvider` is always caller-supplied — `@aidex/gateway` never
resolves a candidate to a live `Provider`/connection itself (see that
package's README, "Provider selection").

## What this example demonstrates
1. **Normal routing** — two catalog entries, both healthy; the
   higher-ranked candidate is selected and a single successful attempt is
   recorded.
2. **Retry then fallback** — the primary candidate always fails with a
   retryable `ProviderUnavailableError`; `GatewayExecutor` retries it
   once, then falls back to the secondary candidate, which succeeds.
3. **Guardrail denial** — an oversized prompt is denied by a real
   `SizeLimitGuardrail` before any provider is ever dispatched. The
   thrown `GuardrailDeniedError` carries the full denial reason back to
   the caller, but the `ObservabilityBus` event carries **only**
   `stage`/`code` — never the free-form `reason` — per
   `@aidex/observability`'s own `GuardrailDenialMetadata`.

## Requirements
- Node ≥20.19, pnpm
- No API key — every candidate resolves to `StubProvider` (or a
  minimal hand-written failing `Provider`, for the retry/fallback demo).
  No network, no HTTP, no real delay: every retry is forced to 0ms.

## Install
`pnpm install` from repo root.

## Run
```bash
pnpm --filter @aidex/examples build
pnpm --filter @aidex/examples gateway-routing
```

## Expected output
Four sections: the normal-routing result plus its `attempt`/`routing`
events, the retry-then-fallback result plus its three `attempt` events
(`retry` → `fallback` → `success`) and its `routing` event, the
guardrail denial's caught reason plus its single `guardrail` event, and
finally the full observability timeline across all three demos in
emission order.

## Test
`GatewayRouting.test.ts` is the authoritative verification — it asserts
directly on `GatewayExecutor`'s returned `ProviderResponse` and on the
exact `RoutingDecisionMetadata`/`AttemptMetadata`/`GuardrailDenialMetadata`
objects read back from `ObservabilityBus.getTimeline()`, not on console
output.

```bash
pnpm vitest run examples/src/25-gateway-routing
```

## Key files
- `setup.ts` — the `ModelCatalog`/`GatewayExecutor` composition for all
  three demos, each built fresh so one scenario's scripted failure can
  never leak into another's.
- `index.ts` — a runnable narration of all three scenarios.
- `GatewayRouting.test.ts` — asserts on the real Gateway result and the
  real observability metadata for each scenario.

## Related documentation
- [`packages/gateway`](../../../packages/gateway) — the full
  `GatewayExecutor`/routing/retry/fallback/guardrails API.
- [`packages/guardrails`](../../../packages/guardrails) — the built-in
  guardrails and `composeGuardrails()`.
- [`packages/observability`](../../../packages/observability) — the
  `ObservabilityBus` and every event shape it tracks.
- [`packages/catalog`](../../../packages/catalog) — `ModelCatalog`.
