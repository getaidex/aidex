# Using the AI Gateway

`@aidex/gateway`'s own README documents the full API in detail. This guide
is the practical companion: how the pieces actually fit together in a real
application, in the order you'd wire them up.

The real 1.1 flow, end to end:

```
ModelCatalog → routing policy → GatewayExecutor → provider resolution
  → retry/fallback → guardrails → observability
```

## What `@aidex/gateway` provides

Beyond a single `Provider`, `GatewayExecutor` adds:

- **Routing** — ranks candidate provider/model pairs from a `ModelCatalog`
  by declared capability.
- **Retry** — retries the *same* candidate on a retryable error.
- **Fallback** — advances to the *next* candidate once retry is exhausted
  or an error is fallback-ineligible for retry.
- **Input/output guardrails** — optional, composable validators run before
  dispatch and after a successful response.
- **Correlated observability** — routing decisions, individual attempts,
  and guardrail denials, all tied together by one `executionId`.

## Installation

A real integration imports directly from more than just `@aidex/gateway`
itself — `ModelCatalog`, `ObservabilityBus`, and any guardrail you use are
each imported from their own package, so each needs to be a direct
dependency, not just something `@aidex/gateway` happens to pull in
transitively:

```sh
pnpm add @aidex/gateway @aidex/catalog @aidex/guardrails @aidex/observability @aidex/providers
```

```sh
npm install @aidex/gateway @aidex/catalog @aidex/guardrails @aidex/observability @aidex/providers
```

## Minimal setup

```ts
import { ModelCatalog } from '@aidex/catalog';
import { DefaultRoutingPolicy, DefaultRetryPolicy, DefaultFallbackPolicy, GatewayExecutor } from '@aidex/gateway';
import { GeminiProvider, ClaudeProvider } from '@aidex/providers';

const catalog = new ModelCatalog();
catalog.register({
  providerType: 'gemini',
  modelId: 'gemini-2.5-flash',
  modalities: { text: { supported: true } },
  structuredOutput: true,
  toolCalling: false,
  streaming: false,
  contextWindowTokens: 1_000_000,
  lifecycle: { status: 'active' },
});
catalog.register({
  providerType: 'claude',
  modelId: 'claude-sonnet-4',
  modalities: { text: { supported: true } },
  structuredOutput: false,
  toolCalling: true,
  streaming: false,
  contextWindowTokens: 200_000,
  lifecycle: { status: 'active' },
});

const candidates = new DefaultRoutingPolicy().selectCandidates({}, catalog);

const executor = new GatewayExecutor({
  retryPolicy: new DefaultRetryPolicy(),
  fallbackPolicy: new DefaultFallbackPolicy(),
  resolveProvider: (candidate) =>
    candidate.providerType === 'gemini'
      ? new GeminiProvider({ apiKey: process.env.GEMINI_KEY })
      : new ClaudeProvider({ apiKey: process.env.CLAUDE_KEY }),
});

const response = await executor.execute({ candidates, prompt: { content: 'Hello' } });
```

## `ModelCatalog` and `ModelCatalogEntry`

`ModelCatalog` is a pure registry — no client, no connection, nothing that
could dispatch a request. An application (or a `Provider` package) calls
`catalog.register(entry)` for every model/provider pairing it wants
routing to consider. Every field on `ModelCatalogEntry` shown above is
required except `aliases`, `pricing`, `latencyHintMs`, `lastVerifiedAt`,
and `metadata` — `modalities`/`structuredOutput`/`toolCalling`/`streaming`
are what `DefaultRoutingPolicy` filters candidates by by declared
capability, and `lifecycle.status` gates which entries are eligible at all
(defaults to `'active'`/`'preview'` only).

## `DefaultRoutingPolicy`

`selectCandidates(request, catalog, options?)` ranks catalog entries by
declared capability match, an optional `allowedProviderTypes` list, an
optional explicit `priority` map (`"providerType::modelId"` → lower rank =
more preferred; unlisted entries rank after every listed one), then
declared cost, then declared latency hint. The output is purely an
ordered list of `RoutingCandidate` (`{ providerType, modelId }`) — catalog
identity only, never a connection, never a live `Provider`. No execution
happens at this stage.

## `GatewayExecutor`

`GatewayExecutor` ties routing, retry, fallback, and (optionally)
guardrails/observability together. `execute(params)` dispatches against
`params.candidates` in order; `executeWithGuardrails(params)` wraps that
with the configured guardrails — see "Guardrails" below.

## Provider resolution

`resolveProvider(candidate): Provider` is always caller-supplied.
`@aidex/gateway` deliberately never resolves a candidate to a connection
or live `Provider` itself — a `RoutingCandidate` carries only
`providerType`/`modelId` (catalog identity), never credentials. A real
application typically closes over its own `ConnectionManager`
(`@aidex/connections`) inside `resolveProvider`.

## Retry: `DefaultRetryPolicy`

