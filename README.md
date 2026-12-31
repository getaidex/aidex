<h1 align="center">
  <img src="brand/logo-128x128.png" alt="Aidex" width="72" height="72"><br>
  Aidex
</h1>

<p align="center"><strong>Build, operate, and control production AI applications through one provider-independent infrastructure layer.</strong></p>

<p align="center">
  A modular TypeScript platform — execution, routing, guardrails, connections, observability,
  and an operational control plane — assembled from independently versioned packages you adopt one at a time.
</p>

<p align="center">
  <a href="https://github.com/getaidex/aidex/actions/workflows/ci.yml"><img src="https://github.com/getaidex/aidex/actions/workflows/ci.yml/badge.svg" alt="CI Status"></a>
  <a href="https://www.npmjs.com/package/@aidex/sdk"><img src="https://img.shields.io/npm/v/@aidex/sdk.svg?label=%40aidex%2Fsdk" alt="@aidex/sdk on npm"></a>
  <a href="https://www.npmjs.com/package/getaidex"><img src="https://img.shields.io/npm/v/getaidex.svg?label=getaidex" alt="getaidex on npm"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-yellow.svg" alt="License: MIT"></a>
</p>

<p align="center">
  <a href="#quick-start">Quick Start</a> ·
  <a href="#ai-control-center">AI Control Center</a> ·
  <a href="#choose-your-starting-point">Choose Your Path</a> ·
  <a href="docs/">Documentation</a> ·
  <a href="examples/">Examples</a>
</p>

---

## What is Aidex?

Aidex is a platform, not a single library. At its center is a frozen,
minimal kernel (`@aidex/core`); around it, independently versioned packages
for providers, routing, guardrails, connections, observability, tools,
workflows, MCP, and an operational UI — the **AI Control Center**. An
application composes only the packages it needs, and every package shares
the same kernel contracts, so nothing has to be rewritten to add a
capability later.

Most teams meet Aidex one of two ways:

- **As a runtime.** `@aidex/sdk` and `@aidex/gateway` give application code
  a provider-agnostic way to call a model, route across candidates, retry,
  fall back, and enforce guardrails — all on the same kernel.
- **As a control plane.** The AI Control Center gives an operator a live
  view into that same runtime — connections, routing decisions, guardrail
  denials, cost, and execution history — with no second copy of the state
  to keep in sync.

Both surfaces read and write the same instances. There's one source of
truth for what your AI stack is doing.

## Why Aidex

| | |
|---|---|
| **One runtime, many providers** | Gemini, OpenAI, and Claude behind one `Provider` contract — multimodal content, tool-calling, and structured output normalized across all three. |
| **Routing with real fallback** | `@aidex/gateway` selects a candidate from a capability-aware model catalog, retries transient failures, and falls back across candidates on exhaustion. |
| **Guardrails, not conventions** | Size limits, MIME allow-lists, and JSON Schema validation enforced by the Gateway before/after a provider call — not left to each call site. |
| **Operational visibility by default** | `@aidex/observability` correlates tokens, cost, duration, routing attempts, and guardrail denials per execution, automatically. |
| **A real control plane** | The AI Control Center renders your application's live state — it is not a second dashboard with its own copy of the truth. |
| **Framework-agnostic, framework-adopted** | The kernel and Control Center core have zero framework dependency; React, Angular, Vue, and Web Components adapters sit on top. |
| **Adopt incrementally** | Every package is independently installable. Start with `@aidex/sdk` alone; add routing, guardrails, or the Control Center only when you need them. |
| **TypeScript end to end** | Every `@aidex/*` package ships ESM and CommonJS builds with matching type declarations — no `any`-shaped escape hatches in the public API. |

## AI Control Center

The AI Control Center is Aidex's operational control plane — a full admin
UI over everything an Aidex application already tracks at runtime, composed
through one framework-agnostic layer, [`@aidex/admin`](packages/admin).
Nothing in the Control Center keeps a second copy of your application's
state: every read and command goes straight through the same
`ConnectionManager` / `AIFeatureControl` / `ObservabilityBus` instances your
application already constructed.

<p align="center">
  <img src="brand/screenshots/ai-control-center-overview.png" alt="Aidex AI Control Center — Overview, showing system health, execution/error/usage metric cards, and a recent executions table" width="820">
</p>

