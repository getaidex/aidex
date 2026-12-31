# @aidex/memory

A small generic in-memory key/value store. Not chat history and not a vector database.

[Documentation](https://getaidex.github.io/aidex/packages/memory) · [All packages](https://github.com/getaidex/aidex#package-ecosystem) · [Changelog](https://github.com/getaidex/aidex/blob/main/CHANGELOG.md) · [Issues](https://github.com/getaidex/aidex/issues)

This README documents version 2.0.0. `npm view @aidex/memory version` shows the version npm serves.

## When to use it

Use it when you need a typed, process-local store with an explicit name.

## Installation

```sh
npm install @aidex/memory
```

## Quick start

```ts
import { MemoryStore } from '@aidex/memory';

const session = new MemoryStore<string>('session');
session.getMemory().set('user', 'ada');
console.log(session.getMemory().get('user')); // ada
```

## Capabilities

- `set`, `get`, `has`, `delete`, `clear`
- Named stores that share no state

## API overview

`Memory`, `MemoryStore` and the `MemoryEntry` type.

## Compatibility

- **Runtime:** Isomorphic. Runs in Node.js and bundles for the browser.
- **Node.js:** >=20.19.0
- **Modules:** ESM and CommonJS, with TypeScript declarations

## Security

Values are held in process memory without encryption or tenant separation.

## Limitations

- No persistence, expiry, search or embeddings.

## Related packages

- [`@aidex/sdk`](https://github.com/getaidex/aidex/tree/main/packages/sdk): application facade

## License

MIT. See [LICENSE](https://github.com/getaidex/aidex/blob/main/LICENSE).
