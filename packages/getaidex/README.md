# getaidex

The Aidex project initializer: detect your framework, preview the change and add the right packages.

[Documentation](https://getaidex.github.io/aidex/packages/getaidex) · [All packages](https://github.com/getaidex/aidex#package-ecosystem) · [Changelog](https://github.com/getaidex/aidex/blob/main/CHANGELOG.md) · [Issues](https://github.com/getaidex/aidex/issues)

This README documents version 2.0.0. `npm view getaidex version` shows the version npm serves. `doctor`, `blueprint`, `init --dry-run` and the `aidex-creative-studio` skill need 2.0.0 or later. `init`, `init --skills` and `skills uninstall` also exist in 1.3.0.

## When to use it

Use it to add the AI Control Center to a frontend project, install the Aidex developer skills, or plan a project offline.

## Installation

```sh
npx getaidex init
```

## Quick start

```sh
npx getaidex init              # preview, then confirm
npx getaidex init --skills     # also install developer skills into this project
npx getaidex skills uninstall  # remove unchanged installer-owned skills

# 2.0.0 or later. The version in the command stops an older release from running.
npx getaidex@2 init --dry-run  # show the change, write nothing
npx getaidex@2 doctor          # inspect the local environment
```

## Capabilities

- Detects React, Angular, Vue or Lit from `package.json`
- Previews the exact dependency change and writes only after `y`
- Prints the install command for your package manager and never runs it
- Installs developer skills, including `aidex-creative-studio`, without overwriting files you changed
- `blueprint` planning against a catalog snapshot

## API overview

Commands: `init [--skills]` and `skills uninstall`. From 2.0.0: `init --dry-run`, `doctor [--json]` and `blueprint`. Run `npx getaidex@2 blueprint --help` for its options.

The package also exports `detectFramework`, `detectFrameworkFromManifest`, `recommendPackages` and `VERSION`.

## Framework detection

| Detected | Recommends |
| --- | --- |
| `react` | `@aidex/admin-react` and `@aidex/admin-theme` |
| `@angular/core` | `@aidex/admin-angular` and `@aidex/admin-theme` |
| `vue` | `@aidex/admin-vue` and `@aidex/admin-theme` |
| `lit`, `lit-element` or `lit-html` | `@aidex/admin-elements` and `@aidex/admin-theme` |

No recognized framework is reported as unknown. The name is `getaidex` because the npm name `aidex` belongs to an unrelated package.

## API reference

All other exports are described in the [`getaidex` API reference](https://github.com/getaidex/aidex/blob/main/docs/api/getaidex.md).

## Compatibility

- **Runtime:** Node.js command line.
- **Node.js:** >=20.19.0
- **Modules:** ESM and CommonJS, with TypeScript declarations

## Security

It refuses linked or changed manifest and skill paths, and writes nothing without confirmation.

## Limitations

- Detection reads `package.json` only.
- It does not install dependencies.
- 2.0.0 does not replace skills installed by 1.3.0. Uninstall them with 1.3.0 first.

## Related packages

- [`@aidex/admin`](https://github.com/getaidex/aidex/tree/main/packages/admin): the Control Center
- [`@aidex/catalog`](https://github.com/getaidex/aidex/tree/main/packages/catalog): blueprint planning

## License

MIT. See [LICENSE](https://github.com/getaidex/aidex/blob/main/LICENSE).
