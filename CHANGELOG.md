# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [2.0.0] - 2027-01-01

A library-first release. See [the migration guide](docs/migration-2.0.md) and [the release scope](docs/release/2.0.0-release-scope.md).

### Added

- `@aidex/media/inspect`: browser-safe glTF/GLB structural inspection, complexity budgets, before/after comparison and advisory print preflight.
- `@aidex/design/checks`: deterministic contrast, typography, spacing and colour-token checks.
- `@aidex/design/layout`: a typed print layout (business card included) rendered to a static, deterministic SVG, with a print-preflight adapter.
- `@aidex/document/inspect`: deterministic quote and field tracing to source pages, and document quality checks.
- `@aidex/media/studio`: `runCreativePlan` runs registered library steps with review pause and resume; four executable recipes; brief, collection and delivery contracts. Creative recipe schema 2.
- `@aidex/media/creative-data` and `knowledge/`: the recipes, a public catalog snapshot and creative guidance inside the package.
- `getaidex`: the `aidex-creative-studio` skill, and Creative Studio recipes listed by `blueprint` plans with their status and requirements.
- Creative knowledge: methods for concept and art direction, character performance, composition, lighting, materials, camera and visual review.
- `@aidex/document`: `limits.maxContentLength` on every engine and strategy, `pageNumber` on image OCR requests, `quote` on review and contract findings.

### Changed (read before upgrading)

- Media and design engines that only return text now say so: `artifactType: 'specification'`, a `text/plain` data URI and MIME type, and the requested format moved to `requestedMimeType` (media) or `requestedFormat` (design, where `format` is now `'text'`). Code that read `mimeType` or `format` as the requested type, or matched the data URI prefix, must be updated.
- `CreativeRecipe.schemaVersion`, the step `action` and the plan `mode` unions are wider; see [the migration guide](docs/migration-2.0.md).
- The public creative catalog uses generic use-case wording and omits one private record; its content version and digest changed, so blueprints saved against an older snapshot need their original catalog file.
- `businessCardLayout` keeps narrow and portrait cards inside the safe margin.
- `ImageOptimizeResult.fileSizeKb` is deprecated and no longer set (it repeated the requested limit); see `requestedMaxFileSizeKb`.
- Document requests with blank content, a malformed MIME type or file name, or content over 28,000,000 characters are now rejected before the provider is called.
- Classification and extraction confidence is labelled `confidenceSource: 'model-reported'`; values outside 0 to 1 are dropped.
- The document and contract review prompts are version 1.1.0 and ask for a supporting quote.
- Media server capabilities require a host-owned policy, accept only `inputPath`, and are refused by the MCP adapter. glTF validation refuses external resources.
- `getaidex` 2.0.0 does not replace or remove skills installed by 1.3.0; uninstall them with 1.3.0 first.

### Security

- Protected execution fails closed without a host-verified isolation backend. No backend is bundled.
- `getaidex` refuses linked or changed manifest and skill paths.
- Contributors and CI use pnpm 11.18.0.

Follow-up work after 1.1.0's publish. `getaidex` has since been published
separately as `getaidex@1.1.0` (its own unscoped npm package, distinct from
the `@aidex/*` scoped `1.1.0` package set) — the entry below documents what
it does, not a pending release.

### Added

- `getaidex` (new, unscoped package): the official Aidex project
  initializer, run via `npx getaidex init`. Detects the current project's
  frontend framework (React, Angular, Vue, or Web Components via `lit`)
  from `package.json`, recommends the matching `@aidex/admin-*` + `@aidex/admin-theme`
  integration, and previews the exact `package.json` change before making
  it. Requires explicit `y`/`yes` confirmation — Enter, any other input, or
  Ctrl+C all leave `package.json` untouched. On confirmation, adds only the
  packages not already installed, preserves every existing field/value/key
  order, and never adds `@aidex/admin` directly (every adapter already
  depends on it). Detects the project's package manager from its lockfile
  (`pnpm`/`npm`/`yarn`/`bun`) and prints the install command — it never
  runs one itself. Safe to rerun: once everything recommended is already
  installed, it reports that Aidex is already configured and makes no
  further changes. Deliberately not `npx aidex init` — that unscoped npm
  name belongs to an unrelated package.

