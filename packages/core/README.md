# @aidex/core

The Aidex kernel: strategy dispatch, lifecycle hooks and the Strategy, Provider and Plugin contracts.

[Documentation](https://getaidex.github.io/aidex/packages/core) · [All packages](https://github.com/getaidex/aidex#package-ecosystem) · [Changelog](https://github.com/getaidex/aidex/blob/main/CHANGELOG.md) · [Issues](https://github.com/getaidex/aidex/issues)

This README documents version 2.0.0. `npm view @aidex/core version` shows the version npm serves. `createExecutionId` needs 2.0.0 or later.

`@aidex/core` has no runtime dependencies and no concrete provider or strategy. Every other Aidex package builds on its contracts, and its public API is frozen.

## When to use it

Use it when you write your own strategies, providers or plugins, or want the smallest possible execution layer. Most applications start with [`@aidex/sdk`](https://github.com/getaidex/aidex/tree/main/packages/sdk).

## Installation

```sh
npm install @aidex/core
```

## Quick start

```ts
import { Aidex, normalizeContent, type Provider, type Strategy } from '@aidex/core';

const provider: Provider = {
  name: 'echo',
  async generate(prompt) {
    const [part] = normalizeContent(prompt.content).parts;
    return { content: part?.type === 'text' ? part.text : '' };
  },
};

const reply: Strategy<string> = {
  name: 'reply',
  async execute(request, context) {
    const response = await context.provider.generate({ content: String(request.input) });
    return response.content;
  },
};

const aidex = new Aidex({ provider });
aidex.registerStrategy(reply);
console.log(await aidex.execute<string>({ strategy: 'reply', input: 'hello' })); // hello
```

## Capabilities

- Dispatch a request to a registered strategy by name
- Run plugin lifecycle hooks around each execution
- Correlate every layer of an execution with an `executionId`
- Accept text or multimodal content parts

## API overview

| Export | Purpose |
| --- | --- |
| `Aidex` | `use()`, `registerStrategy()`, `execute()` |
| `Provider`, `Strategy`, `Plugin` | Contracts you implement |
| `AidexError`, `StrategyNotFoundError`, `DuplicateRegistrationError` | Errors |
| `normalizeContent`, `createExecutionId` | Helpers |

## Configuration

`new Aidex({ provider, name?, version?, logger?, plugins?, metadata? })`. Only `provider` is required.

## API reference

All other exports are described in the [`@aidex/core` API reference](https://github.com/getaidex/aidex/blob/main/docs/api/core.md).

## Compatibility

- **Runtime:** Isomorphic. Runs in Node.js and bundles for the browser.
- **Node.js:** >=20.19.0
- **Modules:** ESM and CommonJS, with TypeScript declarations

## Security

The kernel stores no credentials and performs no network calls. Providers and plugins run with the full trust of your process.

## Limitations

- No providers, routing, retry or tools. Add the packages that provide them.
- Plugins and strategies are trusted code. There is no sandbox.

## Related packages

- [`@aidex/sdk`](https://github.com/getaidex/aidex/tree/main/packages/sdk): builder and facade over the kernel
- [`@aidex/providers`](https://github.com/getaidex/aidex/tree/main/packages/providers): ready-made providers
- [`@aidex/plugins`](https://github.com/getaidex/aidex/tree/main/packages/plugins): plugin implementations

## License

MIT. See [LICENSE](https://github.com/getaidex/aidex/blob/main/LICENSE).
