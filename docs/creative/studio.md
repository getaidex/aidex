# Creative Engine and Shared Content Studio

## Reuse and boundaries

The browser-safe `SharedContentStudio` in `@aidex/media` resolves recipe metadata against a digest-verified `ResourceCatalog`. The Node-only `CreativeEngine` in `@aidex/media/server` composes approved protected operations with existing `Workflow` and `WorkflowExecutor`. It keeps artifact IDs and digests, verifies the staged input bytes against the declared artifact digest, asks the host to verify the output artifact, and records recipe, catalog, resource and input provenance. It emits existing workflow lifecycle events without raw errors. Cancellation waits for the protected runner and its cleanup contract rather than racing the worker.

- **Content, Design and Media:** Existing feature packs remain available through the SDK. Prefer Content repurpose/product-launch workflows for approved brief/copy work, Design brand-kit for approved brand work, and Media image/video/audio workflows for approved provider tasks. These are host-selected provider workflows. The protected deterministic path does not activate providers or replace those workflows.
- **Tools, Shield and guardrails:** Existing host policy resolves tenants, grants, exact artifact approval, staging, executable isolation, report validation and audit. The engine binds to protected execution and cannot use the legacy direct-process media helpers for a recipe. Artifact shape and staged digest checks are structural. Provider guardrails remain at their existing gateway boundary. Visual acceptance remains a separate review.
- **Observability, MCP, Admin and CLI:** The workflow event callback can feed an existing host observability bus. Headless Admin can read host-assessed findings. No new registry, event store, control UI or MCP registration is created. The repository context CLI is read-only. A later host may expose an appropriately authorized workflow through the existing Tools/MCP path, after runtime acceptance.

## Recipe format and status

[recipes.jsonl](recipes.jsonl) holds 19 reusable recipe cards with artifact slots, ordered steps, capabilities, catalog IDs, compatibility, environment notes, structural/visual gates, performance limits and evidence pointers. A step's resource ID must advertise the stated capability. An artifact reference consists of an opaque asset ID, artifact kind, and SHA-256. The host owns repository paths, output storage and verification. Each compiled workflow step consumes one named artifact and emits one named artifact. Reviews are explicitly manual.

The planner checks source and runtime evidence, revisions, compatibility, zero-fee commercial suitability and catalog disposition. Rejected, quarantined and reference-only records cannot be selected for a protected step. Missing or stale evidence keeps a plan advisory. The catalog is not an approval source. Even a plan marked `host-preflight-required` has to pass host binding and the existing Shield checks. All production recipe cards are advisory in this phase. Historical labels refer to evidence in the toolkit concerning prior fixtures; experimental and advisory labels are explicit. The executable-path tests use a simulated isolation backend and a validated synthetic fixture only.

VBASE stays quarantined. Real Khronos validator execution and production worker acceptance are unverified. Keep historical rejections and the free-only policy. Any visual references must be verified for the intended use, commercially suitable and free for the workflow. Avoid copying a reference layout or exposing raw materials to an unapproved provider. The [quality gates](quality.md) distinguish structured tests from design judgment and preserve the self-contained Three.js proof methodology.

## Progressive context

Run `node scripts/creative-context.mjs L0` for the index. Then request only what the current task needs:

```sh
node scripts/creative-context.mjs L1 character-authoring
node scripts/creative-context.mjs L2 seated-typing
node scripts/creative-context.mjs L3 seated-typing handcraft
```

L1 lists only matching recipes. L2 returns one production card. L3 returns one resource referenced by that recipe and its evidence pointers. It does not open or execute linked files. The command outputs JSON and reports UTF-8 bytes separately. Generate the matching catalog using `node scripts/creative-catalog-snapshot.mjs` for application use. The generator adds recipe capability links to the existing 156 records outside the npm package; it does not promote their status. The scheduled discovery job keeps using its previous pinned snapshot.
