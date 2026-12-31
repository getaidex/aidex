<h1 align="center">
  <img src="brand/logo-128x128.png" alt="" width="72" height="72"><br>
  Aidex
</h1>

<p align="center"><strong>A modular, provider-independent TypeScript platform for building AI applications.</strong></p>

Aidex is a set of open-source libraries for calling models, routing between providers, applying policy, running workflows and operating it all from a control panel. Your application hosts it. You install only the packages you need, and every AI capability is optional.

[![CI](https://github.com/getaidex/aidex/actions/workflows/ci.yml/badge.svg)](https://github.com/getaidex/aidex/actions/workflows/ci.yml)
[![@aidex/sdk on npm](https://img.shields.io/npm/v/@aidex/sdk.svg?label=%40aidex%2Fsdk)](https://www.npmjs.com/package/@aidex/sdk)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

[Documentation](https://getaidex.github.io/aidex/) · [Quick Start](#quick-start) · [Packages](#package-ecosystem) · [Examples](examples/) · [Migrating from 1.x](docs/migration-2.0.md)

## Quick Start

> **Check the published version first.** These docs describe Aidex 2.0.0. The `@aidex/sdk` badge above shows the version npm serves, as does `npm view getaidex version`. While it shows 1.x, 2.0.0 is not published: install commands give you 1.x, so use the [1.3.0 documentation](https://github.com/getaidex/aidex/tree/v1.3.0#readme).

In an existing frontend project, run:

```sh
npx getaidex init
```

`getaidex` detects React, Angular, Vue or Lit, shows the exact `package.json` change for the AI Control Center, and writes it only after you confirm. It does not run your package manager. See [`getaidex`](https://github.com/getaidex/aidex/tree/main/packages/getaidex).

For a backend, a script or application code, install the SDK:

```sh
npm install @aidex/sdk @aidex/providers
```

```ts
import { AIBuilder } from '@aidex/sdk';
import { StubProvider } from '@aidex/providers';

// StubProvider runs offline. Swap in GeminiProvider, OpenAIProvider or ClaudeProvider.
const ai = new AIBuilder().provider(new StubProvider()).build();

console.log(await ai.text('Say hello to Aidex.'));
```

With a hosted model, only the provider changes:

```ts
import { AIBuilder } from '@aidex/sdk';
import { GeminiProvider } from '@aidex/providers';

const ai = new AIBuilder()
  .provider(new GeminiProvider({ apiKey: process.env.GEMINI_API_KEY }))
  .build();

console.log(await ai.text('Say hello to Aidex in one short sentence.'));
```

Hosted providers need your own API key and are billed by the vendor.

## Why Aidex

- **Library first.** Aidex runs inside your application. There is no Aidex service to depend on.
- **Provider flexibility.** Gemini, OpenAI, Claude and OpenRouter share one `Provider` contract, and you can write your own.
- **Modular.** Each package installs on its own, on a small frozen kernel.
- **Your host stays in charge.** Authentication, authorization, storage and isolation remain yours.
- **TypeScript.** Packages ship type declarations with ESM and CommonJS builds.

## Core capabilities

| Capability | What you get | Packages |
| --- | --- | --- |
| Execution | Builder API, strategies, engines | `sdk`, `core`, `engines` |
| Routing | Candidate selection, retry and fallback | `gateway`, `catalog` |
| Policy | Input and output checks, runtime kill switches | `guardrails`, `ai-control` |
| Operations | Events, cost estimates, connection management | `observability`, `connections` |
| Orchestration | Sequential workflows, versioned prompts, permissioned tools | `workflow`, `prompts`, `tools` |
| Interoperability | MCP server over stdio | `mcp`, `mcp-aidex` |

## Architecture

Arrows point from a package to what it builds on. The diagram shows the main runtime path, not every dependency.

```text
 Your application
        |
        v
 @aidex/sdk ---------> @aidex/gateway ---> catalog, guardrails, observability
   |    |                     |
   |    +--> workflow, tools, prompts, engines, plugins, strategies
   |                          |
   v                          v
 @aidex/core <--------- @aidex/providers ---> Gemini, OpenAI, Claude, OpenRouter

 @aidex/admin ---> connections, ai-control, observability
      ^
 admin-elements, admin-react, admin-angular, admin-vue
```

`@aidex/core` depends on no other package. Dependency rules are in [project structure](docs/architecture/project-structure.md).

## Package ecosystem

34 packages: 33 under `@aidex/` and the unscoped `getaidex` initializer.

### Runtime

| Package | Purpose |
| --- | --- |
| [`@aidex/core`](https://github.com/getaidex/aidex/tree/main/packages/core) | The Aidex kernel: strategy dispatch, lifecycle hooks and the Strategy, Provider and Plugin contracts. |
| [`@aidex/sdk`](https://github.com/getaidex/aidex/tree/main/packages/sdk) | The developer-facing entry point to Aidex: AIBuilder and AI over the kernel, gateway, workflows and tools. |
| [`@aidex/providers`](https://github.com/getaidex/aidex/tree/main/packages/providers) | Provider implementations for Gemini, OpenAI, Claude and OpenRouter behind one Aidex Provider contract. |
| [`@aidex/strategies`](https://github.com/getaidex/aidex/tree/main/packages/strategies) | Provider-agnostic Strategy implementations for the Aidex kernel. |
| [`@aidex/gateway`](https://github.com/getaidex/aidex/tree/main/packages/gateway) | Cross-provider routing, retry and fallback for Aidex, with optional guardrails. |
| [`@aidex/catalog`](https://github.com/getaidex/aidex/tree/main/packages/catalog) | Queryable metadata registries for Aidex engines, models and resources, with offline project planning. |

### Policy and operations

| Package | Purpose |
| --- | --- |
| [`@aidex/guardrails`](https://github.com/getaidex/aidex/tree/main/packages/guardrails) | Composable input and output validators for Aidex Gateway. |
| [`@aidex/ai-control`](https://github.com/getaidex/aidex/tree/main/packages/ai-control) | Global and per-feature runtime switches that block AI execution before a provider is called. |
| [`@aidex/connections`](https://github.com/getaidex/aidex/tree/main/packages/connections) | Named AI provider connections for Aidex, with optional persistence and health checks. |
| [`@aidex/observability`](https://github.com/getaidex/aidex/tree/main/packages/observability) | Execution events, timing, token and cost tracking for Aidex applications. |
| [`@aidex/evaluation`](https://github.com/getaidex/aidex/tree/main/packages/evaluation) | Benchmark AI calls for success rate, latency, cost and your own quality score. |

### AI Control Center

| Package | Purpose |
| --- | --- |
| [`@aidex/admin`](https://github.com/getaidex/aidex/tree/main/packages/admin) | The framework-agnostic controller behind the AI Control Center. |
| [`@aidex/admin-elements`](https://github.com/getaidex/aidex/tree/main/packages/admin-elements) | The AI Control Center as native Web Components. |
| [`@aidex/admin-react`](https://github.com/getaidex/aidex/tree/main/packages/admin-react) | React components and a useAdmin hook for the AI Control Center. |
| [`@aidex/admin-angular`](https://github.com/getaidex/aidex/tree/main/packages/admin-angular) | An Angular Signal-based AdminService for the AI Control Center. |
| [`@aidex/admin-vue`](https://github.com/getaidex/aidex/tree/main/packages/admin-vue) | A Vue useAdmin composable for the AI Control Center. |
| [`@aidex/admin-theme`](https://github.com/getaidex/aidex/tree/main/packages/admin-theme) | Light, dark and system design tokens for the AI Control Center, as CSS custom properties. |

### Extensibility

| Package | Purpose |
| --- | --- |
| [`@aidex/engines`](https://github.com/getaidex/aidex/tree/main/packages/engines) | A provider-agnostic Engine contract and registry for running units of work by id. |
| [`@aidex/prompts`](https://github.com/getaidex/aidex/tree/main/packages/prompts) | A versioned prompt registry with variable substitution and validation. |
| [`@aidex/tools`](https://github.com/getaidex/aidex/tree/main/packages/tools) | A permission-gated registry for tools that engines and models can call. |
| [`@aidex/plugins`](https://github.com/getaidex/aidex/tree/main/packages/plugins) | Aidex PluginManager and reference plugins for registering engines, strategies, prompts and tools. |
| [`@aidex/workflow`](https://github.com/getaidex/aidex/tree/main/packages/workflow) | Sequential step orchestration over shared state, with cancellation and lifecycle events. |
| [`@aidex/mcp`](https://github.com/getaidex/aidex/tree/main/packages/mcp) | A Model Context Protocol server foundation with stdio transport and tool, resource and prompt registries. |
| [`@aidex/mcp-aidex`](https://github.com/getaidex/aidex/tree/main/packages/mcp-aidex) | Exposes Aidex engines and registered tools as Model Context Protocol tools. |
| [`@aidex/capabilities-runtime`](https://github.com/getaidex/aidex/tree/main/packages/capabilities-runtime) | Server-only primitives for authorized paths, bounded trusted processes and fail-closed protected execution. |

### Feature Packs

| Package | Purpose |
| --- | --- |
| [`@aidex/content`](https://github.com/getaidex/aidex/tree/main/packages/content) | Typed engines and workflows for generating and editing written content. |
| [`@aidex/design`](https://github.com/getaidex/aidex/tree/main/packages/design) | Creative design specifications from AI engines, deterministic design checks and SVG print layouts. |
| [`@aidex/document`](https://github.com/getaidex/aidex/tree/main/packages/document) | Typed document intelligence engines, with source tracing and input quality checks. |
| [`@aidex/marketing`](https://github.com/getaidex/aidex/tree/main/packages/marketing) | Typed engines and workflows for campaign planning, SEO, social, email and analytics drafts. |
| [`@aidex/media`](https://github.com/getaidex/aidex/tree/main/packages/media) | Media specification engines, creative recipes, asset inspection and trusted-host media tools. |

### Tooling and integration

| Package | Purpose |
| --- | --- |
| [`getaidex`](https://github.com/getaidex/aidex/tree/main/packages/getaidex) | The Aidex project initializer: detect your framework, preview the change and add the right packages. |
| [`@aidex/cli`](https://github.com/getaidex/aidex/tree/main/packages/cli) | A command-dispatch class over the Aidex SDK. A library, not a terminal program. |
| [`@aidex/adapters`](https://github.com/getaidex/aidex/tree/main/packages/adapters) | Thin Express-style and plain Node.js wrappers around an Aidex AI instance. |
| [`@aidex/memory`](https://github.com/getaidex/aidex/tree/main/packages/memory) | A small generic in-memory key/value store. Not chat history and not a vector database. |

## Supported environments

| Area | Support |
| --- | --- |
| Node.js | 20.19 or later |
| Module formats | ESM and CommonJS, with TypeScript declarations |
| Browser | SDK and most runtime libraries bundle for the browser. Use `@aidex/admin/browser` (2.0.0 or later). Keep provider keys on the server |
| Server only | `capabilities-runtime`, `media/server`, `catalog/server`, the MCP stdio transport, `providers` |
| Control Center UI | React, Angular, Vue and native Web Components |

## Use cases

- Add text generation to an existing service, with a second provider as fallback.
- Extract and review documents, then trace quoted values back to their pages.
- Draft content, marketing and design specifications in typed, repeatable workflows.
- Give operators a panel to see executions and switch AI features off.
- Offer your tools and engines to an MCP client you trust.

## Creative Engine and Shared Content Studio

`@aidex/media`, `@aidex/design` and `@aidex/content` cover creative work. Recipes, rendered layouts and specification labelling are new in 2.0.0. What runs and what only advises is explicit:

| Kind | State |
| --- | --- |
| Library recipes: character and 3D asset quality, coordinated collection, print production, document quality | **Executable** with `runCreativePlan`, no AI provider needed |
| Production recipe cards and creative knowledge topics | **Advisory** guidance |
| Media and design AI engines | Return **text specifications**, not finished images, video or audio |
| Business card layout | Rendered to SVG by `@aidex/design/layout` |
| Third-party tools such as FFprobe or a glTF validator | **Optional**, installed by you, trusted host code only |
| Protected execution of creative steps | **Disabled**: no isolation backend is bundled |

`SharedContentStudio` resolves recipe metadata against a digest-verified catalog. See the [Studio guide](docs/creative/studio.md) and [`@aidex/media`](https://github.com/getaidex/aidex/tree/main/packages/media).

## AI Control Center

A control panel over the objects your application already uses: connections, AI switches and observability events. It keeps no separate copy of that state, and it has no authentication of its own.

![AI Control Center overview with health, usage metrics and recent executions](brand/screenshots/ai-control-center-overview.png)

| Routing | Guardrails |
| --- | --- |
| ![Routing view with a retry and fallback sequence](brand/screenshots/ai-control-center-routing.png) | ![Guardrails view with a denied execution](brand/screenshots/ai-control-center-guardrails.png) |

![AI Control Center overview in the dark theme](brand/screenshots/ai-control-center-overview-dark.png)

Sections: Overview, Executions, Routing, Guardrails, Connections, Providers, AI Control and Observability. Use [`@aidex/admin-react`](https://github.com/getaidex/aidex/tree/main/packages/admin-react), [`admin-angular`](https://github.com/getaidex/aidex/tree/main/packages/admin-angular), [`admin-vue`](https://github.com/getaidex/aidex/tree/main/packages/admin-vue) or [`admin-elements`](https://github.com/getaidex/aidex/tree/main/packages/admin-elements), or follow the [setup guide](docs/guides/ai-control-center-setup.md).

## Aidex Shield and security boundaries

Aidex Shield is the name for the security rules spread across these libraries. It is not a separate product or a sandbox.

| Boundary | State |
| --- | --- |
| Guardrails, tool permissions, path authorization, bounded trusted processes | Provided, enforced where you configure or call them |
| Untrusted or third-party code execution | **Disabled.** It refuses to run without a host-verified isolation backend, and none is bundled |
| Production isolation | **Not verified** |
| Per-caller authorization in MCP | Not provided. Serve trusted clients only |
| glTF validation | Trusted host code with a validator you install. Not for agent use |

Aidex makes no certification or compliance claim. See the [release scope](docs/release/2.0.0-release-scope.md) and the [Shield audit](docs/security/aidex-shield-audit.md).

## Examples and documentation

- [Build your first Aidex app](examples/BUILD-YOUR-FIRST-AIDEX-APP.md)
- [25 runnable examples](examples/README.md). They fall back to a demo provider without an API key.
- API reference: [content](docs/api/content.md), [design](docs/api/design.md), [document](docs/api/document.md), [marketing](docs/api/marketing.md), [media](docs/api/media.md). [Every other package](docs/api/) is covered by its README and, where listed there, a page in the same folder
- [Guides](docs/guides/): provider integration, gateway, Control Center setup, adoption
- [Architecture](docs/architecture/) and [decision records](docs/decisions/)
- [FAQ](docs/FAQ.md), [roadmap](docs/roadmap/roadmap.md) and [changelog](CHANGELOG.md)

## Migrating from 1.x

All packages move to 2.0.0 together. Some media, design and document behavior changed, and skills installed by `getaidex` 1.3.0 must be removed with 1.3.0 first. Read the [migration guide](docs/migration-2.0.md) before upgrading.

npm can be behind this repository until a release is published. `npm view getaidex version` shows what you can install.

## Contributing and security reporting

See [CONTRIBUTING.md](CONTRIBUTING.md) for the pnpm workflow and open [issues](https://github.com/getaidex/aidex/issues) for questions and bugs. Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md), not in a public issue.

## License and maintainer

[MIT](LICENSE). Maintained by Sudheer Babu.