`new DefaultRetryPolicy({ maxAttempts = 3, baseDelayMs = 200, maxDelayMs = 5_000 })`
retries the *same* candidate with exponential backoff and full jitter
(AWS's algorithm), gated entirely by `ProviderError.retryable` — never by
inspecting an error's subtype directly. `shouldRetry(error, attempt)`
returns `error.retryable && attempt < maxAttempts`.

## Fallback: `DefaultFallbackPolicy`

`new DefaultFallbackPolicy()` simply advances to the next candidate in
`RoutingPolicy`'s existing rank order once retry is exhausted or an error
is fallback-ineligible for retry — no re-ranking, no re-filtering.
`FallbackPolicy` is a plain interface, so error-aware fallback (e.g.
skipping a candidate on the same vendor that just failed) is an
application-level implementation, not something this package provides.

An auth failure or an invalid-request error is **never** retried or
fallen back on — an auth failure says nothing about another candidate's
credentials, and an invalid request will be invalid against every
candidate — both throw `GatewayExhaustedError` immediately instead.

## Guardrails

```ts
import { SizeLimitGuardrail } from '@aidex/guardrails';

const executor = new GatewayExecutor({
  retryPolicy: new DefaultRetryPolicy(),
  fallbackPolicy: new DefaultFallbackPolicy(),
  resolveProvider,
  inputGuardrails: [new SizeLimitGuardrail({ maxTotalBytes: 5_000_000 })],
});

const { response, warnings } = await executor.executeWithGuardrails({ candidates, prompt });
```

`inputGuardrails` run once, before routing/dispatch even starts;
`outputGuardrails` run once, after the provider has already succeeded —
never per retry/fallback attempt. A deny throws `GuardrailDeniedError`
(never a `ProviderError` — the retry/fallback loop never sees or acts on
a guardrail decision). `execute()` itself is completely unaffected by
guardrail configuration; only `executeWithGuardrails()` consults them. See
`@aidex/guardrails`' own README for every built-in guardrail.

## Observability

Pass a shared `ObservabilityBus` (`@aidex/observability`) and every
execution reports:

```ts
import { ObservabilityBus } from '@aidex/observability';

const observability = new ObservabilityBus();
const executor = new GatewayExecutor({ retryPolicy, fallbackPolicy, resolveProvider, observability });

await executor.execute({ candidates, prompt, options: { executionId: 'req-1' } });

for (const event of observability.getTimeline()) {
  console.log(event.event, event.metadata);
}
```

- **One routing-decision event** (`trackRoutingDecision` /
  `RoutingDecisionMetadata`) — the candidates considered and whichever was
  selected, once execution concludes.
- **One attempt event per actual provider dispatch**
  (`trackAttempt` / `AttemptMetadata`) — `outcome` discriminates
  `'success'`/`'retry'`/`'fallback'`/`'exhausted'`, so a full retry →
  fallback → success sequence is one typed event category, not three.
- **One guardrail event per deny** (`trackGuardrailDenial` /
  `GuardrailDenialMetadata`) — `{ executionId, stage, code? }` only.

`executionId` correlates every event for one call — supply it explicitly
via `options.executionId`, or let `GatewayExecutor` generate one.

**Guardrail observability never carries the raw denial reason.** The
`GuardrailDeniedError` thrown to your own code carries a full,
human-readable `reason` string — but the tracked
`GuardrailDenialMetadata` event carries only `code`, a short structural
classification token (e.g. `"content_too_large"`). An
application-supplied guardrail's `reason` is free-form and could contain
anything, so it's deliberately never put on an event another part of the
system (or a UI reading the shared bus) might display. See
`@aidex/observability`'s own README, "Routing and guardrail
observability," for the exact field-by-field shape of all three event
types.

## Retry → fallback → success, concretely

A candidate that fails with a retryable error is retried up to
`maxAttempts` times against the *same* candidate. Once retries are
exhausted (or the error was never retry-eligible to begin with),
`GatewayExecutor` consults `fallbackPolicy` for the next candidate and
tries again from attempt 1. This can repeat across every candidate in the
ranked list; if none succeed, `GatewayExecutor` throws
`GatewayExhaustedError` carrying every attempt's original error.

## The authoritative runnable example

[`examples/src/25-gateway-routing/`](../../examples/src/25-gateway-routing/README.md)
is the executable version of everything above — real routing between two
candidates, a real retry-then-fallback sequence, and a real guardrail
denial, all against `GatewayExecutor` with zero network calls
(`StubProvider` and a minimal scripted-failure `Provider`). Its test file
is the authoritative verification: it asserts on the actual
`RoutingDecisionMetadata`/`AttemptMetadata`/`GuardrailDenialMetadata`
objects read back from `ObservabilityBus.getTimeline()`, not on printed
output. Run it directly:

```bash
pnpm --filter @aidex/examples build
pnpm --filter @aidex/examples gateway-routing
```

## When to use the Gateway

Any application dispatching to more than one model/provider candidate, or
that wants transient failures (rate limits, temporary unavailability)
handled automatically instead of surfacing a raw error on the first
failure. A single-provider application with no retry/fallback/guardrail
need has no reason to add this layer — `Provider.generate()` directly, or
`@aidex/sdk`'s `AIBuilder`, is enough.

## What the Gateway does not do yet

- **AI Control / budget-policy integration is not consulted during
  routing.** Nothing in `DefaultRoutingPolicy` or `GatewayExecutor` reads
  `@aidex/ai-control`'s `AIFeatureControl` state — routing decisions are
  based purely on declared capability, priority, cost, and latency hints.
- **Health-aware routing is not implemented.** `HealthCheckableProvider`
  (`@aidex/providers`) exists as an optional interface, but
  `DefaultRoutingPolicy` does not consult live provider health when
  ranking candidates.
