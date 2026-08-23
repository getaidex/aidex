# @aidex/gateway

## Installation

```sh
pnpm add @aidex/gateway @aidex/catalog @aidex/providers @aidex/guardrails
```

```sh
npm install @aidex/gateway @aidex/catalog @aidex/providers @aidex/guardrails
```

Aidex Gateway 1.1's cross-provider selection/routing, retry/fallback
execution, and optional `@aidex/guardrails` wiring, per the approved
architecture:

```
Provider capabilities -> Model Catalog -> selection/routing -> Guardrails -> Gateway/execution
```

This package implements the routing/selection stage (given a request and
`@aidex/catalog`'s `ModelCatalog`, which candidates satisfy it, ranked),
the execution stage (dispatching a request against those candidates with
retry/fallback), and the guardrail-wiring stage (running
`@aidex/guardrails`' `composeGuardrails()` once before dispatch and once
after a successful response). Per Aidex's kernel philosophy
([ADR-001](../../docs/decisions/ADR-001-kernel-philosophy.md)), none of
this lives in `@aidex/core` — cross-provider routing/retry/fallback was
explicitly kept out of the frozen kernel.

## Usage

```ts
import { GatewayExecutor, DefaultRoutingPolicy, DefaultRetryPolicy, DefaultFallbackPolicy } from '@aidex/gateway';
import { ModelCatalog } from '@aidex/catalog';
import { GeminiProvider, ClaudeProvider } from '@aidex/providers';
import { SizeLimitGuardrail } from '@aidex/guardrails';

const catalog = new ModelCatalog();
catalog.register({ providerType: 'gemini', modelId: 'gemini-2.5-flash', modalities: { text: true, image: true } /* ... */ });
catalog.register({ providerType: 'claude', modelId: 'claude-sonnet-4', modalities: { text: true } /* ... */ });

const routing = new DefaultRoutingPolicy();
const candidates = routing.selectCandidates({ capabilities: { text: true } }, catalog);

const executor = new GatewayExecutor({
  retryPolicy: new DefaultRetryPolicy(),
  fallbackPolicy: new DefaultFallbackPolicy(),
  // Deliberately caller-supplied — see "Provider selection" below.
  resolveProvider: (candidate) =>
    candidate.providerType === 'gemini'
      ? new GeminiProvider({ apiKey: process.env.GEMINI_KEY })
      : new ClaudeProvider({ apiKey: process.env.CLAUDE_KEY }),
  inputGuardrails: [new SizeLimitGuardrail({ maxTotalBytes: 5_000_000 })],
});

const response = await executor.execute({ candidates, prompt: { content: 'Hello' } });
// or, with guardrails enforced:
const { response: guarded, warnings } = await executor.executeWithGuardrails({ candidates, prompt: { content: 'Hello' } });
```

## Routing

`DefaultRoutingPolicy.selectCandidates(request, catalog, options?)` ranks
`ModelCatalog` entries by declared capability match
(`RoutingCapabilityRequirements`, a type-level subset of
`ModelCatalogFilter`), optional `allowedProviderTypes`, an optional
explicit `priority` map (`"providerType::modelId"` → lower-is-preferred
rank; unlisted candidates rank after every listed one), and
`acceptableStatuses` (defaults to `['active', 'preview']`). Output is
purely an ordered list of `RoutingCandidate` (`{ providerType, modelId }`)
— catalog identity only, never a connection, never a live `Provider`,
never anything that could carry credentials. No execution, no retry, no
connection resolution happens in this stage.

## Retry / Fallback

Kept conceptually distinct even though `GatewayExecutor` runs them as one
loop:

- **Retry** — same candidate, same request. `DefaultRetryPolicy`
  (`{ maxAttempts = 3, baseDelayMs = 200, maxDelayMs = 5_000 }`) is
  exponential backoff with full jitter (AWS's algorithm — a uniform random
  delay between 0 and the capped exponential value), gated entirely by
  `ProviderError.retryable`, never by an error's subtype directly.
- **Fallback** — advances to the next ranked candidate, only after retry
  is exhausted or an error is fallback-eligible. `DefaultFallbackPolicy`
  simply takes the next candidate in `RoutingPolicy`'s existing rank order
  — no re-ranking, no re-filtering (implement `FallbackPolicy` yourself for
  error-aware fallback, e.g. skipping a candidate on the same vendor that
  just failed).
- **Never retried or fallen back on**: an auth failure (says nothing about
  another candidate's credentials) or an invalid-request error (will be
  invalid against every candidate) — both throw `GatewayExhaustedError`
  immediately. Cancellation (`AbortSignal`) stops the loop outright, no
  retry, no fallback.

## Guardrails

`GatewayExecutor.executeWithGuardrails()` wraps `execute()` with
`inputGuardrails`/`outputGuardrails` — input guardrails run once, before
routing/dispatch even starts; output guardrails run once, after the
provider has already succeeded; **never** per retry/fallback attempt.
`execute()` itself is completely unaffected by guardrail configuration —
a caller with no guardrails configured, or that calls `execute()`
directly, sees zero behavior change. A deny throws
`GuardrailDeniedError` (never a `ProviderError` — the retry/fallback loop
never sees or acts on a guardrail decision) and, when `observability` is
configured, emits a `'guardrail'` event first (`executionId`/`stage`/
`code` only — never a guardrail's own free-form `reason`). See
`@aidex/guardrails`' README for the built-in guardrails themselves; this
package only ever calls `composeGuardrails()`, never reimplements
guardrail logic.

## Provider selection

`GatewayExecutorConfig.resolveProvider(candidate): Provider` is always
caller-supplied. `@aidex/gateway` deliberately does not store or resolve
connections/credentials (that's `@aidex/connections`) or decide *how* a
`RoutingCandidate` becomes a live `Provider` — a `RoutingCandidate` carries
only `providerType`/`modelId` (catalog identity), since
`@aidex/connections`' `Connection` has no `modelId` to correlate against.
An application typically closes over its own `ConnectionManager` inside
`resolveProvider`.

## Observability correlation

When `observability` (an `@aidex/observability` `ObservabilityBus`) is
configured, every execution reports one routing-decision event (candidates
considered + whichever was selected, once execution concludes, via
`trackRoutingDecision`) and one attempt event per actual provider dispatch
(via `trackAttempt` — `outcome` discriminates `'success'`/`'retry'`/
`'fallback'`/`'exhausted'`, so a retry/fallback/attempt sequence is one
typed event category, not three, all correlated by `executionId`). A
guardrail deny separately emits a `'guardrail'` event (see "Guardrails"
above). Omitting `observability` behaves exactly as before these events
existed — no calls, no behavior change. `@aidex/admin` consumes these same
events to populate `ExecutionRecord.routing`/`.guardrailDenial` for the AI
Control Center — see that package's README, "Gateway routing/attempt
observability."

## Tool calling

`@aidex/gateway` does **not** resolve tool calls against a registry or
orchestrate a tool-calling round trip — that foundation
(`ToolCallingProvider`, `generateWithTools()`,
`toToolDeclarations()`/`resolveToolCalls()`) lives entirely in
`@aidex/providers`, independent of `GatewayExecutor`. See that package's
README, "Tool calling," for the full caller-driven round trip.

## SDK integration

`@aidex/sdk`'s `AIBuilder.gateway(config)` / `AI.gateway()` expose a
`GatewayExecutor` built the same way as above, unwrapped — no SDK-side
glue, since `GatewayExecutor` already takes everything it needs
(candidates, prompt, options) directly at call time. `AI.tools()` exposes
the SDK's `ToolRegistry` the same way; combining `ai.gateway()`'s
`executeWithGuardrails()`/`execute()` with `ai.tools()` and
`@aidex/providers`' tool-calling bridge is an application-level choice —
neither `@aidex/gateway` nor `@aidex/sdk` wires the two together
automatically.

```ts
import { AIBuilder } from '@aidex/sdk';

const ai = new AIBuilder()
  .provider(defaultProvider)
  .gateway({ retryPolicy, fallbackPolicy, resolveProvider, inputGuardrails })
  .build();

const response = await ai.gateway().execute({ candidates, prompt });
```

## Not in this package

- Health-aware routing — `HealthCheckableProvider`/`checkHealth()`
  (`@aidex/providers`) is not consulted by `DefaultRoutingPolicy`;
  `DefaultRoutingPolicy` is unmodified by that capability's existence.
- AI Control / budget-policy integration — no `@aidex/ai-control` wiring,
  no `BudgetPolicy` enforcement.
- Live provider health checks influencing candidate selection.
- Guardrail logic itself — every guardrail decision and its composition is
  `@aidex/guardrails`' own `composeGuardrails()`, only ever called.
