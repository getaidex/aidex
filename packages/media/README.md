# @aidex/media

Media specification engines, creative recipes, asset inspection and trusted-host media tools.

[Documentation](https://getaidex.github.io/aidex/packages/media) · [All packages](https://github.com/getaidex/aidex#package-ecosystem) · [Changelog](https://github.com/getaidex/aidex/blob/main/CHANGELOG.md) · [Issues](https://github.com/getaidex/aidex/issues)

This README documents version 2.0.0. `npm view @aidex/media version` shows the version npm serves. `/inspect`, `/studio`, `/creative-data`, `knowledge/`, the creative recipe exports, `CreativeEngine`, the host policy for media tools and the specification fields need 2.0.0 or later.

`@aidex/media` covers image, video and audio work. Its AI engines produce **text specifications**, not finished media files.

## When to use it

Use it to plan media work with a model, run the bundled creative recipes, or inspect glTF and print layouts.

## Installation

```sh
npm install @aidex/media
```

The print and collection recipes also need `@aidex/design`. Document quality needs `@aidex/document`.

## Quick start

```ts
import { preflightPrint } from '@aidex/media/inspect';
import { listCreativeRecipes } from '@aidex/media/creative-data';

console.log(listCreativeRecipes().map((r) => r.id));

console.log(preflightPrint(
  { unit: 'mm', trimWidth: 90, trimHeight: 54, bleed: 3, safeMargin: 3 },
  { pageWidth: 96, pageHeight: 60, elements: [
    { id: 'photo', kind: 'image', x: -3, y: -3, width: 96, height: 60, pixelWidth: 1200, pixelHeight: 750 },
  ] },
).findings);
```

## Capabilities

- 13 provider-backed engines and 3 workflows that return specifications
- Four executable library recipes that need no AI provider: character and 3D asset quality, coordinated collection, print production and document quality
- Advisory recipes and creative guidance in `knowledge/`
- Browser-safe glTF inspection, budgets and print preflight
- Trusted-host FFprobe and glTF validation

## Engines

| Engine id | What it does |
| --- | --- |
| `media.image.generate` | Generates a new image from a creative brief. |
| `media.image.edit` | Edits an existing image according to a creative brief. |
| `media.image.variant` | Generates variants of an existing image. |
| `media.image.optimize` | Optimizes an existing image for file size and/or format. |
| `media.video.generate` | Generates a new video from a creative brief. |
| `media.video.edit` | Edits an existing video according to a creative brief. |
| `media.video.storyboard` | Plans a video as a sequence of storyboard scenes from a creative brief. |
| `media.video.thumbnail` | Extracts or generates a thumbnail image from an existing video. |
| `media.audio.generate` | Generates new audio from a creative brief. |
| `media.audio.transcribe` | Transcribes speech in an existing audio file to text. |
| `media.audio.summarize` | Summarizes the content of an existing audio file. |
| `media.asset.convert` | Converts an existing media asset to a target format. |
| `media.asset.transform` | Applies a general transform to an existing media asset. |

## API overview

| Entry point | Contents | Runtime |
| --- | --- | --- |
| `@aidex/media` | Engines, workflows, `SharedContentStudio` | Isomorphic |
| `@aidex/media/inspect` | `inspectGltf`, `checkGltfBudget`, `preflightPrint` | Isomorphic |
| `@aidex/media/studio` | `runCreativePlan`, step libraries, artifact store | Isomorphic |
| `@aidex/media/creative-data` | Recipes and public catalog snapshot | Isomorphic |
| `@aidex/media/server` | `CreativeEngine`, FFprobe and glTF capabilities | Node.js |

## Configuration

Engines take an optional config object, for example pricing for cost estimates and an observability bus. Any `Provider` works.

## Executable and advisory recipes

An **executable** recipe runs registered first-party functions through `runCreativePlan`. A `review` step pauses with `awaiting-review` until your application resumes it with an approval. An **advisory** recipe is guidance: the runner refuses it. A catalog entry is a record, not an approval to run a resource.

## Trusted-host media tools

```ts
import { registerMediaCapabilities } from '@aidex/media/server';
import { ToolRegistry } from '@aidex/tools';

const tools = new ToolRegistry();
registerMediaCapabilities(tools, {
  authorizedRoots: ['/srv/assets'],
  cwd: '/srv/assets',
  ffprobe: { executable: '/usr/local/bin/ffprobe' },
  gltfValidator: { executable: '/srv/bin/validate-gltf' },
});

const metadata = await tools.execute('media.ffprobe', { inputPath: '/srv/assets/input.mp4' }, ['filesystem:read']);
console.log(metadata);
```

You install FFprobe and the glTF validator. glTF validation accepts self-contained files only. These tools are for trusted server code: the MCP adapter rejects them.

## API reference

The [`@aidex/media` API reference](https://github.com/getaidex/aidex/blob/main/docs/api/media.md) covers every export: engine identifiers, request and result types, workflows, strategies, configuration, constants, the feature package manifest and typed errors, and the subpath entry points.

## Compatibility

- **Runtime:** Isomorphic except `@aidex/media/server`, which needs Node.js.
- **Node.js:** >=20.19.0
- **Modules:** ESM and CommonJS, with TypeScript declarations

## Security

Input you pass is sent to the configured provider. Model output is untrusted: validate it before rendering or acting on it. `CreativeEngine` refuses advisory plans and missing isolation. Untrusted execution is disabled.

## Limitations

- No image, video or audio is generated, edited or transcribed by the engines.
- glTF inspection counts declared content and is not conformance validation.
- Print preflight never verifies print readiness.
- The runner records the reviewer name and does not authenticate it.

## Related packages

- [`@aidex/design`](https://github.com/getaidex/aidex/tree/main/packages/design): layouts and design checks
- [`@aidex/capabilities-runtime`](https://github.com/getaidex/aidex/tree/main/packages/capabilities-runtime): trusted process primitives
- [`@aidex/providers`](https://github.com/getaidex/aidex/tree/main/packages/providers): model providers
- [`@aidex/sdk`](https://github.com/getaidex/aidex/tree/main/packages/sdk): register the pack with `use()`
- [`@aidex/catalog`](https://github.com/getaidex/aidex/tree/main/packages/catalog): engine discovery

## License

MIT. See [LICENSE](https://github.com/getaidex/aidex/blob/main/LICENSE).
