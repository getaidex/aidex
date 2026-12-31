# @aidex/connections

Named AI provider connections for Aidex, with optional persistence and health checks.

[Documentation](https://getaidex.github.io/aidex/packages/connections) · [All packages](https://github.com/getaidex/aidex#package-ecosystem) · [Changelog](https://github.com/getaidex/aidex/blob/main/CHANGELOG.md) · [Issues](https://github.com/getaidex/aidex/issues)

## When to use it

Use it when your application manages several provider configurations at runtime.

## Installation

```sh
npm install @aidex/connections @aidex/providers
```

## Quick start

```ts
import { ConnectionManager, InMemoryConnectionStore } from '@aidex/connections';
import { StubProvider } from '@aidex/providers';

const connections = new ConnectionManager({ store: new InMemoryConnectionStore() });
connections.registerProviderFactory('stub', () => new StubProvider());
connections.register({ id: 'primary', providerType: 'stub', config: {} });

const provider = connections.resolve('primary');
console.log((await provider.generate({ content: 'hi' })).content);
```

## Capabilities

- Register, enable, disable and resolve connections
- Provider factories per `providerType`
- Optional persistence through a `ConnectionStore`
- Optional health checks

## API overview

`ConnectionManager`, `InMemoryConnectionStore`, the `ConnectionStore` contract and typed errors for missing or disabled connections.

## Configuration

`new ConnectionManager({ store? })`. `persist(id)` writes to the store and `load()` reads from it.

## Compatibility

- **Runtime:** Isomorphic. Runs in Node.js and bundles for the browser.
- **Node.js:** >=20.19.0
- **Modules:** ESM and CommonJS, with TypeScript declarations

## Security

Connection configs hold secrets. The store you supply decides how they are encrypted at rest. `get()` returns metadata, not the config.

## Limitations

- Only an in-memory store is included.

## Related packages

- [`@aidex/providers`](https://github.com/getaidex/aidex/tree/main/packages/providers): provider classes
- [`@aidex/admin`](https://github.com/getaidex/aidex/tree/main/packages/admin): operate connections from the Control Center

## License

MIT. See [LICENSE](https://github.com/getaidex/aidex/blob/main/LICENSE).
