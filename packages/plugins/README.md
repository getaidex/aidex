# @aidex/plugins

Aidex PluginManager and reference plugins for registering engines, strategies, prompts and tools.

[Documentation](https://getaidex.github.io/aidex/packages/plugins) · [All packages](https://github.com/getaidex/aidex#package-ecosystem) · [Changelog](https://github.com/getaidex/aidex/blob/main/CHANGELOG.md) · [Issues](https://github.com/getaidex/aidex/issues)

This README documents version 2.0.0. `npm view @aidex/plugins version` shows the version npm serves.

## When to use it

Use it to package capabilities as a plugin and install them into an existing `Aidex` instance.

## Installation

```sh
npm install @aidex/plugins @aidex/core
```

## Quick start

```ts
import { Aidex } from '@aidex/core';
import { PluginManager } from '@aidex/plugins';
import { StubProvider } from '@aidex/providers';

const manager = new PluginManager(new Aidex({ provider: new StubProvider() }));

manager.use({
  name: 'greetings',
  registerPrompts: () => [{ id: 'greeting', version: '1.0.0', template: 'Hello, {{name}}!' }],
});
```

## Capabilities

- `PluginManager` installs plugins and their engines, strategies, prompts and tools
- `LoggerPlugin` logs lifecycle phases through `context.logger`
- `StubPlugin` for tests

## API overview

`PluginManager`, `LoggerPlugin`, `StubPlugin` and the `ExtendedPlugin` type.

## Compatibility

- **Runtime:** Isomorphic. Runs in Node.js and bundles for the browser.
- **Node.js:** >=20.19.0
- **Modules:** ESM and CommonJS, with TypeScript declarations

## Security

A plugin is code that runs with full process trust. Install only plugins you have reviewed.

## Limitations

- `onBoot` and `onShutdown` are part of the contract but are not fired by the current kernel.
- No sandbox or dynamic loading.

## Related packages

- [`@aidex/core`](https://github.com/getaidex/aidex/tree/main/packages/core): the Plugin contract
- [`@aidex/sdk`](https://github.com/getaidex/aidex/tree/main/packages/sdk): `builder.plugin()`

## License

MIT. See [LICENSE](https://github.com/getaidex/aidex/blob/main/LICENSE).
