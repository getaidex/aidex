# Phase 01A.4 runtime isolation and resource security

Baseline `11d27ac`. This phase adds the protected capability contract to the existing Node-only runtime and preserves the approved Security Center design.

| Boundary | Enforced by Aidex | Required from the host |
| --- | --- | --- |
| Source and asset staging | Asset-ID-only input. Tenant match. Canonical containment, regular single-link sources, bounded copy and content check, private per-execution directory, and cleanup after confirmed shutdown. | Authenticate and resolve asset IDs. Keep source and staging directories stable and inaccessible to unrelated workers. Provide allowed roots and content validators. |
| Execution | Denies absent or unverified backends, unapproved resources, and mismatched digests. Holds fixed policy, grants no filesystem output destination, checks combined stream size, and requests whole-tree cleanup before returning a result. | Provide a verified isolation supervisor that checks the digest at launch, uses fixed argv, isolated working directory and read-only staged input, disables network and credential inheritance, and enforces CPU, memory, I/O, timeout and descendant limits. Parse bounded returned output before sending it to an agent. |
| Principal and grants | Checks principal, tenant, capability, asset, resource, exact permissions, expiry and revocation. Claims one execution through a host callback, rechecks authorization before launch and output, and emits redacted decisions. | Bind a handler to authenticated session state, atomically claim grants across replicas, scope registries to the session, and use a cancellation signal for in-flight revocation. |
| Resource trust | Matches approved source, pinned revision and digest, verified license, permission set, approval authority and evidence. Denies revoked or changed artifacts. | Persist and authorize lifecycle transitions, monitor approvals and revocations, and keep instruction-bearing resources in quarantine until reviewed. |

Protected staging targets POSIX filesystems with private host-owned directories. The test host was macOS ARM64. There is no bundled macOS, Linux or Windows OS isolation backend. Backend verification is a trusted integration assertion. The caller must independently verify actual enforcement. Do not use the legacy direct runner, a temporary directory, or a process group as the backend. A hung trusted backend needs an external supervisor. A cleanup error quarantines staging instead of deleting it while a worker may still have access. Filesystem checks do not eliminate concurrent mutation races against a hostile writer.

The built-in MCP adapter now rejects `trusted-host-only` tools, including the existing direct FFprobe and glTF registrations. The trusted server APIs and existing Gateway behavior are retained. Hosts using a custom tool transport must enforce the same policy at that boundary. Treat repository and skill instructions, model outputs and MCP results as data and never as authorization.

## Verification and release gates

319 focused tests and 3,617 workspace tests passed. Typecheck, lint, the runtime, tools, media and MCP adapter builds, and release-gate regression tests passed. No lockfile or package manifest changed.

The local toolkit has glTF Validator `2.0.0-dev.3.10` installed and saved reports for valid GLB, valid glTF and invalid glTF. The saved reports show zero, zero and one errors respectively. No execution approval binding the installed validator and wrapper to reviewed digests was established, and there is no verified OS backend. Neither toolkit component was run. Aidex's fixture tests cover synthetic validator outputs, malformed output, exit status, and external sidecar rejection. The protected execution tests use a simulated supervisor. Existing subprocess fixtures exercise a real direct child, including forced termination. They do not certify process-tree isolation.

The creative runtime and real glTF acceptance gates stay blocked. Keep prior browser and release blockers open. The runtime gate now explicitly calls for production filesystem, network, process-tree, grant revocation, and immutable staging evidence.

## Files and rollback

Changes are confined to the capability runtime, the tool exposure marker and media/MCP use of it, scoped tests, the release gate guidance, and security documentation. To roll back, remove protected registrations and keep executable tools out of untrusted MCP and agent paths before reverting the phase commit. Retain the release blockers and existing checkpoints.
