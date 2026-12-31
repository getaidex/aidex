# Lightweight discovery runner

Phase 01C.1 adds an opt-in maintainer script over `CatalogFileStore`. It does not create a service, dashboard, workflow, or second registry.

## Local use

Build the existing catalog package and generate a pinned snapshot. Create a private store directory outside the repository and keep its inbox, checkpoint and discovery reports together.

```sh
pnpm --filter @aidex/catalog build
node scripts/creative-catalog-snapshot.mjs > creative-catalog.json
node scripts/discover-resources.mjs run /path/to/private/store creative-catalog.json EXPECTED_SHA256
node scripts/discover-resources.mjs submit /path/to/private/store https://github.com/OWNER/REPO
```

Use the digest printed by the generator after independently reviewing the source checkpoint. Manual submission only records a candidate and never fetches it. Coding-agent proposals still require the existing local developer authorization before the host submits their candidate. Automated intake records `public-metadata` provenance and links to a local, content-addressed report. Existing reviews continue to use the same inbox.

Public GitHub searches work anonymously within applicable limits. Optionally supply a previously authorized GitHub token via `AIDEX_GITHUB_TOKEN` in the maintainer environment. Keep it out of command arguments, schedules, checked-in files and reports. No other host or metadata source is supported in this phase.

## Bounds and evidence

Each invocation makes at most four GET attempts, including retries, with a five-second timeout per request, a one-MiB response cap and up to two 15-result pages per search. A single transient retry is allowed per page and counts against the cap. Rate-limit headers save a cooldown instead of waiting indefinitely. Redirects are refused, response links are ignored, and the runner constructs every request to the fixed GitHub search endpoint. It never fetches submitted URLs, README files, repositories, packages, model weights or artifacts. [GitHub search API](https://docs.github.com/en/rest/search/search) · [GitHub rate limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api)

Ten capability-specific searches rotate through the existing checkpoint. Query hits are retrieval signals. Contextual rules look for a described operation and keep topic-only or ambiguous matches available for evidence review. The runner keeps relevant, evidence-needed, irrelevant, already-reviewed and historically restricted rows in the saved report. Only relevant rows enter the capped shortlist. Exact historical source restrictions and maintainer decisions take precedence.

Priority favors identified capability, potential gaps in present catalog coverage, pushes within 180 days, declared license metadata, then non-forks and canonical URL. Stars do not affect the order. Functional catalog comparisons use specific operation mappings. Domain overlap does not create an alternative. The report records raw return count and unique normalized public repositories separately. Older reports did not record the raw count. The query-plan change restarts rotation while preserving a stored rate-limit cooldown.

Reports record repository ID, owner, description, topics, language, activity timestamps, declared license, stars, fork count, open issues and the matched domains. Exact release and contributor counts, and deprecation, stay unknown because search metadata does not supply them. All retrieved strings remain untrusted. The runner strips controls and redacts the supplied token and recognizable credential patterns. This is limited output hygiene. Treat report text as inert even when it contains instructions. License metadata is not commercial-use clearance; compatibility, vulnerability and runtime evidence remain unassessed. There is no approval or install workflow.

One private-directory lock serializes a local runner, with atomic report and checkpoint writes. A publish interruption may leave the report or part of its inbox intake written; fingerprint deduplication makes resuming safe. If a crash leaves the runner lock behind, first verify no runner is active, then remove the stale lock. Protect the host directory against concurrent untrusted mutation and keep prior evidence according to local retention policy.

## Scheduling and synchronization

A maintainer may opt in to a local daily timer that invokes the same command with an absolute workspace, protected store and reviewed snapshot/digest. Use one timer per store, an authorized network environment and the existing least-privilege host account. Keep terminal output local, review the report and inbox, and change the snapshot pointer only after manual review. No GitHub Actions schedule or remote settings were added. This is a local operating procedure, not an active job.

For future distribution, publish an authenticated index of reviewed snapshot digests through an approved channel; consume it with the existing digest verifier and cache, preserving prior pins for rollback. Candidate intake stays separate. This does not need a new npm release. Initial maintenance estimate is 15–30 minutes for a weekly shortlist review plus occasional query and API-version review; actual review time has not been measured.

## Phase 01C.1 verification and rollback

Baseline `536e786`. Six mocked discovery tests, 51 focused catalog tests, and 3,628 workspace tests passed. Catalog build, typecheck and lint passed. The local manual CLI smoke deduplicated two URL spellings into one pending record. A separate smoke used the actual pinned 156-row snapshot with mocked GitHub metadata and confirmed a historical rejection stayed excluded. No live runner request was made because runner network access had not been authorized. No external resources were installed or executed, and no dependencies, lockfile, project files or remote settings changed.

Roll back by disabling any locally configured timer, then reverting the Phase 01C.1 checkpoint. Keep the catalog, inbox and review reports for audit. The runner only added evidence and pending candidates, so review those records through the existing inbox rather than deleting its manual or agent history. Public release gates remain open.
