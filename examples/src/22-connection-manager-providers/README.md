# 22 — Connection Manager: Multi-Provider Wiring

**Bonus · Package Coverage · Intermediate · ~5 min**

## What problem does this solve?

You've built support for multiple LLM providers (OpenAI, Claude, OpenRouter, etc.) in your application — now you want to store and retrieve which providers are available, keep their credentials opaque, and switch between them without hardcoding provider logic into your main application layer.

## Why would I use this Aidex feature?

`ConnectionManager` from `@aidex/connections` lets you register LLM provider configurations at the application-composition layer without coupling your business logic to a particular provider. `registerProviderFactory()` turns any provider type into a factory function — the manager doesn't know or care what provider types exist; you register them, it stores the configs (keeping credentials private), and `resolve()` instantiates a live provider when you ask for one. This example shows that pattern applied to real providers: OpenAI, Claude, and OpenRouter all wired the same way, swappable without changing the core application.

## When should I use this in a real project?

Any multi-tenant or multi-model application that needs to:
- Let end users or admins pick which LLM provider to use
- Store provider configurations securely (credentials stay in `ConnectionManager`'s private store, never leak via `list()` or `get()`)
- Add new provider types without recompiling (factories are just functions; register a new one and it works)
- Build an admin interface that shows "which connections are available?" without exposing API keys

## Requirements

- Node ≥18, pnpm
- No API key — this example only registers and resolves connections; it doesn't call `generate()`, so missing `OPENAI_API_KEY` / `OPENROUTER_API_KEY` environment variables cause no failure.

## Install

`pnpm install` from repo root.

## Run

```bash
pnpm --filter @aidex/examples build
pnpm --filter @aidex/examples connection-manager-providers
```

## Expected output

```
Registered connections (config is never exposed here):
  primary-openai → providerType=openai, enabled=true
  primary-openrouter-auto → providerType=openrouter, enabled=true
Resolved provider name from connection: openrouter
```

The output demonstrates:
1. Two connections registered with `ConnectionManager`
2. `list()` returns metadata only — no credentials or config shown
3. `resolve()` instantiates a live provider by connection ID
4. The provider's name property is available and correct

## Concepts learned

- Separation of concerns: application layer (connection composition) vs. provider layer (implementation details stay hidden)
- Credentials stay opaque: `Connection` objects returned by `list()` and `get()` have no `config` field — a structural guarantee, not a redaction pass
- Provider factories as composition primitives: register one factory per provider type, and ConnectionManager handles the rest
- Why lazy initialization matters: providers are constructed without network calls, credentials optional until `generate()` is invoked

## Related packages

`@aidex/connections`, `@aidex/providers`, `@aidex/core`

## See also

[21 — Admin Panel](../21-admin-panel/README.md) — a full admin UI built on the same `ConnectionManager` instance, showing connection health and toggling AI on/off.
