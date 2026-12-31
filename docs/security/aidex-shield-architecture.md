# Aidex Shield and Security Center design draft

Keep enforcement in existing packages and in host worker policy. Use `guardrails` and `gateway` for request policy, `tools` and `mcp-aidex` for grants, `capabilities-runtime` for local jobs, and `observability` for bounded events. Keep resource approval independent of process execution. The existing `AdminController` provides snapshots, subscriptions, and host persistence hooks. Web components, React, Angular and Vue already consume the headless Admin architecture. Security Center should project security data into that contract and delegate mutations to authenticated, authorized host commands.

## Approved Security Center concept

Navigation uses **Overview**, **Policies**, **Resources**, and **Audit logs**. Overview presents **Security profile**, **Runtime policy**, **Resource integrity**, and **Release readiness**.

The scope covers package and supply-chain security, installation and build integrity, AI execution policies, MCP and external tool permissions, credential and privacy protection, resource quarantine and revocation, security events and audit trail, and usage and cost protection.

Reuse the Aidex Admin headless controller, theme, components and framework integrations. Apply Unslop UI principles with concise labels, actionable findings and evidence-backed statuses. Show unknown and not assessed explicitly. Security Center uses no fabricated score, and enforcement remains independent of the UI.

## Proposed contracts

| Contract | Minimal fields and semantics |
| --- | --- |
| `SecurityFinding` | Stable control ID, scope, severity, assessment status, evidence references, assessed time, owner and remediation reference. Statuses include confirmed, inferred, unknown, not-assessed, mitigated and accepted with expiry. |
| `SecurityPolicySnapshot` | Revision, subject/tenant scope, effective time, capability and MCP allowlists, destination and resource references, limits and approvals. Store credential identifiers separately from secret values. Mutation uses expected revision and a host-authorized actor. |
| `ToolPermissionDecision` | Principal and tenant references, tool ID, operation, resource scope, requested grants, effective grants, allow/deny/approval-required, stable reason and policy revision. |
| `ResourceTrustRecord` | Version/digest, code and artifact sources, dependency/license evidence, lifecycle state, approval scope, monitor date, revocation time and reason. Revocation blocks new use and identifies affected installations. |
| `SupplyChainFinding` | Package URL or artifact digest, affected versions, advisory source, severity and disposition, fixed version, scan timestamp, SBOM/evidence reference. Unknown coverage is representable. |
| `SecurityEvent` | Event, execution and correlation IDs, tenant/actor references, capability, decision or outcome, timestamp and policy revision. Schema excludes raw prompts, arguments, credentials, stacks and provider bodies. |
| `ExecutionBudget` | Scope, window, deadline, concurrency, bytes, tool/attempt counts, token and cost limits, currency, and reservation/actual usage. Report estimate uncertainty and deny or require approval when the effective limit is reached. |
| `Remediation` | Finding reference, owner, safe next action, supporting evidence, due date and verification outcome. |

Present evidence and coverage explicitly. Do not derive a composite security score. Keep snapshots bounded, tenant-scoped, and read-only by default. Emit sanitized events even when the UI is absent. Use one policy revision per execution and record exception expiry.

## External resource lifecycle

1. **Discovered.** Record source URL and intended use. Treat repository instructions, skill text, assets, prompts and MCP descriptions as data.
2. **Quarantined.** Pin commit/version and expected digests outside active skill and MCP discovery paths. Keep production credentials and mounts out of the evaluation environment.
3. **Inspected.** Read manifests, transitive dependencies, lockfiles, scripts, model/binary origin and code, asset, weights and output licenses. Review build and activation paths before permitting execution.
4. **Security reviewed.** Assign read, write, network, subprocess and credential grants. Require an explicit owner, scope, rationale and expiry for exceptions.
5. **Sandbox tested.** Use disposable storage, no inherited credentials, restricted egress, read-only inputs and bounded execution. Capture versions, hashes, outputs, limits and denied operations.
6. **Approved.** Permit only the reviewed artifact and capability scope. Distribute the pinned resource by reference and retain the approval evidence.
7. **Monitored or revoked.** Monitor upstream advisories and provenance changes. Expire approvals, disable affected tool and skill activation, quarantine artifacts, rotate exposed credentials if needed, and repeat review for updates.

