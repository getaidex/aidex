# OpenRouter API contract — verified 2026-08-08

Source of truth for `OpenRouterProvider`'s request/response mapping. Every
field below was confirmed against `openrouter.ai/docs` before being used in
code — none is guessed. Re-verify this file against the live docs if
OpenRouter's API changes.

## Endpoint & auth (confirmed)

- `POST https://openrouter.ai/api/v1/chat/completions`
- `Authorization: Bearer <OPENROUTER_API_KEY>`
- OpenAI-compatible request/response shape at the top level (`messages`,
  `choices[].message`, etc) — this is why `OpenRouterProvider` uses the
  `openai` SDK internally with `baseURL` overridden, rather than a
  hand-rolled HTTP client.

## Request fields used by this provider (confirmed)

- `model: string` — a specific model slug (e.g. `"anthropic/claude-3.5-sonnet"`),
  or the literal `"openrouter/auto"` to let OpenRouter's router pick.
- `models?: string[]` — an ordered fallback list. **Unconfirmed:** the docs
  describe this field as a companion to `model` for the "Model Routing"
  feature but do not spell out precedence when both are set simultaneously.
  This implementation's choice (Task 11): send the full ordered list as
  `models`, and set `model` to `models[0]` — redundant but never
  contradictory, since the two remain in agreement. Re-verify this specific
  precedence against live docs before changing it.
- `provider?: { order?: string[]; allow_fallbacks?: boolean; only?: string[]; ignore?: string[]; require_parameters?: boolean; ... }`
  — provider preferences/failover for a given model. This implementation
  only sets `order`/`allow_fallbacks` (Task 11's `OpenRouterProviderPreferences`);
  the other confirmed-but-unused fields (`only`, `ignore`, `require_parameters`,
  `data_collection`, `zdr`, `quantizations`, `sort`, `preferred_min_throughput`,
  `preferred_max_latency`, `max_price`) are not exposed — only what's
  genuinely wired up is claimed, per this project's capability-truthfulness rule.
- Free-tier routing convention: a model slug ending in `:free` (e.g.
  `"meta-llama/llama-3.1-8b-instruct:free"`) — not a separate request field.
- `X-OpenRouter-Metadata: enabled` request header — opts into the
  `openrouter_metadata` response field (see below). Sent on every request;
  no downside when the gateway doesn't recognize it.
- **Unconfirmed and NOT implemented:** a request-time opt-in for cost
  reporting (recalled from general knowledge as `usage: { include: true }`,
  but not independently confirmed against the fetched pages for this plan).
  Task 12 reads `response.usage.cost` defensively (present or absent) without
  sending a speculative opt-in field. If a future re-verification confirms
  the opt-in field, add it then — do not guess it into the request today.

## Response fields used by this provider (confirmed, literal example from docs)

```json
{
  "id": "gen-...",
  "model": "openai/gpt-4o-mini",
  "choices": [{ "message": { "content": "..." }, "finish_reason": "stop" }],
  "usage": {
    "prompt_tokens": 15,
    "completion_tokens": 150,
    "total_tokens": 165,
    "cost": 0.0012,
    "cost_details": { "...": "upstream cost breakdown, not consumed by this provider" }
  },
  "openrouter_metadata": {
    "requested": "openai/gpt-4o-mini",
    "strategy": "direct",
    "region": "iad",
    "summary": "available=1, selected=OpenAI",
    "attempt": 1,
    "is_byok": false,
    "endpoints": {
      "total": 1,
      "available": [
        { "provider": "OpenAI", "model": "openai/gpt-4o-mini", "selected": true }
      ]
    },
    "attempts": [{ "provider": "OpenAI", "model": "openai/gpt-4o-mini", "status": 200 }]
  }
}
```

- `model` — the ACTUAL model that executed. Always present on success. Maps to `actualModel`.
- `usage.prompt_tokens` / `usage.completion_tokens` / `usage.total_tokens` — maps to `usage.inputTokens`/`outputTokens`/`totalTokens`.
- `usage.cost` — **optional**, gateway-reported cost in USD when present. Authoritative — preferred over any locally-computed `CostEstimator` value per this project's cost rules. Read defensively (`?.cost`); never assumed present.
- `openrouter_metadata` — only present when the `X-OpenRouter-Metadata: enabled` request header was sent. `openrouter_metadata.endpoints.available[]` entries have `provider` (string, e.g. `"OpenAI"`), `model`, and `selected` (boolean). The entry with `selected: true` is the one that actually served the request — its `.provider` is the authoritative `actualProvider` value. If `openrouter_metadata` or a `selected: true` entry is absent from a given response, `actualProvider` stays `undefined` — never inferred from `model`'s vendor-prefix substring (e.g. never parse `"anthropic/..."` to guess `"Anthropic"`).

## Sources

- https://openrouter.ai/docs/api-reference/overview
- https://openrouter.ai/docs/features/provider-routing
- https://openrouter.ai/docs/guides/features/router-metadata