<table>
<tr>
<td width="50%">
<img src="brand/screenshots/ai-control-center-routing.png" alt="AI Control Center — Routing view showing a retry-then-fallback sequence across two candidates">
<p align="center"><sub>Routing — a real retry/fallback sequence, candidate by candidate</sub></p>
</td>
<td width="50%">
<img src="brand/screenshots/ai-control-center-guardrails.png" alt="AI Control Center — Guardrails view showing one denied execution with stage and code">
<p align="center"><sub>Guardrails — every denial, by stage and structural code</sub></p>
</td>
</tr>
</table>

<p align="center">
  <img src="brand/screenshots/ai-control-center-overview-dark.png" alt="Aidex AI Control Center in dark theme" width="820"><br>
  <sub>Light, dark, and system theming, shared across every framework implementation</sub>
</p>

**What each section covers:**

| Section | Shows |
|---|---|
| **Overview** | Operational metric cards, a derived health badge from connection/provider state, and recent executions. |
| **Executions** | Recent requests — requested vs. actual model/provider, tokens, cost, duration, success/error — with an Execution Inspector for full per-execution detail. |
| **Routing** | For executions through `@aidex/gateway`: the candidates considered, the ordered retry/fallback sequence, and which candidate was ultimately selected. |
| **Guardrails** | Every observed guardrail denial, by stage and structural code — never the guardrail's own free-form reason. |
| **Connections** | Enable, disable, register, and inspect provider connections. |
| **Providers** | Each connection's discovered capabilities — modalities, tool-calling, structured output, Gateway routing support. |
| **AI Control** | A global AI enabled/disabled switch, plus per-feature overrides, toggled live. |
| **Observability** | An operational summary: tokens, cost, error count, execution count, last activity. |

These eight sections sit behind one sidebar shell, plus a shared Execution
Inspector reachable from several of them. The shell ships in four forms —
native Web Components, React, Angular, and Vue — all rendering the same
`AdminController`, styled through shared light/dark/system design tokens in
`@aidex/admin-theme`.

| Package | Renders |
|---|---|
| [`@aidex/admin`](packages/admin) | The `AdminController` composition layer itself. Owns no UI, no state. |
| [`@aidex/admin-elements`](packages/admin-elements) | `<aidex-control-center>` — native Web Components, usable from any framework or vanilla JS. |
| [`@aidex/admin-react`](packages/admin-react) | The same shell as real React components, plus a `useAdmin(controller)` hook. |
| [`@aidex/admin-angular`](packages/admin-angular) | An `AdminService` (Angular `Signal`) hosting the `admin-elements` shell. |
| [`@aidex/admin-vue`](packages/admin-vue) | A `useAdmin(controller)` composable (Vue `ref`) hosting the `admin-elements` shell. |
| [`@aidex/admin-theme`](packages/admin-theme) | The shared CSS custom-property tokens every implementation above styles itself through — light, dark, and system. |