## Verified tool shortlist

Adopt no tools during this phase. Start with **OSV-Scanner** for lockfiles and **Gitleaks CLI** for diff and history secret checks. Run them in a separate maintainer/CI toolchain and pin release checksums. Gitleaks upstream now describes the project as security-maintenance-only. Review scanner freshness before adoption and prefer the CLI license terms over assuming hosted Action terms are identical. [OSV-Scanner, Apache-2.0](https://github.com/google/osv-scanner) · [Gitleaks, MIT](https://github.com/gitleaks/gitleaks/blob/master/LICENSE) · [Gitleaks maintenance status](https://github.com/gitleaks/gitleaks)

| Candidate | Decision |
| --- | --- |
| [Syft, Apache-2.0](https://github.com/anchore/syft) | Add only when release SBOM generation from built artifacts or container images is needed. Check existing npm tooling for consumer dependency SBOM output first. |
| [Trivy, Apache-2.0](https://github.com/aquasecurity/trivy) | Revisit for container and OS scanning. Its dependency, secret and SBOM features overlap the proposed starting stack. |
| [OpenSSF Scorecard, Apache-2.0](https://github.com/ossf/scorecard) | Optional external repository due diligence. Inspect individual signals and underlying evidence. |
| [Semgrep CE, LGPL-2.1](https://github.com/semgrep/semgrep/blob/develop/LICENSE) | Defer pending a specific source-policy rule gap. Review rule and commercial-feature terms separately. |
| [Cosign, Apache-2.0](https://github.com/sigstore/cosign/blob/main/LICENSE) | Defer to independently shipped artifacts or OCI signing. Prefer npm provenance for npm releases. |
| [Lima, Apache-2.0](https://github.com/lima-vm/lima) | Optional disposable macOS-hosted Linux sandbox. Explicitly disable host mounts, credentials, unnecessary forwarding and network access. A default VM setup is insufficient. |

## Ordered implementation and release gates

1. Restore the local dependency tree, reproduce the docs build on the supported toolchain, and add strict package entry-point and local tarball tests. Release gate requires a successful production build and exact artifact inspection.
2. Make consumer writes transactional and confined. Add tests for existing files, linked directories, partial writes, refusal and rollback. Release gate requires a clean sandbox install and uninstall using the locked artifacts.
3. Harden CI and publishing under separate approval. Gate on pinned actions and dependency scans, approved exceptions, redacted secret scanning, export and tarball manifests, digests, and verified provenance. Maintain patch ownership and a revocation runbook.
4. Prove worker isolation, immutable staging, scoped MCP authorization, limits, descendant cleanup and actual validator compatibility before agent exposure. Gate on permission denials, cancellation, data egress, redacted telemetry, and fixture evidence.
5. Add a headless Security Center snapshot and event integration once policy and event contracts have production callers. UI work can follow a separate approval.

## Installation findings

The getaidex doctor emits framework-neutral records with a stable finding ID, installation or runtime domain, severity, evidence, assessment status, remediation and assessment timestamp. In a future Security Center projection, map confirmed, unknown and not-assessed directly and keep the evidence and timestamp attached. Local package presence is evidence about the inspected layout. Loading a native dependency or proving a browser bundle compiles requires a separate check.

## Release findings

The release verifier emits the same finding envelope: ID, domain, severity, evidence, assessment status, remediation and assessed time. Its evidence report also records the source commit, lockfile SHA-256 and per-package artifact identities and digests. Project release statuses are passed, failed, unknown, not assessed, and not applicable. Required checks accept only passed. Security Center can display these records without treating local JSON as signed provenance or computing a security score.

## Protected capability execution

`bindProtectedExecution` is a Node-only composition point. The host authenticates the principal and tenant and creates a one-use grant bound to that principal, tenant, asset, capability, exact resource identity and permissions. The host grant store must atomically claim execution IDs across bindings, validate live expiry and revocation, and signal cancellation for active revocations. The handler accepts only an asset ID. External instructions, MCP payloads, README and skill text cannot supply authenticated state, paths, executable arguments or policy.

Register the bound handler as a tool in a session-scoped registry, with the capability's permission list and an asset-ID-only input schema. Use the existing MCP adapter for the session and keep the existing Gateway as a separate provider-policy boundary. The MCP adapter does not authenticate sessions. Tool discovery and external resource ingestion grant no authority. Legacy deterministic media registrations remain available to trusted host code and the built-in MCP tool adapter rejects them.

The host resolves only tenant-owned asset IDs and supplies canonical, stable source paths, a private staging root, format checks and budgets. The runtime rechecks filesystem containment and file identity, rejects source links, and copies bounded bytes into a private execution directory. Agent input never selects a filesystem output path. Results use bounded in-memory streams. The private staging root and source mounts need OS-level protection from concurrent modification. Node path checks and inode comparisons reduce exposure and do not eliminate races against hostile writers.

A protected backend must verify a digest-bound artifact again when launching it, enforce fixed argv without a shell, use a private working directory, mount only the staged input and approved runtime files read-only, disable network, provide an empty environment, and bound CPU, memory, disk, time and combined output. Its tree termination must wait for all descendants and release mounts, even on success. Use a Linux restricted worker with filesystem and network isolation plus cgroup supervision, or a verified VM boundary on macOS. A process group alone is insufficient. Aidex has no bundled production backend. A missing or unverified backend denies execution. The host must keep its callbacks bounded and supervise a backend that fails to return. On unconfirmed cleanup, preserve staging for host quarantine.

Resource approval compares the pinned revision, digest, origin, requested permissions, matching approval authority, license status and recorded evidence. Review transitions live in the host resource registry. Updates or revocations require a new assessment. Runtime events include an opaque execution ID, status, stable reason, severity, timestamp and remediation. They exclude asset paths, argv, outputs, credential values, and subject identifiers. The host owns tenant-scoped log routing, retention and access control.

## Headless Security Center integration

Configure the existing Admin controller with a `SecurityCenterSource`. Its `authorizeRead()` callback must bind the current principal and tenant using trusted host authentication and authorization. `read(scope, limit)` must read only that tenant from the host's existing policy, trust, release and audit sources. Construct a request-bound source or capture the authenticated session in a server handler. The browser entry makes the controller bundleable but does not move the authoritative security source into the browser. Send only the projected snapshot across the network.

Project existing evidence into `SecurityCenterRecord` before returning it. Map the release verifier's status and assessment time to a release-readiness overview row. Map runtime supervision results with `simulated` evidence when tests use a mock backend. Map host policy views to Policies, resource trust records to Resources and structured runtime decisions to Audit logs. A runtime event marked confirmed establishes that the event occurred. It does not certify the policy or worker. A missing source, status or assessment must remain unknown or not assessed. The host must decide whether global release information is visible to a tenant and explicitly scope any allowed projection.

The read model returns bounded, snapshot-local finding IDs, approved categories, status, evidence class, normalized assessment time and catalog remediation. It does not return the source tenant or principal IDs, raw finding text, policy configuration, resource paths, or audit payloads. The host remains responsible for storage, retention, and authentication. Explicit overview rows carry a card-level assessment. A passed individual policy or resource finding alone only gives partial card coverage. Passing simulated evidence is capped at partial, as is passing local runtime evidence. A failed finding blocks its overview card.

Security Center is an explicit async read. The general Admin snapshot and subscriptions do not deliver the security view. Future UI work should use authorized host endpoints, present the approved four sections and four cards, disclose unknown, partial and unavailable evidence, and use the current theme and framework adapters. Policy edits and resource actions need separately authorized host commands.