## [1.1.0] - 2026-08-22

Aidex 1.1.0 = Gateway 1.1 + AI Control Center — two workstreams built
together on the unchanged, frozen `@aidex/core` kernel. Every change below
is additive; no existing public API was removed or given a newly-required
parameter (`Prompt.content` widens from `string` to `string | readonly ContentPart[]` —
existing `string` values remain valid).

### Added — Gateway 1.1

- `@aidex/core`: a provider-agnostic multimodal content model —
  `ContentPart`/`ContentSource` types and `normalizeContent()`. `Prompt.content`
  now also accepts `readonly ContentPart[]`; `ProviderResponse` gained
  optional `structuredContent`/`toolCalls` fields.
- `@aidex/providers`: real multimodal image/PDF request mapping for Gemini,
  OpenAI, and Claude.
- `@aidex/providers`: a one-round-trip, caller-driven function-calling
  contract (`ToolCallingProvider.generateWithTools()`), implemented by
  Gemini, OpenAI, and Claude — declares tools, sends conversation history,
  returns text or `tool_use` content parts. It performs exactly one provider
  call; it never executes a tool itself and never loops — the caller drives
  any further turns.
- `@aidex/providers`: an optional provider health-check contract
  (`HealthCheckableProvider`, `isHealthCheckableProvider`) for providers
  that can report their own health without a full billed call. Not yet
  implemented by Gemini, OpenAI, or Claude, and not yet consulted by
  Gateway routing.
- `@aidex/providers`: explicit `retryable` classification on `ProviderError`.
- `@aidex/catalog`: `ModelCatalog` — a queryable registry of models and
  their declared capabilities (modalities, tool-calling, structured
  output), added alongside the existing `EngineCatalog`.
- `@aidex/gateway` (new package): cross-provider candidate selection
  (`DefaultRoutingPolicy`, capability-aware — including filtering by
  declared structured-output support), retry (`DefaultRetryPolicy`) and
  fallback (`DefaultFallbackPolicy`) execution, and `GatewayExecutor` tying
  them together. Native structured-output *execution* remains available
  only where a provider already implements `generateStructured()` (Gemini);
  OpenAI and Claude do not yet implement it.
- `@aidex/guardrails` (new package): composable input/output validators —
  `SizeLimitGuardrail`, `MimeAllowlistGuardrail`, `SchemaValidatorGuardrail` —
  enforced via `GatewayExecutor.executeWithGuardrails()`.
- `@aidex/observability`: typed routing/attempt/guardrail-denial metadata
  and `ObservabilityBus` support for them. `GatewayExecutor` emits these
  events at runtime; `@aidex/admin` correlates them by `executionId` into
  each `ExecutionRecord` (see the AI Control Center section below).
- `@aidex/connections`: an optional, storage-agnostic `ConnectionStore`
  port (`InMemoryConnectionStore` provided) for applications that want
  persisted connection state.
- `@aidex/ai-control`: an optional, storage-agnostic `FeatureControlStore`
  port (`InMemoryFeatureControlStore` provided) for applications that want
  persisted feature-override state.
- `@aidex/document`: `DocumentOcrEngine`/`DocumentOcrStrategy` — a real
  implementation on top of the new multimodal content model.
- `@aidex/sdk`: `AI.gateway()` / `AIBuilder.gateway()`, exposing Gateway
  execution through the SDK's existing façade.

Not included in this release: AI Control/budget-policy integration in
Gateway routing or execution; health-aware routing (routing does not yet
consult `HealthCheckableProvider`); autonomous/looping tool execution
(`generateWithTools()` is a single round-trip only); native structured-output
execution for OpenAI or Claude.

