# Aidex documentation standard

Applies to the root README, every package README, package metadata and the documentation site.

## Voice and terminology

- Professional, direct technical English. Short sentences, active voice, second person.
- State what a thing does and where it stops. No marketing adjectives, superlatives or "not X, but Y" slogans.
- No enterprise, certification, compliance, security or production-readiness claim without linked evidence.
- No emoji, decorative dividers or repeated feature lists.

| Use | Meaning |
| --- | --- |
| Aidex | The platform. A library the host application runs, not a service |
| Kernel | `@aidex/core` |
| Feature Pack | `content`, `design`, `document`, `marketing`, `media` |
| AI Control Center | The `admin*` UI |
| Aidex Shield | Security boundaries across packages. Not a sandbox or product |
| Specification | Text describing media or design. Never call it a generated asset |

## Capability status

Use exactly these words and say which one applies.

| Status | Meaning |
| --- | --- |
| Supported | Implemented and covered by release checks |
| Executable | A recipe the runner can run |
| Advisory | Guidance only. The runner refuses it |
| Optional | Needs an external tool or service the user provides, with its own cost and terms |
| Experimental | May change without notice |
| Disabled or deferred | Not available. Do not describe it as working |

## Package README structure

In this order. Skip a section only when it does not apply.

1. `# exact-package-name` (first line, the site generator relies on it)
2. One-line description, identical to `description` in `package.json`
3. Links: Documentation, All packages, Changelog, Issues
4. Purpose (only when the description is not enough)
5. When to use it
6. Installation, with peer dependencies
7. Quick start
8. Capabilities
9. Engines (Feature Packs), API overview, Configuration, package-specific sections
10. Compatibility, including the browser or server boundary
11. Security
12. Limitations
13. Related packages
14. License

The root README also keeps the headings `## Why Aidex` and `## Quick Start`, which the site reads.

## API reference

- Level 1 is the package README: installation, quick start, API overview and limitations.
- Level 2 holds detailed contracts. Small packages use an `## API reference` section in the README. Feature Packs use `docs/api/<package>.md`, linked from the README with an absolute URL and shown on the website package page.
- Every export has a purpose. Include a request and result example and typed error handling.

## Version scoping

- Each package README names the version it documents and marks features added in that version.
- Never write that a version is unpublished in a package README: npm keeps the file after release. The website notice comes from `NPM_VERSION`.
- Keep the unversioned command, such as `npx getaidex init`, as the primary one. Pin a version only for reproducibility and verification.

## Headings, code and commands

- One `#` per file, then `##` and `###`. Sentence case. Do not skip levels.
- Fence every block with a language: `ts`, `tsx`, `js`, `html`, `sh`, `text`.
- TypeScript examples must type-check against the packed packages. Prefer `StubProvider` so they run offline.
- Import only public entry points. Never show a real key: read it from `process.env`.
- Lead with `npm install <exact name>`. `npx getaidex init` is the onboarding command. No `$` prompts.
- Document only flags, options and exports that exist.

## Links, badges and images

- Package READMEs use absolute `https` links so they work on npm. The root README may use repository paths.
- At most three badges, on the root README only.
- Use only assets in `brand/`. Every image has alt text. Never make an image the only source of a fact.
- Architecture diagrams are `text` blocks that match real `dependencies`. Say when a diagram is partial.

## Markdown compatibility and accessibility

- Essential content is plain GitHub-flavored Markdown: no HTML, scripts, Mermaid or collapsible sections. The root logo header is the one exception.
- Keep tables to two or three short columns. Link text says where the link goes.

## Security disclosures

Every package states what it trusts, what leaves the process and what it does not protect. Report vulnerabilities as in [SECURITY.md](../SECURITY.md).

## Before merging a documentation change

Type-check the examples against packed archives, check links and anchors, build the site (`pnpm docs:build`) and inspect each archive's README and metadata.
