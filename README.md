# <img src="brand/logo-128x128.png" alt="Aidex Logo" width="36" height="36" valign="middle" /> Aidex

[![CI Status](https://github.com/getaidex/aidex/actions/workflows/ci.yml/badge.svg)](https://github.com/getaidex/aidex/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

***

**Aidex is a modular, provider-agnostic AI application platform.** A frozen,
minimal kernel at its center, and a set of independent packages around it —
providers, strategies, plugins, engines, prompts, tools, workflow, memory,
and observability — so applications can build AI features once and swap
providers, add capabilities, or reuse pieces across projects without
rewriting the AI stack each time.

## Status

`1.1.0`, published to npm under the `@aidex` scope. The
kernel (`@aidex/core`) is frozen and stable: public API, lifecycle, and type
contracts are implemented and tested. Every other package listed below is
real, tested, working code — not a roadmap item — and the platform as a
whole is now stable, with semantic versioning governing all future changes.
See [`docs/roadmap/roadmap.md`](docs/roadmap/roadmap.md) for what's next and
[`CHANGELOG.md`](CHANGELOG.md) for what shipped in `1.1.0`.

## Installation

Install only the packages you need — most applications start with
`@aidex/sdk` plus a provider:

```sh
pnpm add @aidex/sdk @aidex/providers
```

```sh
npm install @aidex/sdk @aidex/providers
```

```sh
yarn add @aidex/sdk @aidex/providers
```

```sh
bun add @aidex/sdk @aidex/providers
```

Every `@aidex/*` package ships ESM and CommonJS builds with matching
TypeScript declarations for both (`moduleResolution: node16`/`nodenext`
included) — see each package's own README for its individual install line
and public API.

Working on Aidex itself, not just consuming it? See
[CONTRIBUTING.md](CONTRIBUTING.md) for cloning the repo and the pnpm-based
dev workflow.

## Quick Start

```ts
import { AIBuilder } from '@aidex/sdk';
import { GeminiProvider } from '@aidex/providers';

const ai = new AIBuilder()
  .provider(new GeminiProvider({ apiKey: process.env.GEMINI_API_KEY }))
  .build();

const result = await ai.text('Say hello to Aidex in one short sentence.');
console.log(result);
```

Every `@aidex/*` package ships a CommonJS build too — the same example with `require`:

```js
const { AIBuilder } = require('@aidex/sdk');
const { GeminiProvider } = require('@aidex/providers');

const ai = new AIBuilder()
  .provider(new GeminiProvider({ apiKey: process.env.GEMINI_API_KEY }))
  .build();

ai.text('Say hello to Aidex in one short sentence.').then(console.log);
```

That's the entire public surface most applications ever touch:
`new AIBuilder().provider(p).build()`, then `ai.text()` or `ai.execute()`.
The SDK hides kernel construction, strategy registration, and lifecycle
wiring — see [`packages/sdk`](packages/sdk) for what it does underneath, and
[`packages/core`](packages/core) for the frozen kernel itself if you need to
go lower-level.

## AI Gateway

Beyond a single `Provider`, `AI.gateway()`/`AIBuilder.gateway()` expose
cross-provider selection, retry, and safety on top of the same kernel:

- **Multimodal content** — a provider-agnostic `ContentPart` model
  (`normalizeContent()`) and real image/PDF mapping for Gemini, OpenAI, and
  Claude.
- **Model Catalog** — a queryable registry of available models and their
  declared capabilities (modalities, tool-calling, structured output),
  independent of any one provider.
- **Routing, retry, and fallback** ([`@aidex/gateway`](packages/gateway)) —
  select a candidate from the catalog by declared capability, retry
  transient failures, and fall back across candidates on exhaustion.
- **Guardrails** ([`@aidex/guardrails`](packages/guardrails)) — composable
  input/output validators (size limits, MIME allow-lists, JSON Schema
  validation) that a Gateway execution can enforce before/after a provider
  call.
- **Tool-calling foundation** — a one-round-trip, caller-driven
  function-calling contract (`generateWithTools()`), implemented by Gemini,
  OpenAI, and Claude; the caller drives any further conversation turns, not
  the provider.
- **Provider health-check contract** — an optional `HealthCheckableProvider`
  interface for providers that can report their own health without a full
  billed call; not yet implemented by any bundled provider.
- **Document OCR** ([`@aidex/document`](packages/document)) — the first
  Feature Pack engine built on real multimodal input.
- **Connection/AI-control persistence adapters** — optional, storage-agnostic
  ports for persisting connection and feature-override state, following the
  same pattern as `@aidex/admin`'s `AdminSnapshotStore`.

See [`packages/gateway`](packages/gateway) and [`packages/guardrails`](packages/guardrails)
for the full API.

## AI Control Center

A full admin UI for everything an Aidex application already tracks at
runtime, over one framework-agnostic composition layer,
[`@aidex/admin`](packages/admin). Nothing in the Control Center keeps a
second copy of your application's state — every read and command goes
straight through the same `ConnectionManager`/`AIFeatureControl`/
`ObservabilityBus` instances your application already constructed.

**What you can manage through it:**

- **Connections** — enable, disable, register, and inspect provider
  connections.
- **AI Control** — a global AI enabled/disabled switch, plus per-feature
  overrides, toggled live.
- **Providers** — each connection's discovered capabilities (modalities,
  tool-calling, structured output, Gateway routing support).
- **Executions** — recent requests, requested-vs-actual model/provider,
  tokens, cost, duration, and success/error, with an Execution Inspector
  for any single execution's full detail.
- **Routing** — for executions that went through `@aidex/gateway`, the
  candidates considered, the ordered retry/fallback attempt sequence, and
  which candidate was ultimately selected.
- **Guardrails** — every observed guardrail denial (stage and a structural
  code, never the guardrail's own free-form reason).
- **Observability** — an operational summary: tokens, cost, error count,
  execution count, last activity.
- **Overview** — operational metric cards, including a derived health
  badge summarizing connection/provider state, plus recent executions.

These are the eight sections behind the Control Center's sidebar
navigation, plus a shared Execution Inspector reachable from several of
them.

**Package responsibilities:**

| Package | Responsibility |
|---|---|
| [`@aidex/admin`](packages/admin) | Framework-agnostic `AdminController` — the data/composition layer every UI below renders. Owns no state of its own. |
| [`@aidex/admin-elements`](packages/admin-elements) | Native Web Components — `<aidex-control-center>` and its sections, usable from any framework or vanilla JS. |
| [`@aidex/admin-react`](packages/admin-react) | The same shell and sections as real React components, plus a `useAdmin(controller)` hook. |
| [`@aidex/admin-angular`](packages/admin-angular) | An `AdminService` (Angular `Signal`) wrapping `AdminController`; hosts the `admin-elements` Web Components shell rather than reimplementing it. |
| [`@aidex/admin-vue`](packages/admin-vue) | A `useAdmin(controller)` composable (Vue `ref`) wrapping `AdminController`; hosts the `admin-elements` shell the same way. |
| [`@aidex/admin-theme`](packages/admin-theme) | The shared CSS custom-property design tokens (light/dark/system) every implementation above styles itself through. |

See [`packages/admin`](packages/admin) for the full `AdminController` API.

## Getting Started with the AI Control Center

Add it to an existing frontend project with one command:

```sh
npx getaidex init
```

It detects your framework (React, Angular, Vue, or Web Components),
recommends the matching `@aidex/admin-*` integration package, and shows
the exact `package.json` change before making it — nothing is installed
without your explicit confirmation, and `getaidex` never runs your package
manager for you.

```
1. npx getaidex init   — detect your framework, preview the change
2. Confirm (y/N)       — package.json is updated only on an explicit "yes"
3. Run the printed install command — pnpm/npm/yarn/bun, detected from your lockfile
4. Render the Control Center — see the recommended package's own README for usage
```

See [`packages/getaidex`](packages/getaidex) for the full command reference.

## Architecture

```
apps/ (playground)             — reference applications built on the SDK
  └─ packages/sdk               — developer-facing façade (AI, AIBuilder, AI.gateway())
       ├─ packages/core         — frozen kernel: dispatch, lifecycle, contracts
       ├─ packages/strategies   — concrete Strategy implementations
       ├─ packages/providers    — concrete Provider implementations (Gemini, OpenAI, Claude, ...)
       ├─ packages/catalog      — model/engine metadata registries
       ├─ packages/gateway      — cross-provider routing, retry, fallback
       │    └─ packages/guardrails  — composable input/output validators
       └─ packages/plugins      — Plugin System (lifecycle hooks + extension registration)
            ├─ packages/engines      — Engine contract + EngineRegistry
            ├─ packages/prompts      — versioned Prompt Registry
            └─ packages/tools        — permission-gated Tool Registry
packages/workflow                — standalone sequential step orchestration
packages/memory                  — standalone generic key/value store
packages/observability            — metrics, cost, timeline, unified event bus (incl. Gateway routing/guardrail correlation)
packages/evaluation                — benchmark engines, compare providers
packages/adapters, packages/cli    — Express/Node adapters, command-dispatch CLI class
packages/admin                    — framework-independent Admin control plane
  ├─ packages/admin-theme          — shared design tokens for the Admin UI
  └─ packages/admin-elements       — Web Components UI over @aidex/admin (AI Control Center shell)
       ├─ packages/admin-react     — the same shell as React components
       ├─ packages/admin-angular   — thin Angular adapter (hosts the Web Components shell)
       └─ packages/admin-vue       — thin Vue adapter (hosts the Web Components shell)
```

Every arrow points one way — dependents depend on `@aidex/core`'s contracts,
never the reverse, and the kernel itself depends on nothing. See
[`docs/architecture/project-structure.md`](docs/architecture/project-structure.md)
for the full dependency-direction rules and
[`packages/core/README.md`](packages/core/README.md) for the kernel's own
philosophy and public API in detail. Each package listed above has its own
README with the same level of detail.

## Examples

[`examples/`](examples/) is a hands-on course of 15 short, independent,
runnable programs organized into a 9-level learning path — Getting Started,
Providers, Documents, Design, Marketing, Workflow, Plugins, Custom Engines,
and a Capstone that composes everything taught along the way. Every example
runs with zero setup, falling back to a deterministic demo provider when no
`GEMINI_API_KEY` is set. See [`examples/README.md`](examples/README.md).

## Documentation

- [`.aidex`](.aidex) — fast-orientation index for AI coding assistants:
  package map, core concepts, extension points, and constraints
- [`docs/architecture/`](docs/architecture/) — architecture philosophy, project
  structure, the kernel's public API, request lifecycle, and
  Strategy/Provider/Plugin development guides
- [`docs/guides/`](docs/guides/) — practical guides for integrating a
  provider and adopting Aidex inside an existing application
- [`docs/decisions/`](docs/decisions/) — Architecture Decision Records
- [`docs/vision.md`](docs/vision.md) — product vision and Feature Pack concepts
- [`docs/roadmap/`](docs/roadmap/) — forward-looking, non-committal roadmap
- [`docs/FAQ.md`](docs/FAQ.md) — frequently asked questions
- Each package's own `README.md` — architecture, public API, and dependency
  direction for that specific package

Start with [`docs/architecture/kernel-philosophy.md`](docs/architecture/kernel-philosophy.md)
for why Aidex exists, or the Quick Start above for how to use it.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Questions, ideas, and feature
requests, as well as bugs, are all welcome in
[Issues](https://github.com/getaidex/aidex/issues).

## Security

See [SECURITY.md](SECURITY.md) for how to report a vulnerability.

## License

MIT — see [LICENSE](LICENSE).