### Added — AI Control Center

- `@aidex/admin-theme` (new package): the shared design-token foundation
  (light/dark/system) for the Admin UI.
- `@aidex/admin`: `ExecutionRecord` gained optional `routing` and
  `guardrailDenial` fields, derived from the new Gateway/guardrail
  observability events above.
- `@aidex/admin-elements`: a full AI Control Center shell —
  `<aidex-control-center>` — with eight sections (Overview, Executions,
  Routing, Guardrails, Connections, Providers, AI Control, Observability)
  and a shared `<aidex-execution-inspector>` reachable from Overview,
  Executions, Routing, and Guardrails alike.
- `@aidex/admin-react`: the same shell and sections as React components
  (`ControlCenter`, `ExecutionInspector`, `RoutingDetail`,
  `GuardrailActivity`, and more).
- `@aidex/admin-angular` / `@aidex/admin-vue`: verified hosting of the
  `<aidex-control-center>` Web Component inside an Angular/Vue application
  (no native reimplementation).
- Accessibility: mobile-drawer keyboard focus now matches between
  implementations — opening the drawer moves focus to its first nav item,
  Tab/Shift+Tab are contained inside it, and closing it (via Escape,
  backdrop, or selecting a section) restores focus to the trigger. Nested
  heading levels inside the Execution Inspector, and `scope="col"` on every
  Web Components data-table column header, were also corrected.

## [1.0.1] - 2026-08-11

### Changed

- Synchronized every publishable `@aidex/*` package (and the root/private
  `package.json` files) from `1.0.0` onto `1.0.1`. Republished as a lockstep
  version bump after `@aidex/admin-elements@1.0.0` failed to publish
  cleanly and npm permanently blocks reusing an unpublished version number
  for that package name — no code changes, no API changes.

## [1.0.0] - 2026-08-11

### Added

- `@aidex/admin`: `AdminSnapshot` gained `providers` (per-connection
  capability discovery, resolved via `ConnectionManager` +
  `CapableProvider.getCapabilities()`) and `executions` (recent executions
  reduced from `ObservabilityBus` events grouped by `executionId` —
  requested-vs-actual model/provider/routing, duration, tokens, cost,
  success/error code).
- `@aidex/admin`: every mutating `AdminController` command accepts an
  optional trailing `actor` argument and emits an audit-friendly `'admin'`
  observability event (`action`, `actor`, detail) when an `ObservabilityBus`
  is wired.
- `@aidex/admin`: an optional, decoupled persistence port —
  `AdminSnapshotStore` (interface), `MemoryAdminSnapshotStore`,
  `FileAdminSnapshotStore` — for applications that want a persisted/
  last-known-good admin view. `AdminController` itself still owns no state
  (ADR-003 unchanged).
- `@aidex/admin-elements` (new package): a framework-independent Web
  Components UI layer over `@aidex/admin` — seven native Custom Elements
  (`aidex-admin`, `aidex-ai-control`, `aidex-connections`,
  `aidex-providers`, `aidex-health`, `aidex-observability`,
  `aidex-executions`). No React/Angular/Vue/Lit dependency.
- `@aidex/admin-angular`: `AdminService`'s command methods now forward the
  same optional `actor` argument `AdminController` accepts, closing a
  pass-through gap where the Angular adapter silently dropped audit
  attribution that `admin-react`/`admin-vue` already exposed generically.
