# @aidex/design

Creative design specifications from AI engines, deterministic design checks and SVG print layouts.

[Documentation](https://getaidex.github.io/aidex/packages/design) · [All packages](https://github.com/getaidex/aidex#package-ecosystem) · [Changelog](https://github.com/getaidex/aidex/blob/main/CHANGELOG.md) · [Issues](https://github.com/getaidex/aidex/issues)

This README documents version 2.0.0. `npm view @aidex/design version` shows the version npm serves. `@aidex/design/checks`, `@aidex/design/layout` and the `artifactType`, `specification` and `requestedFormat` fields need 2.0.0 or later.

## When to use it

Use it for design direction (brand, palette, typography, posters and more), WCAG contrast checks, or a rendered business card.

## Installation

```sh
npm install @aidex/design
```

## Quick start

```ts
import { checkColorTokens, contrastRatio } from '@aidex/design/checks';
import { businessCardLayout, renderLayoutSvg } from '@aidex/design/layout';

console.log(contrastRatio('#111827', '#ffffff'));
console.log(checkColorTokens([{ id: 'cta', color: '#0a85ff' }], { brand: '#0a84ff' }));

const card = businessCardLayout({ name: 'Asha Rao', role: 'Print Designer', contact: ['asha@example.com'] });
console.log(renderLayoutSvg(card).mimeType); // image/svg+xml
```

## Capabilities

- 14 provider-backed engines that return **text specifications**, not images
- Brand kit and presentation workflows
- Deterministic contrast, typography, spacing and colour-token checks
- Static SVG layout rendering with a print-preflight adapter

## Engines

| Engine id | What it does |
| --- | --- |
| `design.generate` | Generates a new design asset from a creative brief. |
| `design.layout` | Arranges content blocks into a designed layout. |
| `design.brand` | Generates a brand identity — logo, palette, and typography — from a creative brief. |
| `design.palette` | Generates a color palette, optionally complementing an existing brand. |
| `design.typography` | Generates font pairings, optionally complementing an existing brand. |
| `design.poster` | Generates a poster design from a creative brief. |
| `design.flyer` | Generates a flyer design, optionally double-sided, from a creative brief. |
| `design.business-card` | Generates a business card design, optionally double-sided, from a creative brief. |
| `design.banner` | Generates a banner design for web or print from a creative brief. |
| `design.logo` | Generates a logo, with optional alternate variants, from a creative brief. |
| `design.social-post` | Generates a social media graphic sized for a target platform. |
| `design.presentation` | Generates a set of presentation slide designs from a creative brief. |
| `design.mockup` | Places a design asset into a realistic mockup scene. |
| `design.template` | Generates a reusable design template with marked customizable fields. |

## API overview

| Entry point | Contents |
| --- | --- |
| `@aidex/design` | Engines, workflows, feature package |
| `@aidex/design/checks` | `checkTypography`, `checkSpacing`, `checkColorTokens`, `contrastRatio` |
| `@aidex/design/layout` | `businessCardLayout`, `renderLayoutSvg`, `toPrintPreflight` |

## Configuration

Engines take an optional config object, for example pricing for cost estimates and an observability bus. Any `Provider` works.

## Specifications and rendered output

Engines that return a single asset set `artifactType: 'specification'`, a `text/plain` MIME type, the text in `specification` and the requested format in `requestedFormat`. Nothing is rendered. Only `@aidex/design/layout` produces a rendered file, as SVG.

## API reference

The [`@aidex/design` API reference](https://github.com/getaidex/aidex/blob/main/docs/api/design.md) covers every export: engine identifiers, request and result types, workflows, strategies, configuration, constants, the feature package manifest and typed errors, and the subpath entry points.

## Compatibility

- **Runtime:** Isomorphic. Runs in Node.js and bundles for the browser.
- **Node.js:** >=20.19.0
- **Modules:** ESM and CommonJS, with TypeScript declarations

## Security

Input you pass is sent to the configured provider. Model output is untrusted: validate it before rendering or acting on it.

## Limitations

- No image, PDF or raster generation.
- The layout renderer does not measure or wrap text and does not embed fonts. Proof output before printing.
- An empty check result is not an accessibility certification.

## Related packages

- [`@aidex/media`](https://github.com/getaidex/aidex/tree/main/packages/media): print preflight and creative recipes
- [`@aidex/providers`](https://github.com/getaidex/aidex/tree/main/packages/providers): model providers
- [`@aidex/sdk`](https://github.com/getaidex/aidex/tree/main/packages/sdk): register the pack with `use()`
- [`@aidex/catalog`](https://github.com/getaidex/aidex/tree/main/packages/catalog): engine discovery

## License

MIT. See [LICENSE](https://github.com/getaidex/aidex/blob/main/LICENSE).
