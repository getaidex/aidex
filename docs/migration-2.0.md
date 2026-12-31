# Migrating from 1.3.0 to 2.0.0

All `@aidex/*` packages and `getaidex` move to 2.0.0 together. Upgrade them together. The Node requirement is unchanged (20.19 or later).

## Installed `getaidex` skills

2.0.0 will not replace or remove skill files that 1.3.0 installed, and reports them as conflicts. Remove them with the old version first:

```sh
npx getaidex@1.3.0 skills uninstall
npx getaidex@2.0.0 init --skills
```

Skill files you edited are kept. Move them aside if you want the 2.0.0 text.

## Server capabilities and MCP

| Change | What to do |
|---|---|
| `registerMediaCapabilities` and `MediaCapabilitiesPlugin` require a host policy: absolute executables, authorized roots and a working directory. Without it they throw. | pass `MediaCapabilityHostPolicy` |
| The registered media tools accept only `inputPath` | move other options into the host policy |
| The FFprobe and glTF tools are `trusted-host-only` and the MCP adapter refuses them | call them from trusted server code |
| glTF validation refuses external resources and a file whose extension does not match its content | pass a self-contained `.gltf` or `.glb` |

## Artifact contracts and document validation

| Change | Who is affected | What to do |
|---|---|---|
| Media text results (10 engines) have `mimeType: 'text/plain;charset=utf-8'` and a `data:text/plain` URI | code that reads `mimeType` as the requested type or parses the URI prefix | check `artifactType`; read `requestedMimeType` and `specification` |
| Design text results (12 engines) have `format: 'text'` and a text MIME type | code that switches on `format` or renders `assetUrl` as an image | check `artifactType`; read `requestedFormat` and `specification` |
| `artifactType` is required on `MediaAssetResult` and `DesignAssetResult`; `format` includes `'text'` | TypeScript mocks, custom implementations, exhaustive switches | add the field and the case |
| `ImageOptimizeResult.fileSizeKb` is never set | code that shows or checks the size | measure the real file; the requested limit is `requestedMaxFileSizeKb` |
| `ImageEnhancementWorkflow` passes `text/plain` as the source type of its next step | custom providers that expect an image type there | do not treat a specification as an image |
| Document requests reject blank content, malformed `mimeType` or filename, and content over 28,000,000 characters | callers that relied on the provider to reject them | handle the error; raise `limits.maxContentLength` if needed |
| Confidence outside 0 to 1 is dropped | code that assumed it is present | treat it as optional |
| Document review and contract review prompts are 1.1.0 | hosts that pin prompt versions or compare output | re-check pinned expectations |

To detect a real rendered file, test `artifactType === 'rendered'`. Today only `@aidex/design/layout` produces one, as SVG.

```ts
if (result.artifactType === 'specification') {
  showText(result.specification ?? '');
}
```

## Creative recipe schema 2 (additive data, wider types)

Schema 1 recipes parse and plan as before. Schema 2 adds the `library` step action and the optional `with` list of extra
input slots. TypeScript code may need updates:

| Change | What to do |
|---|---|
| `CreativeRecipe.schemaVersion` is `1 \| 2` | do not assume `1` |
| `CreativeStep.action` includes `'library'` | handle it in exhaustive switches |
| The plan `mode` includes `'library-ready'` | handle it; `CreativeEngine` refuses it |

A version of `@aidex/media` that knows only schema 1 rejects schema 2 recipes. `businessCardLayout` now keeps narrow and
portrait cards inside the safe margin, so their SVG output differs; landscape output is unchanged.