- Root `.aidex` — a canonical AI-assistant index for the repository
  (purpose, architecture, package map, extension points, "which package
  should I use," and hard constraints).

## [0.3.0-alpha] - 2026-08-08

### Added

- `@aidex/connections` — a standalone package for managing named
  AI-provider connection configurations (identity/config/enabled-state),
  resolved into `Provider` instances via application-registered
  `ProviderFactory` functions. Depends only on `@aidex/core`; lives
  entirely at the application-composition layer, the same relationship
  `@aidex/engines` has with the kernel, consistent with
  `ADR-001`'s one-`Provider`-per-`Aidex`-instance contract.
- `ConnectionManager`'s stored `config` (which may hold secrets) is
  reachable through exactly one method, `resolve()`: `get()`/`list()`
  return a `Connection` type with no `config` field at all, and the
  connection map itself is a true `#`-private class field, not just
  TypeScript `private` — so it can't leak via `console.log`/
  `util.inspect` on the manager instance either.
- `@aidex/providers`: `OpenAIProvider` and `ClaudeProvider`, backed by the
  official `openai` and `@anthropic-ai/sdk` packages respectively — direct
  vendor providers following `GeminiProvider`'s existing three-file
  mapping/errors/provider-class pattern. `OpenAIProvider` supports an
  optional `baseURL` for OpenAI-compatible third-party endpoints.
- `@aidex/providers`: `OpenRouterProvider`, a gateway provider supporting
  specific-model, automatic, free-tier, and fallback-model routing, plus
  upstream provider preferences/failover — see
  [ADR-004](docs/decisions/ADR-004-routing-and-gateway-identity.md).
- `@aidex/providers`: a reusable `RoutingStrategy`/`resolveRouting()`
  concept (`packages/providers/src/routing/`) any future gateway provider
  can adopt without kernel changes.
- `@aidex/providers`: `ProviderResponseMetadata` gained four optional,
  additive fields — `requestedModel`, `actualModel`, `actualProvider`,
  `routingMode` — preserving what an application asked for separately from
  what actually executed. `actualProvider`/`routingMode` are populated only
  by gateway providers (`OpenRouterProvider` today) and only from
  authoritative response data, never inferred.
- `@aidex/providers`: two new capability identifiers, `ModelRouting` and
  `ProviderRouting`, on `ProviderCapability` — additive; every pre-existing
  provider automatically reports `false` for both with no code change.
- `examples/22-connection-manager-providers` — the first real (non-test)
  `ConnectionManager.registerProviderFactory()` usage in the repository,
  wiring `openai`/`claude`/`openrouter` provider types.

### Changed

- Synchronized every publishable `@aidex/*` package (and the root
  `package.json`) from the `0.2.1-alpha`/`0.2.2-alpha` split onto one
  coherent `0.3.0-alpha` release line — this repository uses fixed/lockstep
  versioning (see the `0.2.1-alpha` entry below for the prior precedent).
  This is a feature-capability milestone (provider/gateway/routing
  expansion), not a breaking release: every change above is additive, and
  every existing public API (`Provider`, `AIBuilder`, `ConnectionManager`,
  `AIFeatureControlPlugin`, `GeminiProvider`, `StubProvider`) is unchanged
  and fully backward compatible.

## [0.2.1-alpha] - 2026-08-04

### Changed

- Synchronized every package's version number — root `package.json` had
  drifted to `0.2.1-alpha` while all 22 published packages remained at
  `0.2.0-alpha`. This repo uses fixed/lockstep versioning; all 24
  `package.json` files (22 packages + 2 private apps) now match.
- Rewrote the root README's `## Status` and `## Installation` sections,
  which previously told visitors the project wasn't published to npm and
  pointed them at `git clone` + `file:` dependencies — both false as of
  `0.2.0-alpha`'s actual publish.
- Reworded `@aidex/cli`'s `package.json` description off "the first
  executable application" (it has no `bin` field — it's a
  command-dispatch class, not a terminal executable).
- Replaced the entire `examples/` folder: 8 API-demonstration scripts
  became a 15-example, 9-level learning-path course (Getting Started →
  Providers → Documents → Design → Marketing → Workflow → Plugins →
  Custom Engines → Capstone), plus a `BUILD-YOUR-FIRST-AIDEX-APP.md`
  tutorial and a rewritten `examples/README.md` portal. Every example
  runs with zero setup, falling back to a deterministic demo provider
  without a `GEMINI_API_KEY`.
