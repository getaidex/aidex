# ADR-004: Routing lives in @aidex/providers; gateways are never vendor subclasses

- **Status:** Accepted
- **Date:** 2026-08-08

## Context

Adding `OpenRouterProvider` (0.3.0-alpha) required a way to express "which
model/upstream-provider should handle this request" that Gemini/OpenAI/Claude
never needed — those are single-vendor providers where the configured model
*is* the model that runs. OpenRouter is a gateway: the caller may configure
`openrouter/auto` and never learn which upstream model actually answered
until the response comes back. Two design questions had to be answered
before writing any OpenRouter code: where does a reusable routing concept
live, and is `OpenRouterProvider` a kind of `OpenAIProvider` (since it uses
the same `openai` SDK as its transport) or something else entirely.

## Decision

**Routing lives in `@aidex/providers/src/routing/`, not `@aidex/strategies`.**
`@aidex/strategies` already means "AI capability strategy" (`TextGenerationStrategy`,
`StubStrategy` — dispatched by the kernel's `Strategy` contract). A routing
concept selecting between models/providers is a different axis entirely;
reusing the word "strategy" for both would collide. `RoutingStrategy`
(`packages/providers/src/routing/RoutingStrategy.ts`) is a small
discriminated union (`specific | auto | free | fallback`) with one pure
resolver function, `resolveRouting()`, that is the single canonical source
of truth for routing precedence — `routing` config always wins over `model`
convenience strings, never two competing authorities.

**`OpenRouterProvider` is a standalone class implementing `Provider`
directly — never a subclass of `OpenAIProvider`.** It uses the `openai` SDK
internally with `baseURL` pointed at OpenRouter purely as a transport
detail (OpenRouter's request/response shape is OpenAI-compatible). But its
capability truths are different (`ModelRouting`/`ProviderRouting` = true,
where `OpenAIProvider` is false for both) and its config surface is
different (`routing`, `providerPreferences` don't exist on
`OpenAIProviderConfig`). This also follows this package's pre-existing
"no base Provider class, no inheritance" rule (`provider-development-guide.md`).

**`ProviderResponseMetadata` gained four optional fields — `requestedModel`,
`actualModel`, `actualProvider`, `routingMode` — rather than a parallel
metadata object.** `model`/`provider` keep their original, pre-0.3.0
meaning (actual model / gateway-or-vendor identity) unchanged, so nothing
existing breaks. `actualProvider` and `routingMode` are only ever populated
by `OpenRouterProvider`; direct-vendor providers leave them `undefined` —
there is no upstream-resolution concept for a single-vendor provider to
report. `actualProvider` is populated only from OpenRouter's authoritative
`openrouter_metadata.endpoints.available[].selected` response field
(`packages/providers/src/openrouter/API_CONTRACT.md`) — never parsed or
inferred from the model-name string.

## Consequences

**Positive**

- A fourth gateway (a future `BedrockProvider`, `VertexProvider`, or another
  router) reuses `RoutingStrategy`/`resolveRouting()` without touching
  `OpenAIProvider`/`ClaudeProvider`/`GeminiProvider` or any kernel code.
- `ProviderResponseMetadata`'s new fields are all optional — every existing
  consumer reading `.model`/`.provider`/`.usage` is unaffected.
- The gateway-vs-vendor distinction is structural (different classes,
  different capability flags), not just documentation — a caller can tell
  them apart via `getCapabilities()['model-routing']` without special-casing
  by provider name.

**Negative / accepted trade-offs**

- `OpenRouterProvider` duplicates some request-construction logic
  `OpenAIProvider` also has (building a `messages` array from a `Prompt`)
  rather than sharing it through inheritance — accepted, per this package's
  existing composition-over-inheritance rule; a future shared helper
  function (not a base class) could reduce this if a third OpenAI-compatible
  gateway appears.
- Two of `OpenRouterProvider`'s request/response mapping details (fallback
  `models`+`model` precedence; the exact cost-reporting opt-in mechanism)
  are flagged unconfirmed in `API_CONTRACT.md` rather than fully verified —
  accepted because they degrade safely (redundant-but-consistent fields;
  cost simply read defensively as absent) rather than producing wrong data.

## Alternatives Considered

1. **Put `RoutingStrategy` in `@aidex/strategies`.** Rejected — naming
   collision with the existing AI-capability-strategy concept; would force
   `@aidex/strategies` to depend on `@aidex/providers` for `ProviderCapability`-adjacent
   types it doesn't otherwise need.
2. **Make `OpenRouterProvider extends OpenAIProvider`.** Rejected — would
   force `OpenAIProvider` to either expose routing-specific internals it
   has no business having, or `OpenRouterProvider` to override most of its
   parent's behavior anyway; the gateway/vendor distinction this milestone
   exists to make explicit would become an inheritance implementation
   detail instead of a first-class type difference.
3. **A parallel `GatewayExecutionMetadata` type instead of extending
   `ProviderResponseMetadata`.** Rejected — spec principle "extend existing
   observability, don't duplicate it"; a second metadata shape would force
   every consumer to check which one they got.

## References

**Related ADR:** none prior (first ADR touching `@aidex/providers`' internal structure)

**Related files:** `packages/providers/src/routing/`, `packages/providers/src/openrouter/`, `packages/providers/src/shared/ProviderResponseMetadata.ts`, `docs/superpowers/specs/2026-08-08-provider-gateway-routing-0.3.0-design.md`
