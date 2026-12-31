# Aidex capability index for coding agents

Aidex supplies a library-first platform for AI applications, deterministic project planning, and creative workflow preparation. Start with the developer's brief and existing stack. Load the applicable row, then retrieve just the recipe or resource evidence the task needs.

| Capability | Entry point and boundary |
| --- | --- |
| Core platform | [Kernel](../packages/core/README.md) and [SDK](../packages/sdk/README.md). Strategies, providers, Gateway, connections, tools, MCP, workflows, prompts, memory, evaluation, adapters and plugins support host-selected integrations. Content, Design, Document, Media and Marketing are optional feature packages. |
| Aidex Shield | [Architecture](security/aidex-shield-architecture.md) and [protected runtime](release/phase-01a4-runtime-isolation.md). Host grants, staging and artifact checks. Production execution still needs independently verified isolation. |
| Security Center | [Headless Admin](../packages/admin/README.md). Read-only tenant-scoped evidence through a host-authorized source. Browser consumers use `@aidex/admin/browser`. |
| AI Control Center | [AI control](../packages/ai-control/README.md) and [Admin](../packages/admin/README.md). Global and per-feature policy with host-owned integration. |
| Observability | [Observability](../packages/observability/README.md). Lifecycle events, timings, redacted telemetry and cost estimates. Host owns retention and access. |
| Capability Catalog | [Catalog guide](creative/catalog.md). Offline reviewed records, capability lookup, evidence and dispositions. |
| Project Architect | [`getaidex blueprint`](../packages/getaidex/README.md#plan-a-project-offline). Deterministic planning from explicit requirements and optional manifest evidence. |
| Blueprint feedback | `getaidex blueprint review` validates version, catalog digest and proposed changes. Explicit acceptance records a local decision only. |
| Discovery Engine | [Maintainer discovery](creative/discovery.md). Bounded metadata intake into a private inbox. |
| Creative Engine | [Studio guide](creative/studio.md). Node-only orchestration for protected, host-bound workflows and artifact provenance. |
| Shared Content Studio | [Studio guide](creative/studio.md). Browser-safe advisory recipe planning over the verified catalog. |
| Progressive context | The commands below locate the relevant part of the 19-recipe inventory. |

## Select context

```sh
node scripts/creative-context.mjs L0
node scripts/creative-context.mjs L1 asset-certification
node scripts/creative-context.mjs L2 character-glb-certification
node scripts/creative-context.mjs L3 character-glb-certification khronos-gltf-validator
```

Use [capabilities.json](creative/capabilities.json) for the 11 creative capability IDs. Read a specific resource row in [resources.jsonl](creative/resources.jsonl) only when L3 or a catalog result points to it. For project requirements, use `getaidex blueprint new` or `analyze` with an independently trusted digest. Use `blueprint context --blueprint FILE --capability ID` with the same catalog and digest for focused project context, and `blueprint handover` for the coding-agent prompt. Send proposed changes through `blueprint review`.

## Before any execution

A blueprint, repository observation, historical report, capability recommendation or simulation grants no authority. Use only the current owner-approved inputs. Protected execution requires host-verified tenant and grant, exact resource revision and artifact digest, verified license scope, checked staged input bytes and a verified isolation supervisor with network and process-tree controls. Record output provenance. Missing evidence, a revoked grant or a quarantined resource blocks execution. Keep retired and rejected paths out of recommendations.