- Added 5 more examples (`16`-`20`) covering the previously-uncovered
  `@aidex/adapters`, `@aidex/memory`, `@aidex/mcp`, `@aidex/mcp-aidex`,
  and `@aidex/cli` packages.

### Added

- A pnpm-only publish/install guard (`scripts/assert-pnpm.cjs`, wired
  into root `preinstall` and every package's `prepublishOnly` and
  `prepack`) — plain `npm publish`/`npm pack` previously shipped the
  literal, unresolved `"workspace:*"` string into published tarballs
  with no automated guard against it.
- A release CI workflow (`.github/workflows/release.yml`): a
  `pnpm -r publish --dry-run` check plus a version-independent
  `pnpm -r exec -- npm pack --dry-run` packaging check on every PR
  (the former only exercises packages whose version isn't already on
  npm, so the latter unconditionally packs every package regardless of
  its published-version state), and a real `pnpm -r publish` on `v*`
  tag pushes.
- A `LICENSE` file in every one of the 22 published packages (only the
  root `LICENSE` existed before — a standalone unpacked install shipped
  with no license text).
- CommonJS (`require()`) usage examples in the root README and
  `packages/sdk/README.md`, alongside the existing ESM ones — the dual
  ESM/CJS build support shipped in `0.2.0-alpha` had no corresponding
  CJS documentation until now.

## [0.2.0-alpha] - 2026-08-03

### Added

- **`@aidex/providers`** — a provider capability model: `ProviderCapability`,
  `ProviderCapabilities`, `createProviderCapabilities`, and
  `CapableProvider`. Both `StubProvider` and `GeminiProvider` now implement
  `CapableProvider` and expose `getCapabilities()`.

Twenty-one new packages built on top of the frozen `0.1.0-alpha` kernel. The
kernel itself (`packages/core`) is unchanged — every addition below composes
its public contracts rather than modifying them.

### Added — Providers, Strategies, Plugins

- **`@aidex/providers`** — `StubProvider` (deterministic reference
  implementation) and `GeminiProvider` (real `@google/genai` integration:
  request/response mapping, vendor-agnostic error translation —
  `ProviderAuthenticationError`/`ProviderRateLimitError`/
  `ProviderInvalidRequestError`/`ProviderUnavailableError`, abort/timeout
  support, optional `@aidex/observability` wiring for provider/duration/
  tokens/cost/error tracking).
- **`@aidex/strategies`** — `StubStrategy` (reference implementation) and
  `TextGenerationStrategy` (the first production strategy: prompt-in,
  text-out, provider-independent).
- **`@aidex/plugins`** — `StubPlugin`, `LoggerPlugin`, and the Aidex Plugin
  System's `PluginManager`: installs an `ExtendedPlugin` that can register
  Engines, Strategies, Prompts, and Tools in one call, each into its real,
  dedicated registry.

### Added — Engines, Prompts, Tools

- **`@aidex/engines`** — `Engine` contract (`id`/`name`/`description`/
  `version`/`execute(context)`) and `EngineRegistry` (register/discover/
  execute by id).
- **`@aidex/prompts`** — `PromptRegistry` (register, version, look up by id,
  render with `{{variable}}` substitution and validation).
- **`@aidex/tools`** — `ToolRegistry` (register, discover by id or required
  permission, execute with permission validation).

### Added — Workflow, Memory, Observability, Evaluation

- **`@aidex/workflow`** — `Workflow`/`WorkflowExecutor`: sequential
  multi-step execution over a shared context, cancellation via
  `AbortSignal`, and an observability event stream (`onEvent`). Fully
  standalone — no dependency on `@aidex/core`.
- **`@aidex/memory`** — a generic, synchronous key/value store (`Memory`,
  `MemoryStore`). Not AI chat memory, not a vector store. Fully standalone.
- **`@aidex/observability`** — `ExecutionMetrics`, `Timeline`,
  `estimateCost`, `ExecutionLogger`, and `ObservabilityBus` (a unified
  pub/sub event system tracking tokens, cost, duration, provider, engine,
  workflow, errors, and retries).
