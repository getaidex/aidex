# Capability catalog

`@aidex/catalog` adds resource metadata alongside its existing engine and model catalogs. A resource can appear under several capability IDs and can describe any technology stack. Content and media feature packs keep their existing engine metadata and execution contracts. The resource catalog does not register engines, install packages, resolve providers, or authorize runtime use.

## Portable snapshots and offline use

1. Build the catalog package, then run `node scripts/creative-catalog-snapshot.mjs > creative-catalog.json`. The accompanying SHA-256 is printed to stderr. Keep the file and the expected digest together with their source checkpoint.
2. Open the canonical UTF-8 text with `ResourceCatalog.open(text, expectedSha256)`. Schema version 1 rejects unknown fields, unsupported schemas, duplicate resource identities, invalid references and noncanonical bytes. Schema version and catalog content version evolve independently of npm. Record both content version and digest with every blueprint.
3. A Node host can open an existing private directory with `CatalogFileStore.open(directory)` from `@aidex/catalog/server`. Cache a verified snapshot by digest, or load it offline by that digest. The browser-safe root has no filesystem imports. No creative data is packaged in the npm library.

The snapshot generator projects the full indexed inventory from repository documentation without copying the toolkit into npm. Unknown or historical-only evidence stays distinguishable. A dated publisher check in the inventory applies only to the scope recorded there. Runtime evidence defaults to not assessed for generated snapshots. Historical facts remain available through the source references. GitHub origin/repository case, a repository `.git` suffix and trailing slash are normalized for identity; refs and arbitrary non-GitHub path case are preserved. Sources with credentials, query parameters, or fragments must be cleaned before intake.

A SHA-256 detects changes only when its expected value comes from a trusted channel. Publish no remote snapshots yet. A future sync should fetch into quarantine, authenticate a maintainer-approved index through a separately approved mechanism, verify the pinned digest, validate schema, and atomically promote the reviewed pointer to immutable bytes. Keep previous digests for rollback. Never treat accepted snapshot contents as license clearance, Shield authority, or commands.

## Discovery and Shield

`submitCandidate` accepts a URL, optional domain classification via a list, and declared manual, registry-metadata or agent provenance. Empty domains mean all domains. Canonical URLs deduplicate, observations remain distinct, and resubmission preserves the existing review decision. Operator review may mark a record pending, reviewing, deferred or rejected through an authorization callback. There is no approval field. The Node store provides an atomic replace under an exclusive local writer lock. Run it in a host-controlled directory. If a process is interrupted, verify no writer is active before recovering its lock or staging directory. The format does not assume remote or distributed locking.

A catalog disposition only filters recommendations. `shieldRef` is an optional reference to evidence owned by the host's existing Shield store. When applicable, resolve it to the original `ResourceTrustRecord` and use the existing protected runtime's verification, exact artifact identity and permission checks. Catalog data, discovery reviews and local acceptance do not write or substitute for Shield authority.

## Deterministic Project Architect foundation

`planProject` takes a verified catalog, a host-assigned blueprint version, an explicit assessment instant, and structured requirements with optional detected stack/evidence. Existing codebase detection can be supplied by the host from read-only project inspection, including getaidex's frontend signals where relevant. The planner does not infer complex requirements from prose. It selects a stable candidate from the verified catalog, excludes rejected and quarantined entries, paid or unverified candidates, and stale or incompatible evidence. It labels recommendations blueprint-only and leaves requested native or protocol integration unresolved when unverified. Architecture, dependencies, security, implementation notes and reusable recipe references remain declarative.

An untrusted proposal must match the original blueprint version and digest. The validator checks supported change kinds and known resource/recipe references. A host-authorized developer can accept a structured local review record. Acceptance does not apply a change. The host must bind blueprint versions to the current project, authenticate the developer separately from proposal provenance, and review and apply any local changes through its existing authorization path. No executable action, dependency install or global approval is represented.

## Smallest Phase 01C.1 follow-up

Add one opt-in Node script after approval. Keep manual submissions available. Fetch only GitHub/public registry metadata with explicit HTTPS origin policies, bounded pagination and request budgets, rate-limit backoff, retry caps, and a cached last-known-good result. Disable redirects to unapproved origins and validate response sizes. Query all domains by default and narrow only on explicit filters. Record popularity only as optional context.

Feed observations into the existing inbox, normalize duplicates, label unknown fee, output rights, license, dependencies, maintenance or security evidence, and produce a deterministic review diff. Human reviewers decide whether evidence supports publishing a new catalog version. Download no source archives or models automatically. Defer scheduling, remote sync services, dashboards and AI components. Use selective lookup by capability or ID before loading recipes. No token-savings benchmark has been run.

Phase 01C.1 implements the optional GitHub-only intake described in [discovery.md](discovery.md). Public registry discovery, scheduled execution, and remote synchronization remain deferred.

Phase 02C uses these contracts through [`getaidex blueprint`](../../packages/getaidex/README.md#plan-a-project-offline). A consumer supplies the reviewed catalog and expected digest explicitly. Existing project analysis is limited to read-only local manifest signals, and interactive acceptance records a local decision without applying the proposal.
