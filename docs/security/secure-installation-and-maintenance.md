# Secure installation and maintenance draft

## Consumers

Use a trusted registry, inspect the exact Aidex version and its provenance, and review the package manifest before invoking `npx getaidex@<reviewed-version> init`. npm resolves and may execute package code before Aidex can display a confirmation. Run from a clean project checkout as a normal user. Use install-script restrictions supported by your package manager where appropriate and explicitly review any package that needs a build. Install only the required packages and review the resulting lockfile.

The CLI previews a manifest update and prints a package-manager command. Review the diff and run the install manually. Skill installation is opt-in and affects project-local agent discovery. Inspect bundled and existing skills as instruction-bearing code. Avoid running write or uninstall commands against untrusted checkouts or linked project directories. To roll back, restore the reviewed manifest and lockfile from VCS, reinstall the locked dependency set if needed, and remove only unchanged Aidex skill files. Review and remove stale skill metadata separately. No MCP activation or global installation is required for the installer.

Keep provider and MCP credentials server-side and scoped to their recipient and environment. Allowlist outbound recipients, authenticate and authorize shared MCP callers, and keep grants narrow. Set request, tool, concurrency, execution and spend limits. Route untrusted local files through an isolated staged worker with separate permissions and explicit cleanup. Redact application telemetry and enforce tenant isolation in the host.

## Maintainers

Review manifest and lockfile changes together, including build scripts and native modules. Use frozen installs and inspect build allowlist changes. Keep CI build runners free of release credentials. Run dependency and secret checks with pinned tools, review findings against the build and runtime dependency scopes, and record any exception with an owner, rationale and expiry.

Build once from a reviewed commit, inspect exact packed contents and import targets, check source maps and private data, and attach artifact hashes and SBOMs where supported. Keep publish authority in a protected release job. Verify provenance and registry integrity after publication. For a compromised dependency or release, disable affected activation, suspend publication, rotate relevant credentials, identify affected versions and installations, and issue private coordination and a replacement release through the approved procedure.

## Vulnerability reporting

The existing root [security policy](../../SECURITY.md) has the private reporting contact. Its pre-release/support text is stale. Proposed replacement: accept private reports for Aidex packages, build and release workflows, bundled skills and runtime trust boundaries. Ask for affected version or commit, impact, relevant environment and sanitized evidence. Ask reporters to exclude live credentials and keep coordination private. Confirm supported release lines and acknowledgment expectations with maintainers before publishing the replacement policy. Record affected versions, containment and remediation privately, then coordinate public disclosure.

## Consumer installer verification

The CLI confines manifest edits to a regular project file and refuses linked manifest files, linked skill paths, stale previews, and read-only manifests. It publishes each file from a same-directory staging file. New skill files are published exclusively and uninstallation checks local ownership records and the bundled content digest. An interrupted run can leave a staging file or a complete untracked skill. Inspect the diff and review any leftover files before removing them. Run against a project tree controlled by you and keep it stable during the operation. These checks are not an OS sandbox or a transaction spanning the manifest and all skills.

`init --dry-run` and `doctor --json` are read-only. The doctor reports environment evidence and distinguishes unknown coverage from checks that were not assessed. It does not inspect credentials, activate MCP, install resources, install packages, or send telemetry.

For pnpm, use a frozen lockfile for restoration and review build-script allowlists and registry settings separately. pnpm 11 can consult registry metadata for supply-chain policies even with a frozen lockfile. Its release-age and trust rules are install-time controls. Passing them does not establish that all dependencies are vulnerability-free. The CLI preserves npm, Yarn, Bun and pnpm workflows and delegates package installation and trust checks to the selected package manager. [pnpm supply-chain security](https://pnpm.io/supply-chain-security)

## Release verification

The [release security procedure](../release/phase-01a3-release-security.md) separates credential-free build and archive inspection from release authorization. Inspect the actual recorded archive digests before approval. Keep registry credentials out of developer tooling and PR checks. Policy checks and marker scans provide bounded evidence, and advisory and secret scan coverage must be assessed separately.
