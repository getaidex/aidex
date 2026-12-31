# @aidex/strategies

Provider-agnostic Strategy implementations for the Aidex kernel.

[Documentation](https://getaidex.github.io/aidex/packages/strategies) · [All packages](https://github.com/getaidex/aidex#package-ecosystem) · [Changelog](https://github.com/getaidex/aidex/blob/main/CHANGELOG.md) · [Issues](https://github.com/getaidex/aidex/issues)

This README documents version 2.0.0. `npm view @aidex/strategies version` shows the version npm serves.

## When to use it

Use it when you work with `@aidex/core` directly and want ready-made text generation.

## Installation

```sh
npm install @aidex/strategies @aidex/core @aidex/providers
```

## Quick start

```ts
import { Aidex } from '@aidex/core';
import { StubProvider } from '@aidex/providers';
import { TextGenerationStrategy } from '@aidex/strategies';

const aidex = new Aidex({ provider: new StubProvider() });
aidex.registerStrategy(new TextGenerationStrategy());

console.log(await aidex.execute({ strategy: 'text-generation', input: 'hello' }));
```

## Capabilities

- `TextGenerationStrategy`: turns `request.input` into a prompt and returns the text
- `StubStrategy`: a reference implementation for tests

## API overview

`TextGenerationStrategy` and `StubStrategy`, both implementing `Strategy<string>` from `@aidex/core`.

## Compatibility

- **Runtime:** Isomorphic. Runs in Node.js and bundles for the browser.
- **Node.js:** >=20.19.0
- **Modules:** ESM and CommonJS, with TypeScript declarations

## Security

Strategies pass input to the configured provider unchanged. Validate untrusted input first.

## Limitations

- Two strategies only. Write your own for other request shapes.

## Related packages

- [`@aidex/core`](https://github.com/getaidex/aidex/tree/main/packages/core): the Strategy contract
- [`@aidex/sdk`](https://github.com/getaidex/aidex/tree/main/packages/sdk): uses these for `ai.text()`

## License

MIT. See [LICENSE](https://github.com/getaidex/aidex/blob/main/LICENSE).
