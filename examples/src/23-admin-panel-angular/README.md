# 23 — Admin Panel (Angular)

**Bonus · Package Coverage · Intermediate · ~10 min**

## What problem does this solve?
You've wired `@aidex/connections`, `@aidex/ai-control`, and
`@aidex/observability` into an Angular application — now you want to
confirm `@aidex/admin-angular`'s `AdminService` and the AI Control
Center's `<aidex-control-center>` shell actually read and control that
state, without building a second state store for it.

## Why would I use this Aidex feature?
`@aidex/admin`'s `AdminController` composes the same `ConnectionManager`/
`AIFeatureControl`/`ObservabilityBus` instances your application already
constructed — it owns none of that state itself. `@aidex/admin-angular`'s
`AdminService` wraps the same controller in an Angular `Signal`; the AI
Control Center dashboard itself is `@aidex/admin-elements`' Web Component,
hosted rather than reimplemented, exactly as `@aidex/admin-angular`'s own
README documents. This example is the full chain end to end: the same
instances feed both `Aidex` (execution) and `AdminController` (admin UI),
so disabling AI through `AdminService` immediately blocks the next
`aidex.execute()` call — the provider is never reached — and is
immediately visible in the hosted Control Center too.

## When should I use this in a real project?
Any Angular application that wants an internal Admin surface — connection
health, an AI kill switch, per-feature flags, basic usage numbers —
without hand-rolling a second copy of state that's already tracked
elsewhere.

## Requirements
- Node ≥20.19, pnpm
- No API key — uses `StubProvider`, deterministic and offline.

## Install
`pnpm install` from repo root.

## Run
```bash
pnpm --filter @aidex/examples build
pnpm --filter @aidex/examples admin-panel-angular
```

## Expected output
A narrated sequence: an initial snapshot, a successful run, AI disabled
via `AdminService` and the next execution rejected before
`StubProvider.generate()` is ever called, AI re-enabled and a successful
run again, then the same rejection shown at the per-feature level while
the global flag stays on — driven entirely through `AdminService`'s
command methods, the same way a real Angular component would call them.

## Test
`AdminPanelAngular.test.ts` proves the same architecture as it would
render in a browser: `AdminService` initializes over a real
`AdminController`, the hosted `<aidex-control-center>` element renders
real Admin data, a command issued through `AdminService` updates the
hosted shell immediately (no second store), AI-disabled correctly blocks
execution, a feature-level override stays independent of the global
flag, and `@aidex/admin-theme`'s stylesheet resolves and defines the
documented design tokens.

No real Angular application is bootstrapped (no `NgModule`, no
`bootstrapApplication`, no zone.js) — `AdminService` needs only a
`DestroyRef`, not a full DI container, matching the same convention
`packages/admin-angular`'s own test suite already establishes.

```bash
pnpm vitest run examples/src/23-admin-panel-angular
```

## Key files
- `setup.ts` — the composition every real application would write:
  `ConnectionManager` + `AIFeatureControl` + `ObservabilityBus` feeding
  both `Aidex` and `AdminController`, plus a minimal `DestroyRef`
  implementation and the theme-stylesheet resolution helper.
- `index.ts` — a runnable narration of the same architecture, driven
  through `AdminService`, without a browser.
- `AdminPanelAngular.test.ts` — renders the hosted `<aidex-control-center>`
  Web Component and proves it stays in sync with `AdminService`.
