# ADR-005: Browser-safe execution IDs

## Status

Accepted for 2.0.0.

## Context

`@aidex/core`, `@aidex/sdk` and `@aidex/gateway` imported `randomUUID` from `node:crypto`, so browser bundles that reached
them failed. Some browser contexts, such as pages served over plain HTTP, also lack `crypto.randomUUID` while still
providing `crypto.getRandomValues`.

## Decision

`@aidex/core` exports `createExecutionId()`, and the three packages use it.

1. Use `globalThis.crypto.randomUUID()` when it exists.
2. Otherwise build a version 4 UUID from 16 bytes of `crypto.getRandomValues`.
3. If neither exists, throw. There is no `Math.random` or time-based fallback. A caller can supply an `executionId`.

## Consequences

- IDs keep the UUID version 4 format, and supplied execution IDs behave as before.
- On Node, the global Web Crypto API replaces the `node:crypto` import. The supported Node versions provide it.
- A runtime without secure randomness now gets an explicit error when no ID is supplied.
- Execution IDs are for correlation. They are not authentication or authorization tokens.
- `@aidex/sdk` and `@aidex/gateway` depend on this export, so their version must match `@aidex/core`.