Add it to an existing frontend project with one command — see
[Quick Start](#quick-start) below — or wire it up manually with
[`docs/guides/ai-control-center-setup.md`](docs/guides/ai-control-center-setup.md).

## Architecture

```
Application
    │
    ▼
  Aidex
    ├── SDK           @aidex/sdk           — AIBuilder / AI façade
    │     └── Core     @aidex/core         — frozen kernel: dispatch, lifecycle, contracts
    ├── Gateway        @aidex/gateway      — cross-provider routing, retry, fallback
    │     ├── Catalog  @aidex/catalog      — model/engine capability registry
    │     └── Guardrails @aidex/guardrails — input/output validators
    ├── Providers      @aidex/providers    — Gemini, OpenAI, Claude, or your own
    ├── Connections     @aidex/connections — named connection configs → live providers
    ├── AI Control      @aidex/ai-control  — global/per-feature enable-disable
    ├── Observability    @aidex/observability — metrics, cost, timeline, event bus
    ├── MCP              @aidex/mcp, @aidex/mcp-aidex — protocol server + Engine bridge
    └── AI Control Center @aidex/admin(+ React/Angular/Vue/Web Components) — operational UI
```

Extensibility runs orthogonal to the stack above: `@aidex/plugins` register
Engines, Strategies, Prompts, and Tools at runtime; `@aidex/workflow`
orchestrates multi-step sequences over any of it. Every arrow points one
way — dependents depend on `@aidex/core`'s contracts, never the reverse,
and the kernel depends on nothing. See
[`docs/architecture/project-structure.md`](docs/architecture/project-structure.md)
for the full dependency-direction rules.

## Choose your starting point

Aidex is modular — install only the capability your application needs,
and adopt more incrementally. Don't know where to start? Run the CLI.

| Goal | Start with | What it gives you |
|---|---|---|
| New project, unsure what you need | `npx getaidex init` | Detects your framework, recommends packages, previews the change before installing anything |
| Build AI features in application code | [`@aidex/sdk`](packages/sdk) | `AIBuilder`/`AI` façade — `ai.text()`, `ai.execute()` |
| Route across providers or models | [`@aidex/gateway`](packages/gateway) + [`@aidex/catalog`](packages/catalog) | Capability-aware selection, retry, fallback |
| Call a specific model provider | [`@aidex/providers`](packages/providers) | Gemini, OpenAI, Claude implementations, or implement `Provider` yourself |
| Enforce input/output policy | [`@aidex/guardrails`](packages/guardrails) | Size limits, MIME allow-lists, JSON Schema validation |
| Runtime AI kill-switch | [`@aidex/ai-control`](packages/ai-control) | Global and per-feature enable/disable, enforced before any provider call |
| Manage provider connections | [`@aidex/connections`](packages/connections) | Named connection configs, resolved to live providers, optional persistence |
| Operate visually | [`@aidex/admin`](packages/admin) + a framework adapter | The AI Control Center — see above |
| See what's happening | [`@aidex/observability`](packages/observability) | Tokens, cost, timeline, unified event bus |
| Expose Aidex to MCP clients | [`@aidex/mcp`](packages/mcp) + [`@aidex/mcp-aidex`](packages/mcp-aidex) | MCP protocol server + automatic Engine-to-Tool bridge |

## Quick Start

### Recommended: `npx getaidex init`

Run from the root of an existing frontend project:

```sh
npx getaidex init
```

`getaidex` reads your `package.json`, detects React, Angular, Vue, or Web
Components (via `lit`), and recommends the matching `@aidex/admin-*`
integration package. It previews the exact `package.json` change and asks
for confirmation — nothing is installed until you type `y`, and `getaidex`
never runs your package manager for you:

```
Detect → Recommend → Preview → Confirm → Update package.json → Show install command
```

No framework detected, or building a backend/CLI instead of a UI? Skip
straight to the manual path below. See [`packages/getaidex`](packages/getaidex)
for the full command reference, including package-manager detection and
what happens on a project that already has Aidex installed.

### Manual: install what you need

Most application code starts with `@aidex/sdk` plus a provider:

```sh
npm install @aidex/sdk @aidex/providers
```

```ts
import { AIBuilder } from '@aidex/sdk';
import { GeminiProvider } from '@aidex/providers';

const ai = new AIBuilder()
  .provider(new GeminiProvider({ apiKey: process.env.GEMINI_API_KEY }))
  .build();

const result = await ai.text('Say hello to Aidex in one short sentence.');
console.log(result);
```

Every `@aidex/*` package ships matching ESM and CommonJS builds — the same
example works with `require()`. See [Choose your starting point](#choose-your-starting-point)
for every other entry point, or each package's own README for its exact
install line and public API.

## Framework integrations

The AI Control Center's core (`@aidex/admin`) has no framework dependency.
Framework packages are thin adapters over it — `getaidex init` detects
which one your project needs:

| Framework | Package | Detected via |
|---|---|---|
| React | [`@aidex/admin-react`](packages/admin-react) | `react` in any dependency section |
| Angular | [`@aidex/admin-angular`](packages/admin-angular) | `@angular/core` |
| Vue | [`@aidex/admin-vue`](packages/admin-vue) | `vue` |
| Web Components (framework-independent) | [`@aidex/admin-elements`](packages/admin-elements) | `lit`, `lit-element`, or `lit-html` |

Every adapter styles itself through [`@aidex/admin-theme`](packages/admin-theme)
and hosts (Angular, Vue) or reimplements as native components (React) the
same `AdminController` sections — no framework gets a different feature
set. No recognized framework in `package.json`? `getaidex init` reports
**unknown** rather than guessing.

## Core capabilities

**Runtime & AI execution** — [`@aidex/core`](packages/core) (frozen kernel),
[`@aidex/sdk`](packages/sdk) (façade), [`@aidex/providers`](packages/providers),
[`@aidex/catalog`](packages/catalog) (model/engine metadata),
[`@aidex/strategies`](packages/strategies), [`@aidex/gateway`](packages/gateway)
(routing, retry, fallback).

**Governance** — [`@aidex/guardrails`](packages/guardrails) (input/output
validators enforced by the Gateway), [`@aidex/ai-control`](packages/ai-control)
(global/per-feature runtime enable-disable).

**Operations** — [`@aidex/connections`](packages/connections) (provider
connection management), [`@aidex/observability`](packages/observability)
(metrics, cost, timeline, event bus), [`@aidex/admin`](packages/admin) and
its framework adapters (the AI Control Center).

**Extensibility** — [`@aidex/plugins`](packages/plugins) (lifecycle hooks +
runtime registration), [`@aidex/engines`](packages/engines) (Engine
contract + registry), [`@aidex/prompts`](packages/prompts) (versioned
Prompt Registry), [`@aidex/tools`](packages/tools) (permission-gated Tool
Registry), [`@aidex/workflow`](packages/workflow) (sequential step
orchestration), [`@aidex/mcp`](packages/mcp) / [`@aidex/mcp-aidex`](packages/mcp-aidex)
(Model Context Protocol server + Engine-to-Tool bridge).

**Developer experience** — [`getaidex`](packages/getaidex) (project
initializer), [`@aidex/cli`](packages/cli) (command-dispatch class over the
SDK), [`@aidex/adapters`](packages/adapters) (Express/Node integration),
[`@aidex/evaluation`](packages/evaluation) (benchmark and compare
providers), 25 runnable [examples](examples/).

**Feature Packs** — typed, provider-agnostic engine contracts for common AI
workloads: [`@aidex/document`](packages/document) (OCR, extraction,
summarization), [`@aidex/design`](packages/design), [`@aidex/marketing`](packages/marketing),
[`@aidex/content`](packages/content), [`@aidex/media`](packages/media)
(contracts only — no image/audio/video processing implemented yet).

## Examples

[`examples/`](examples/) is a hands-on course of **25 runnable programs** —
15 in a 9-level learning path (Getting Started → Providers → Documents →
Design → Marketing → Workflow → Plugins → Custom Engines → Capstone), plus
10 bonus examples giving standalone coverage to packages the core path
doesn't naturally visit (CLI, MCP, memory, connections, framework
adapters, gateway routing). Every example runs with zero setup, falling
back to a deterministic demo provider when no `GEMINI_API_KEY` is set.

A few representative starting points:

| Example | Package | Concept |
|---|---|---|
| [01 — Getting Started](examples/src/01-getting-started/README.md) | `@aidex/sdk` | `AIBuilder`, provider fallback, `ai.text()` |
| [21 — Admin Panel](examples/src/21-admin-panel/README.md) | `@aidex/admin` + `@aidex/admin-react` | A reactive Control Center over connections, AI Control, and observability |
| [25 — Gateway Routing](examples/src/25-gateway-routing/README.md) | `@aidex/gateway` + `@aidex/guardrails` | Real routing, retry/fallback, and guardrail denial against `GatewayExecutor` |
| [18 — MCP Server](examples/src/18-mcp-server/README.md) | `@aidex/mcp` | A real MCP protocol server, driven in-process |

New to Aidex and want working code in one sitting?
[`examples/BUILD-YOUR-FIRST-AIDEX-APP.md`](examples/BUILD-YOUR-FIRST-AIDEX-APP.md).
For the full list, difficulty ratings, and a package cross-reference, see
[`examples/README.md`](examples/README.md).

## Production capabilities

- **Modular by design** — 33 independently versioned, independently
  installable packages under one kernel contract; adopt what you need,
  nothing you don't.
- **Provider-independent** — Gemini, OpenAI, and Claude behind one
  `Provider` interface, with multimodal content, tool-calling, and
  structured output normalized across them.
- **Routing with retry and fallback** — capability-aware candidate
  selection over a queryable model catalog, not hardcoded model strings.
- **Policy enforcement, not convention** — guardrails run inside the
  Gateway's execution path, before and after every provider call.
- **Correlated observability** — cost, tokens, duration, routing
  decisions, and guardrail denials tied together per execution, not
  scattered across ad hoc logging.
- **A real control plane** — the AI Control Center reads and commands your
  application's actual runtime state; there is no shadow copy to drift.
- **Framework-agnostic core, real framework adapters** — React, Angular,
  Vue, and Web Components all render the same `AdminController`.
- **TypeScript throughout** — dual ESM/CJS builds with matching type
  declarations on every published package.
- **Frozen kernel, semver-governed** — `@aidex/core`'s public API,
  lifecycle, and type contracts are stable; every other package follows
  Semantic Versioning from here.

## Package ecosystem

32 packages under `@aidex/*` plus the unscoped `getaidex` CLI (33 total), grouped
by responsibility. Each links to its own README for the full API.

<details>
<summary><strong>Runtime & execution</strong> — core, sdk, providers, catalog, strategies, gateway</summary>

| Package | Responsibility |
|---|---|
| [`@aidex/core`](packages/core) | Frozen kernel — dispatch, lifecycle, registries, Strategy/Provider/Plugin contracts. No concrete implementations. |
| [`@aidex/sdk`](packages/sdk) | Developer-facing façade over core and Gateway — `AI`, `AIBuilder`, `AIConfiguration`. |
| [`@aidex/providers`](packages/providers) | Concrete `Provider` implementations (Gemini, OpenAI, Claude). |
| [`@aidex/catalog`](packages/catalog) | Queryable model/engine capability registry — no provider or execution logic. |
| [`@aidex/strategies`](packages/strategies) | Concrete, provider-agnostic Strategy implementations built on core. |
| [`@aidex/gateway`](packages/gateway) | Cross-provider selection/routing, retry/fallback, optional guardrail wiring. |

</details>

<details>
<summary><strong>Governance</strong> — guardrails, ai-control</summary>

| Package | Responsibility |
|---|---|
| [`@aidex/guardrails`](packages/guardrails) | Composable input/output validators for Gateway executions. |
| [`@aidex/ai-control`](packages/ai-control) | Framework-agnostic global/per-feature AI enable-disable, enforced before any provider call. |

</details>

<details>
<summary><strong>Operations</strong> — admin (+ 5 adapters), connections, observability</summary>

| Package | Responsibility |
|---|---|
| [`@aidex/admin`](packages/admin) | Framework-agnostic `AdminController` composition layer for the AI Control Center. |
| [`@aidex/admin-elements`](packages/admin-elements) | Native Web Components implementation of the Control Center shell. |
| [`@aidex/admin-react`](packages/admin-react) | React components + `useAdmin()` hook. |
| [`@aidex/admin-angular`](packages/admin-angular) | Angular `AdminService` hosting the Web Components shell. |
| [`@aidex/admin-vue`](packages/admin-vue) | Vue `useAdmin()` composable hosting the Web Components shell. |
| [`@aidex/admin-theme`](packages/admin-theme) | Shared design tokens (light/dark/system) for every Control Center implementation. |
| [`@aidex/connections`](packages/connections) | Named provider connection configs, resolved to live providers, optional persistence. |
| [`@aidex/observability`](packages/observability) | Execution metrics, timeline, cost estimation, unified event bus. |

</details>

<details>
<summary><strong>Extensibility</strong> — plugins, engines, prompts, tools, workflow, MCP</summary>

| Package | Responsibility |
|---|---|
| [`@aidex/plugins`](packages/plugins) | Plugin System (`PluginManager`) — install plugins that register engines/strategies/prompts/tools. |
| [`@aidex/engines`](packages/engines) | Provider-agnostic Engine contract + `EngineRegistry`. |
| [`@aidex/prompts`](packages/prompts) | Central, versioned Prompt Registry with variable substitution. |
| [`@aidex/tools`](packages/tools) | Permission-gated Tool Registry. |
| [`@aidex/workflow`](packages/workflow) | Standalone sequential step orchestration. |
| [`@aidex/mcp`](packages/mcp) | Reusable Model Context Protocol server foundation — transport, Tool/Resource/Prompt registries. |
| [`@aidex/mcp-aidex`](packages/mcp-aidex) | Adapter turning any Engine into an MCP Tool with zero feature-pack-specific code. |

</details>

<details>
<summary><strong>Feature Packs</strong> — typed engine contracts for common AI workloads</summary>

| Package | Responsibility |
|---|---|
| [`@aidex/document`](packages/document) | Document intelligence — extraction, OCR, translation, summarization, resume/invoice/contract analysis. |
| [`@aidex/design`](packages/design) | Creative design generation — layouts, brand identity, palettes, posters, mockups. |
| [`@aidex/marketing`](packages/marketing) | Campaign planning, SEO, social, email marketing, analytics. |
| [`@aidex/content`](packages/content) | Content generation and editing — rewrite, expand, summarize, tone, SEO copy. |
| [`@aidex/media`](packages/media) | Contracts for image/video/audio generation and transcription — no processing implemented yet. |

</details>

<details>
<summary><strong>Developer tooling</strong> — getaidex, cli, adapters, evaluation, memory</summary>

| Package | Responsibility |
|---|---|
| [`getaidex`](packages/getaidex) | Project initializer — `npx getaidex init`. Unscoped, published separately from `@aidex/*`. |
| [`@aidex/cli`](packages/cli) | Command-dispatch class built on the SDK. |
| [`@aidex/adapters`](packages/adapters) | Thin Express/Node integration wrappers. |
| [`@aidex/evaluation`](packages/evaluation) | Benchmark engines for quality, tokens, cost, latency, success rate. |
| [`@aidex/memory`](packages/memory) | Standalone generic key/value storage primitive. |

</details>

## Documentation

- [`.aidex`](.aidex) — fast-orientation index for AI coding assistants
- [`docs/architecture/`](docs/architecture/) — architecture philosophy,
  project structure, kernel public API, request lifecycle, and
  Strategy/Provider/Plugin development guides
- [`docs/guides/`](docs/guides/) — practical guides, including
  [provider integration](docs/guides/provider-integration.md),
  [Gateway usage](docs/guides/gateway-usage.md),
  [AI Control Center setup](docs/guides/ai-control-center-setup.md), and
  [adopting Aidex in an existing application](docs/guides/platform-adoption.md)
- [`docs/decisions/`](docs/decisions/) — Architecture Decision Records
- [`docs/vision.md`](docs/vision.md) — product vision and Feature Pack model
- [`docs/roadmap/`](docs/roadmap/) — forward-looking, non-committal roadmap
- [`docs/FAQ.md`](docs/FAQ.md) — frequently asked questions
- Each package's own `README.md` — architecture, public API, and
  dependency direction for that package

Start with [`docs/architecture/kernel-philosophy.md`](docs/architecture/kernel-philosophy.md)
for why Aidex exists, or [Quick Start](#quick-start) above for how to use it.

## Project status

This repository holds **`2.0.0`** — 33 packages under the `@aidex` scope plus
the unscoped `getaidex` CLI. npm can be behind the repository until a release
is published; `npm view getaidex version` shows what you can install. The kernel (`@aidex/core`) is frozen and
stable: public API, lifecycle, and type contracts are implemented and
tested. Every package in this README is real, tested, working code — not a
roadmap item — and the platform follows Semantic Versioning from here.

See [`CHANGELOG.md`](CHANGELOG.md) for release history and
[`docs/roadmap/roadmap.md`](docs/roadmap/roadmap.md) for what's next.

## Working on Aidex itself

See [CONTRIBUTING.md](CONTRIBUTING.md) for cloning the repo and the
pnpm-based dev workflow. Questions, ideas, feature requests, and bugs are
all welcome in [Issues](https://github.com/getaidex/aidex/issues).

## Security

See [SECURITY.md](SECURITY.md) for how to report a vulnerability.

## License

MIT — see [LICENSE](LICENSE).
# Deterministic media capabilities (v1.3.0)

Server-side media inspection is available without an AI provider:

```ts
import { registerMediaCapabilities } from '@aidex/media/server';
import { ToolRegistry } from '@aidex/tools';

const tools = new ToolRegistry();
registerMediaCapabilities(tools, {
  authorizedRoots: ['/srv/assets'],
  cwd: '/srv/assets',
  ffprobe: { executable: '/usr/local/bin/ffprobe' },
  gltfValidator: { executable: '/srv/bin/validate-gltf' },
});
const metadata = await tools.execute('media.ffprobe', {
  inputPath: '/srv/assets/input.mp4',
}, ['filesystem:read']);
```

Registered tools accept only an absolute `inputPath` and require a read grant. Configure trusted executables and a controlled working directory on the host. glTF validation supports self-contained assets. The direct `inspectWithFFprobe()` and `validateWithKhronos()` helpers accept trusted host options.

These media tools are for trusted host calls. Aidex’s MCP tool adapter rejects them. For untrusted agent requests, bind a protected handler to an authenticated execution grant and a verified isolation backend. See the [runtime isolation contract](docs/security/aidex-shield-architecture.md#protected-capability-execution).
