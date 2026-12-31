# Phase 01A.3 supply-chain and release security

Baseline `ca12bf7`. Phase 01A.3 changes CI configuration, artifact verification, and release documentation. It preserves the existing consumer CLI and Security Center design.

## Controls

- CI and PR release verification have read-only repository access. Checkout credentials are not persisted. Direct action invocations use reviewed commit SHAs, dependency caching is disabled, and release verification has no registry secret, npm write step, tag trigger, or OIDC grant. Pages build has read access and deployment authority is restricted to the deploy job that consumes the build artifact. The pinned upstream Pages upload composite still references a mutable nested upload action. That transitive dependency is open for review.
- Frozen pnpm installs and the existing build-script allowlist remain the native package-manager controls. Manual release verification uses pnpm 11.18.0 and runs the actual frozen install as an evidence check. A successful install is not advisory or malware clearance. Keep the lockfile and lifecycle policy under review, evaluate frozen-install registry metadata failures rather than bypassing the check, and require owner-reviewed and expiring exceptions. [pnpm supply-chain security](https://pnpm.io/supply-chain-security)
- Actual pnpm-packed archives are validated in isolated temporary directories. The verifier checks every publishable workspace package, rejects unexpected paths, archive link or special entries, unexpected executables and lifecycle hooks, and known credential markers. It checks license text, public metadata and concrete export targets, checks local dependency protocols, and asserts the media root stays separate from its server surface. The capability runtime now includes the repository MIT license. Marker scanning is limited, and static export inspection does not execute consumer installs or replace real browser bundle checks.
- Evidence includes the commit, lockfile SHA-256, package versions and archive SHA-256s. Reports use the framework-neutral Shield finding envelope. Explicit statuses are `passed`, `disabled`, `failed`, `unknown`, `not-assessed`, and `not-applicable`. Automated gates only accept `passed`. The [2.0.0 release scope](2.0.0-release-scope.md#release-gate) defines the rules for disabled protected execution and for reviewed gates. Reports are local evidence, not signed attestations. A dirty tree cannot pass source traceability. Store the report and the exact archives together. The workflow prints the report in its job log and does not upload a separate artifact bundle in this phase.

## Release procedure and blockers

Use an approved, clean checkout.

1. `node --test scripts/release-security.test.mjs` tests gate behavior.
2. `node scripts/release-security.mjs inspect` inspects packages already built. It records unrun steps as not assessed.
3. `node scripts/release-security.mjs prepare` runs frozen install, typecheck, lint, package build, regression tests, workspace build and version checks. It inspects artifacts and emits evidence even when the gate blocks. Run it from an approved network-enabled environment. The main-branch manual verification workflow runs this command without publishing credentials.
4. `node scripts/release-security.mjs check /path/to/evidence.json /path/to/review.json` rechecks source, required statuses and archive digests. It fails if evidence is missing, unresolved, inconsistent, or artifacts changed. Authorization requires a separate protected release decision. Do not edit evidence into a passing state.

Mandatory open items are strict SDK and Admin browser entry verification, creative worker staging and process-tree supervision, scoped MCP authorization, real glTF validator acceptance before agent exposure, advisory and secret-scan coverage, and protected publishing authorization. A successful workspace production build remains required. The known local docs build failure was not investigated again in this phase. Resolve these items with evidence before changing the gate or reintroducing a publisher.

## Provenance and tool decisions

For a future publisher, npm requires npm CLI 11.5.1 or later and Node 22.14 or later. GitHub-hosted Actions can use a per-package trusted publisher bound to the repository, workflow filename and optional protected environment with the minimum allowed actions. Keep `id-token: write` in the future protected publishing job only. It should consume the exact reviewed archives, verify source and digests, avoid rebuilding with release privileges, and confirm npm provenance and registry integrity after publishing. Public-source and public-package eligibility must be verified for automatic provenance. No registry or repository settings were changed. [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/)

For SBOMs, first assess the installed npm CLI's SPDX or CycloneDX output against a locked consumer dependency tree. Distinguish a dependency SBOM from the shipped file manifest and attach each to the matching artifact digest. Do not substitute the workspace's development dependency graph for an individual consumer package. [npm SBOM](https://docs.npmjs.com/cli/v11/commands/npm-sbom)

| Candidate | Decision |
| --- | --- |
| OSV-Scanner 2.8.1, Apache-2.0 | Proposed first complementary advisory check, subject to approval. Verify pnpm lockfile coverage, pin and verify a release binary, and use controlled advisory database access. [Source](https://github.com/google/osv-scanner) · [Release](https://github.com/google/osv-scanner/releases/tag/v2.8.1) |
| Gitleaks CLI 8.30.1, MIT | Proposed complementary history and artifact secret scan, with redacted output. Upstream describes its future releases as security maintenance only. Review scanner freshness and CLI terms before approval. [Source](https://github.com/gitleaks/gitleaks) · [Release](https://github.com/gitleaks/gitleaks/releases/tag/v8.30.1) |
| Scorecard 5.7.0, Apache-2.0 | Optional upstream due diligence. Existing repository checks cover the immediate policy needs. Do not surface an aggregate security score. [Source](https://github.com/ossf/scorecard) · [Release](https://github.com/ossf/scorecard/releases/tag/v5.7.0) |
| Syft 1.58.0, Apache-2.0 | Defer until native npm SBOM output is insufficient or cross-ecosystem artifact inventory is needed. [Source](https://github.com/anchore/syft) · [Release](https://github.com/anchore/syft/releases/tag/v1.58.0) |
| Cosign 3.1.7, Apache-2.0 | Defer for OCI or separately distributed artifacts. Prefer npm's provenance for npm packages. [Source](https://github.com/sigstore/cosign) · [Release](https://github.com/sigstore/cosign/releases/tag/v3.1.7) |

No candidate was installed or enabled. Manage updates by reviewing action and dependency changes in PRs together with lockfile, lifecycle and release evidence. See the [security policy](../../SECURITY.md) for reporting and revocation.

## Verification and rollback

- Three focused release security tests and 3,601 workspace tests passed. Typecheck, lint, version synchronization, and all 34 package builds passed.
- Actual inspection of 34 npm-compatible archives passed. Rechecking the inspection-only evidence exited 1 because required build, policy and release evidence remained outstanding. Fixture tests also rejected unexpected files, marker matches, missing exports, unexpected hooks and executables, and changed archive bytes.
- The CI, release verification and Pages workflow files parsed locally as YAML. No remote workflow was run. No fresh local frozen install, advisory scanner or Angular production build was run in this phase. No packages were published.

For rollback, revert this phase as a unit, retaining a separate block on tag-based publishing until a safe replacement is approved. The prior workflow can publish using its registry token, so do not restore that trigger on a live branch without first addressing release authorization.

Phase 01A.4 introduces a fail-closed protected execution contract. The creative host gate still requires evidence from a production OS isolation backend and host grant store. Simulated cancellation and cleanup tests cannot clear it. The real glTF validator gate remains independent.

Phase 01A.5 moves the SDK and Admin browser items from historical blockers to required strict bundle checks against rebuilt package entry points. The Admin check targets `@aidex/admin/browser` and all four frontend integrations. The legacy Admin root still includes Node file persistence.
