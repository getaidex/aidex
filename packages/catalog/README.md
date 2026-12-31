# @aidex/catalog

Queryable metadata registries for Aidex engines, models and resources, with offline project planning.

[Documentation](https://getaidex.github.io/aidex/packages/catalog) · [All packages](https://github.com/getaidex/aidex#package-ecosystem) · [Changelog](https://github.com/getaidex/aidex/blob/main/CHANGELOG.md) · [Issues](https://github.com/getaidex/aidex/issues)

This README documents version 2.0.0. `npm view @aidex/catalog version` shows the version npm serves. Resource catalogs, `planProject`, discovery helpers and `@aidex/catalog/server` need 2.0.0 or later.

The catalog holds descriptions only. It never calls a provider or runs an engine.

## When to use it

Use it to discover what engines and models your application has, or to plan a project offline against a catalog snapshot.

## Installation

```sh
npm install @aidex/catalog
```

## Quick start

```ts
import { ModelCatalog } from '@aidex/catalog';

const models = new ModelCatalog();
models.register({
  providerType: 'gemini',
  modelId: 'gemini-2.5-flash',
  modalities: { text: { supported: true } },
  structuredOutput: true,
  toolCalling: true,
  streaming: false,
  contextWindowTokens: 1_000_000,
  lifecycle: { status: 'active' },
});

console.log(models.list().map((m) => m.modelId));
```

## Capabilities

- `EngineCatalog` for engine metadata from Feature Packs
- `ModelCatalog` for gateway routing
- `ResourceCatalog`, catalog snapshots and digests
- `planProject` and blueprint proposal validation
- File-backed discovery inbox with human review (`@aidex/catalog/server`)

## API overview

| Entry point | Exports |
| --- | --- |
| `@aidex/catalog` | `EngineCatalog`, `ModelCatalog`, `ResourceCatalog`, `resolveCatalogEngine`, `planProject`, discovery helpers |
| `@aidex/catalog/server` | `CatalogFileStore` |

## API reference

| Type | Purpose |
| --- | --- |
| `EngineMetadata` | Describes one engine: `id`, `name`, `featurePack`, `version`, `description`, `requestType`, `responseType`, `tags`, `category`, `requiredCapabilities?` |
| `EngineLookup` | Anything with `get(id)`, such as an `EngineRegistry` |
| `ResolvedCatalogEngine` | The `{ metadata, engine }` pair that `resolveCatalogEngine` returns |

```ts
import { EngineCatalog, resolveCatalogEngine, type EngineMetadata } from '@aidex/catalog';

const echo: EngineMetadata = {
  id: 'text.echo', name: 'Echo', featurePack: 'app', version: '1.0.0', description: 'Echoes input',
  requestType: 'string', responseType: 'string', tags: ['text'], category: 'utility',
};
const catalog = new EngineCatalog();
catalog.register(echo);

const found = resolveCatalogEngine(catalog, new Map([['text.echo', { run: (s: string) => s }]]), 'text.echo');
console.log(found?.metadata.name); // Echo
```

All other exports are described in the [`@aidex/catalog` API reference](https://github.com/getaidex/aidex/blob/main/docs/api/catalog.md).

## Compatibility

- **Runtime:** Main entry is isomorphic. `@aidex/catalog/server` needs Node.js.
- **Node.js:** >=20.19.0
- **Modules:** ESM and CommonJS, with TypeScript declarations

## Security

A catalog entry records that a resource exists. It is not an approval to install or run it.

## Limitations

- Metadata is as accurate as what was registered or published in the snapshot.
- Catalog instances are in memory. Persist them yourself.

## Related packages

- [`@aidex/engines`](https://github.com/getaidex/aidex/tree/main/packages/engines): executable engine registry
- [`@aidex/gateway`](https://github.com/getaidex/aidex/tree/main/packages/gateway): consumes `ModelCatalog`
- [`getaidex`](https://github.com/getaidex/aidex/tree/main/packages/getaidex): `blueprint` command

## License

MIT. See [LICENSE](https://github.com/getaidex/aidex/blob/main/LICENSE).
