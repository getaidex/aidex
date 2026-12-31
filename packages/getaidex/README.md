# getaidex

The official Aidex project initializer.

```sh
npx getaidex init
```

To also install the bundled official Aidex developer skills into the current
project, use `npx getaidex init --skills`. Skill installation is project-local,
requires explicit confirmation, and preserves conflicting user-authored files.

The bundled skills include `aidex-creative-studio`, which explains how to find, plan and run the recipes shipped in `@aidex/media`.

Run from the root of a frontend project, `getaidex init` detects which
framework you're using, recommends the matching Aidex Admin integration
package, and shows you exactly what would change in `package.json` before
touching anything. Nothing is installed or written until you explicitly
confirm.

`getaidex` is deliberately an unscoped package name, distinct from every
`@aidex/*` package in this monorepo — it's a one-off `npx` tool, not a
dependency your project installs.

## Why not `npx aidex init`?

The unscoped npm name `aidex` already belongs to an unrelated package.
`getaidex` (matching the `github.com/getaidex` organization) is the
initializer's real, permanent name — the only supported command is
`npx getaidex init`.

## Quick start

```sh
npx getaidex init
```

The flow is always the same:

```
Detect → Recommend → Preview → Confirm → Update package.json → Show install command
```

1. **Detect** — reads `package.json` in the current directory and checks
   its `dependencies`/`devDependencies`/`peerDependencies` for a known
   frontend framework.
2. **Recommend** — maps the detected framework to the matching
   `@aidex/admin-*` package(s), explaining why each is recommended.
3. **Preview** — prints the exact dependency lines that would be added.
   Nothing is written yet.
4. **Confirm** — asks `Apply these changes? [y/N]`. Only an explicit `y`
   or `yes` proceeds.
5. **Update `package.json`** — adds the recommended packages to
   `dependencies`, preserving every other field, value, and key order
   exactly as they were.
6. **Show install command** — detects your package manager from its
   lockfile and prints the command to run. `getaidex` never runs it for
   you.

Installing the added dependencies is intentionally left to you — running
`npm`/`pnpm`/`yarn`/`bun` on your behalf is not something this tool does.

## Supported frameworks

| Detected | Recommends |
|---|---|
| React (`react` in any dependency section) | `@aidex/admin-react` + `@aidex/admin-theme` |
| Angular (`@angular/core`) | `@aidex/admin-angular` + `@aidex/admin-theme` |
| Vue (`vue`) | `@aidex/admin-vue` + `@aidex/admin-theme` |
| Web Components (`lit`, `lit-element`, or `lit-html`) | `@aidex/admin-elements` + `@aidex/admin-theme` |

Detection reads `package.json` only — no source files, no AST parsing.
React's signal is `react` itself; `react-dom`, if present, is reported
alongside it but isn't required on its own. Web Components detection looks
specifically for a Lit package — a project with no recognized framework
signal at all is reported as **unknown**, never guessed as Web Components
just because nothing else matched.

`@aidex/admin` is the framework-agnostic base every adapter above already
depends on — installing any one of `admin-react`/`admin-angular`/
`admin-vue`/`admin-elements` pulls it in automatically, so `getaidex`
never recommends installing it directly.

Two more outcomes are handled explicitly, never as a crash:

- **No `package.json` found** — `getaidex init` reports the path it
  checked and exits cleanly.
- **`package.json` exists but isn't valid JSON** — the parse error is
  shown, along with the path.

## Example

Run in a React project with `react` and `react-dom` already installed:

```
$ npx getaidex init
Aidex Project Setup

✓ React detected
  Found react ^19.1.0 in dependencies
  Found react-dom ^19.1.0 in dependencies

Recommended Aidex integration:

  @aidex/admin-react
  Detected via react (dependencies), react-dom (dependencies). @aidex/admin-react provides useAdmin() and the AI Control Center components (Overview, RecentExecutions, RoutingDetail, GuardrailActivity, and more) for React.

  @aidex/admin-theme
  @aidex/admin-theme supplies the CSS design tokens the AI Control Center components render with.

@aidex/admin-react already depends on @aidex/admin — it installs automatically and does not need to be added separately.

Proposed package.json changes:

  + "@aidex/admin-react": "^1.1.0"
  + "@aidex/admin-theme": "^1.1.0"

Apply these changes? [y/N] y

Updated package.json:

  + "@aidex/admin-react": "^1.1.0"
  + "@aidex/admin-theme": "^1.1.0"

Run the following to install:

  pnpm install
```

Running `getaidex init` again afterward detects that both packages are
already installed and reports:

```
✓ Aidex is already configured for this project.
No changes required.
```

## Safety

- **Default is no.** Pressing Enter, typing anything other than an
  explicit `y`/`yes`, or pressing Ctrl+C during the prompt all decline —
  `package.json` is left byte-for-byte unchanged.
- **Nothing is written before confirmation.** Detection and the preview
  are both read-only.
- **No package manager is ever executed.** `getaidex` never shells out to
  `npm`, `pnpm`, `yarn`, or `bun` — it only prints the command you'd run.