- **`@aidex/evaluation`** — `Evaluator`: benchmark any `() => Promise<T>`
  unit (quality, tokens, cost, latency, success rate) and compare multiple
  variants (e.g. providers) side by side.

### Added — Developer-facing surfaces

- **`@aidex/sdk`** — the primary developer entry point: `AI` (façade) and
  `AIBuilder` (`new AIBuilder().provider(p).build()`, auto-registering
  `TextGenerationStrategy`). Re-exports `Provider`/`Plugin` from
  `@aidex/core` so applications rarely need to import the kernel package
  directly.
- **`@aidex/adapters`** — `ExpressAdapter` and `NodeAdapter`, thin
  framework-integration wrappers around the SDK. No AI logic.
- **`@aidex/cli`** — `CLI`, a command-dispatch class built on the SDK
  (`text`/`version` commands, extensible via `register()`).
- **`examples/`** — eight short, independent, runnable programs
  demonstrating every package above through public APIs only.

### Added — MCP, Feature Packs, Catalog

- **`@aidex/mcp`** — a reusable Model Context Protocol server foundation:
  transport, and Tool/Resource/Prompt registries. No engine execution, no
  providers, no workflows.
- **`@aidex/mcp-aidex`** — the adapter layer between Aidex Engines and
  `@aidex/mcp` Tools. Any Engine becomes an MCP Tool with zero
  feature-pack-specific code. No protocol implementation, no providers, no
  AI execution.
- **`@aidex/catalog`** — a queryable, pure-metadata registry describing
  every Engine provided by installed Feature Packs (no provider logic, no
  execution logic).
- **`@aidex/document`** — the first Aidex Feature Pack: engine identifiers
  and typed request/response contracts for document intelligence
  (extraction, OCR, translation, summarization, resume analysis, invoice
  extraction, contract review).
- **`@aidex/design`** — an Aidex Feature Pack for creative design generation
  (layouts, brand identity, palettes, typography, posters, flyers, business
  cards, banners, logos, social posts, presentations, mockups, templates).
- **`@aidex/content`** — an Aidex Feature Pack for content generation and
  editing (generate, rewrite, expand, shorten, translate, summarize, tone,
  SEO, blog, email, social, product descriptions, headlines, taglines).
- **`@aidex/marketing`** — an Aidex Feature Pack for campaign planning, SEO,
  social media, email marketing, and marketing analytics.
- **`@aidex/media`** — an Aidex Feature Pack for image, video, and audio
  generation, editing, and transcription.

### Added — Consistency and hardening passes

- A vendor-agnostic `ProviderError` hierarchy and typed errors across
  `@aidex/cli` (`CommandNotFoundError`), `@aidex/sdk` (`MissingProviderError`),
  and `@aidex/strategies` (`InvalidStrategyInputError`) — replacing raw
  `new Error(...)` usage repo-wide with dedicated, `instanceof`-checkable
  classes, consistent with the kernel's own `StrategyNotFoundError`/
  `DuplicateRegistrationError` pattern.
- `packages/core/README.md` — the kernel's own package-level documentation
  (previously missing).
- A full architecture audit and remediation pass: package boundaries,
  public API surface review, dependency graph verification, and
  observability/error-handling consistency.

### Not included

No `OpenAIProvider`/`ClaudeProvider`/`OllamaProvider` yet (only Gemini). No
Provider Manager, provider fallback, or runtime provider switching — a
deliberate, settled kernel design decision (see
[ADR-001](docs/decisions/ADR-001-kernel-philosophy.md)), not a gap.

## [0.1.0-alpha] - 2026-07-25

The Aidex kernel skeleton: a working, tested, provider-agnostic AI orchestration
core with zero business logic and zero AI implementation. This release proves
the architecture — it does not ship any concrete provider, strategy, or plugin.

### Added

