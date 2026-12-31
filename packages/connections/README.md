# @aidex/connections

Named AI provider connections for Aidex, with optional persistence and health checks.

[Documentation](https://getaidex.github.io/aidex/packages/connections) · [All packages](https://github.com/getaidex/aidex#package-ecosystem) · [Changelog](https://github.com/getaidex/aidex/blob/main/CHANGELOG.md) · [Issues](https://github.com/getaidex/aidex/issues)

This README documents version 2.0.0. `npm view @aidex/connections version` shows the version npm serves.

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

## API reference

| Export | Purpose |
| --- | --- |
| `ProviderFactory` | `(config) => Provider`, passed to `registerProviderFactory` |
| `ConnectionNotFoundError` | No connection with that id |
| `DisabledConnectionError` | The connection exists and is disabled |
| `ProviderFactoryNotFoundError` | No factory for the connection's `providerType` |
| `InvalidConnectionConfigError` | The connection configuration was rejected. See `reason` |

All extend `AidexError`.

```ts
import { ConnectionManager, ConnectionNotFoundError, DisabledConnectionError } from '@aidex/connections';

const connections = new ConnectionManager();
try {
  connections.resolve('missing');
} catch (error) {
  if (error instanceof ConnectionNotFoundError) console.log('not found', error.connectionId);
  else if (error instanceof DisabledConnectionError) console.log('disabled', error.connectionId);
  else throw error;
}
```

All other exports are described in the [`@aidex/connections` API reference](https://github.com/getaidex/aidex/blob/main/docs/api/connections.md).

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