- **Only genuinely new dependencies are added.** A package already present
  in any dependency section is left untouched, never duplicated or
  downgraded.
- **Existing `package.json` content is preserved.** Every other key,
  value, and the original key order survive the update unchanged; only
  the recommended package names are appended to `dependencies`.
- **Safe to rerun.** Once everything recommended is already installed,
  `getaidex init` reports that Aidex is already configured and makes no
  further changes.

## Package manager detection

`getaidex init` looks for a lockfile in the project root to decide which
install command to print:

| Lockfile | Command printed |
|---|---|
| `pnpm-lock.yaml` | `pnpm install` |
| `package-lock.json` | `npm install` |
| `yarn.lock` | `yarn install` |
| `bun.lockb` | `bun install` |

If none of these are found, a generic instruction is printed instead of
guessing. In every case, the command is printed only — never executed.

## Requirements

```
Node >=20.19.0
```

## Development

This package lives in the [Aidex monorepo](https://github.com/getaidex/aidex)
alongside every `@aidex/*` package, but is published to npm under its own
unscoped name, `getaidex`.

### Preview, diagnostics, and rollback

Run `npx getaidex@<reviewed-version> init --dry-run` to preview the manifest additions. Add `--skills` to list the bundled skill targets. In a non-interactive shell, confirmation defaults to decline, including when input is piped. A normal interactive run prompts separately for manifest changes and bundled skills.

Run `getaidex doctor` for local environment guidance or `getaidex doctor --json` for structured findings. On macOS, it checks the running architecture and available Rosetta status and looks for common native package variants. A missing package finding is inconclusive in layouts it cannot inspect. It does not load project dependencies or run a browser build. If the installed variants and Node architecture disagree, preserve the existing tree and recover the locked dependencies with your approved package manager under the intended architecture.

To roll back manifest changes, review the diff and restore the affected entries through version control. The CLI prints the install command and leaves execution to you. `getaidex skills uninstall` requires confirmation and removes only unchanged bundled skills recorded at the current bundled version in the installer lock. It preserves edited and untracked files. An empty lock or skill directory can be reviewed and removed manually.

## Plan a project offline

Run `getaidex blueprint --help` to plan a new project, analyze an existing project, reuse a saved blueprint, or review an agent proposal. Blueprint commands use a caller-supplied reviewed catalog and its independently trusted SHA-256. They run separately from `init`.

```sh
getaidex blueprint new --requirements requirements.json --catalog reviewed.json \
  --digest "$EXPECTED_SHA256" --as-of 2026-12-30T12:00:00.000Z --dry-run
```

The requirements JSON accepts `name`, a free-text `description`, and optional arrays `users`, `objectives`, `capabilities`, `frontend`, `backend`, `languages`, `databases`, `storage`, `platforms`, `runtimes`, `deployment`, `resourceConstraints`, and `licensingConstraints`. Technologies are free text. Capability IDs are explicit catalog identifiers such as `printable-solids`. A capability can be an ID string or an object such as `{"id":"printable-solids","integration":"native"}`.

Use `analyze` from the authorized project's directory to add read-only `package.json` framework, runtime and dependency signals. The selected stack remains authoritative. Use `--json` to preview the exact machine record or `--write` to preview and confirm creation of a new private JSON record in `.aidex/blueprints/`. A write requires a terminal and explicit confirmation. Existing files are preserved.

```sh
getaidex blueprint reuse --blueprint "$BLUEPRINT" --catalog reviewed.json --digest "$EXPECTED_SHA256"
getaidex blueprint handover --blueprint "$BLUEPRINT" --catalog reviewed.json --digest "$EXPECTED_SHA256"
getaidex blueprint context --blueprint "$BLUEPRINT" --capability printable-solids --catalog reviewed.json --digest "$EXPECTED_SHA256"
getaidex blueprint review --blueprint "$BLUEPRINT" --proposal proposal.json --catalog reviewed.json --digest "$EXPECTED_SHA256"
```

When a requested capability matches a Creative Studio recipe, the readable plan, `context --capability` and `handover` list it as `library` (runs when your code calls it) or `advisory`, with what it needs and its limits. These come from the installed getaidex release, not from your catalog, and are not stored in the blueprint record. Blueprint commands never run a recipe.

`reuse` verifies the record against the same catalog and renders the readable plan. To adapt the plan to another project, extract its `requirements`, edit the copy, then run `new`. `context` first lists capability IDs, then returns records and advisory recipe references for the selected ID. `handover` produces a self-contained prompt and proposal instructions for the developer to share. Keep these files local if the project description is sensitive.

`review --accept` requires the original saved blueprint in the current project's store and developer confirmation. It creates a separate local decision record. Proposals can describe additional capabilities, alternative catalog resources, dependency or architecture changes, compatibility corrections and security requirements. Local acceptance does not apply recommendations, change the catalog, or approve Shield execution.

Native and protocol integration requests remain unresolved until separately verified. A matching reviewed catalog record is a blueprint-only recommendation. Free-text constraints are carried into the plan for review. The planner does not infer capabilities from prose, independently validate licensing, inspect arbitrary repositories, install dependencies, perform discovery or call AI services.