- **Public API** — `Aidex` class with exactly four public members:
  `new Aidex(config)`, `use(plugin)`, `registerStrategy(strategy)`,
  `execute(request)`. No other public method exists on `Aidex`, and no other
  export from `@aidex/core` bypasses this surface.
- **Type contracts** (`packages/core/src/types/`) — `Strategy`, `Provider`,
  `Plugin`, `ILogger`, `AidexRequest`, `AidexOptions`, `ExecutionContext`,
  `Prompt`, `ProviderResponse`, `Metadata`, plus `AidexConfig`
  (`kernel/configuration/`). All are exported from `@aidex/core` as type-only
  exports; applications implement `Strategy`/`Provider`/`Plugin` themselves.
- **Five-phase lifecycle** (`boot`, `ready`, `beforeExecute`, `afterExecute`,
  `shutdown`) via a private `Lifecycle` class. `boot` fires before any plugin
  is registered and is therefore never observed by any plugin, from any
  source; only `ready` is observable, and only by `config.plugins`-supplied
  plugins. This ordering is recorded in
  [`docs/decisions/ADR-002-lifecycle-order.md`](docs/decisions/ADR-002-lifecycle-order.md).
  `shutdown` is reserved and not yet emitted by any public method.
- **`StrategyNotFoundError`** and **`DuplicateRegistrationError`** — the
  kernel's only two error types, both exported from `@aidex/core`.
- **Private internals** — `StrategyRegistry` and `PluginRegistry`
  (`kernel/registries/`) and `Lifecycle` (`kernel/lifecycle/`) are never
  exported from the package; `Aidex.ts` is their only consumer.
- **Documentation** — nine architecture papers under
  [`docs/architecture/`](docs/architecture/), a forward-looking, non-committal roadmap
  under [`docs/roadmap/`](docs/roadmap/), and two Architecture Decision
  Records under [`docs/decisions/`](docs/decisions/)
  ([`ADR-001`](docs/decisions/ADR-001-kernel-philosophy.md): Aidex is a kernel,
  not a framework or SDK; [`ADR-002`](docs/decisions/ADR-002-lifecycle-order.md):
  lifecycle initialization order). All nine architecture docs and both ADRs were
  audited against the implemented kernel and corrected where they drifted
  (see the `test(kernel)` history for the audit and remediation).
- **Tooling** — TypeScript (strict, ESM, NodeNext), Vitest, ESLint, all wired
  into `npm run typecheck` / `npm test` / `npm run lint` / `npm run build`.
- **Community and governance files** — `CONTRIBUTING.md`,
  `CODE_OF_CONDUCT.md`, `SECURITY.md`, and a rewritten `README.md`.

### Not included in this release

No AI provider implementation (no Gemini/OpenAI/Claude/Ollama integration).
No concrete strategies. No business logic. No Firebase, no Express, no
Print Platform- or Design Platform-specific code anywhere in `packages/core`. The reserved
folders (`providers/`, `strategies/`, `plugins/`, `builders/`, `validators/`,
`prompts/`, `shared/`, `utils/`) remain empty — see
[`docs/roadmap/roadmap.md`](docs/roadmap/roadmap.md) for what's planned, none
of it scheduled.

### Verification

25/25 tests passing. Clean `typecheck`, `lint`, and `build`. Public export
surface independently verified as exactly the 14 names listed above, plus
`Aidex`, `StrategyNotFoundError`, and `DuplicateRegistrationError` — nothing
else reachable from `@aidex/core`.

## [0.0.1] - 2026-07-24

### Added

- Initial repository scaffold: workspace structure, TypeScript configuration, and empty kernel module folders.
## [1.3.0] - 2026-12-23

- Added server-only deterministic capability runtime primitives with authorized path checks, trusted argument-array execution, timeout, cancellation, and bounded output.
- Added server media inspection entry points for FFprobe and explicitly configured Khronos glTF/GLB validation.
- Added permission-preserving Tool-to-MCP adaptation and deterministic capability execution records.
- Added portable Aidex developer skills and release-readiness documentation.
