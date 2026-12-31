# @aidex/engines

A provider-agnostic Engine contract and registry for running units of work by id.

[Documentation](https://getaidex.github.io/aidex/packages/engines) · [All packages](https://github.com/getaidex/aidex#package-ecosystem) · [Changelog](https://github.com/getaidex/aidex/blob/main/CHANGELOG.md) · [Issues](https://github.com/getaidex/aidex/issues)

This README documents version 2.0.0. `npm view @aidex/engines version` shows the version npm serves.

## When to use it

Use it to define reusable AI operations that declare the provider capabilities they need.

## Installation

```sh
npm install @aidex/engines @aidex/core
```

## Quick start

```ts
import { EngineRegistry, type Engine } from '@aidex/engines';
import { StubProvider } from '@aidex/providers';

const shout: Engine<string> = {
  id: 'text.shout', name: 'Shout', description: 'Upper-cases input', version: '1.0.0',
  async execute(context) {
    return String(context.request?.input).toUpperCase();
  },
};

const engines = new EngineRegistry();
engines.register(shout);

const provider = new StubProvider();
console.log(await engines.execute('text.shout', {
  config: { provider }, provider, request: { strategy: 'text.shout', input: 'hi' },
})); // HI
```

## Capabilities

- Register, look up, list and execute engines
- Capability checks before execution
- Typed errors for unknown ids and unsupported providers

## API overview

`EngineRegistry`, the `Engine` contract, `engineSupportsProvider`, `missingCapabilities`, `EngineNotFoundError`, `UnsupportedProviderCapabilityError`.

## Compatibility

- **Runtime:** Isomorphic. Runs in Node.js and bundles for the browser.
- **Node.js:** >=20.19.0
- **Modules:** ESM and CommonJS, with TypeScript declarations

## Security

Engines are trusted code.

## Limitations

- Discovery metadata lives in `@aidex/catalog`, not in the registry.

## Related packages

- [`@aidex/catalog`](https://github.com/getaidex/aidex/tree/main/packages/catalog): engine metadata
- [`@aidex/mcp-aidex`](https://github.com/getaidex/aidex/tree/main/packages/mcp-aidex): expose engines over MCP
- [`@aidex/sdk`](https://github.com/getaidex/aidex/tree/main/packages/sdk): `ai.engine(id)`

## License

MIT. See [LICENSE](https://github.com/getaidex/aidex/blob/main/LICENSE).
