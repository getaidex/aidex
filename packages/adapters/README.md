# @aidex/adapters

Thin Express-style and plain Node.js wrappers around an Aidex AI instance.

[Documentation](https://getaidex.github.io/aidex/packages/adapters) · [All packages](https://github.com/getaidex/aidex#package-ecosystem) · [Changelog](https://github.com/getaidex/aidex/blob/main/CHANGELOG.md) · [Issues](https://github.com/getaidex/aidex/issues)

This README documents version 2.0.0. `npm view @aidex/adapters version` shows the version npm serves.

## When to use it

Use it to expose text generation from a request handler or a script.

## Installation

```sh
npm install @aidex/adapters @aidex/sdk @aidex/providers
```

## Quick start

```ts
import { ExpressAdapter, NodeAdapter } from '@aidex/adapters';
import { StubProvider } from '@aidex/providers';
import { AIBuilder } from '@aidex/sdk';

const ai = new AIBuilder().provider(new StubProvider()).build();

console.log(await new NodeAdapter(ai).executeText('hello'));
console.log(await new ExpressAdapter(ai).handleRequest({ prompt: 'hello' }));
```

## Capabilities

- `NodeAdapter.executeText(prompt)`
- `ExpressAdapter.handleRequest({ prompt })` returning `{ result }`

## API overview

`ExpressAdapter` and `NodeAdapter`.

## Compatibility

- **Runtime:** Isomorphic. Runs in Node.js and bundles for the browser.
- **Node.js:** >=20.19.0
- **Modules:** ESM and CommonJS, with TypeScript declarations

## Security

Add authentication, rate limiting and input validation in your own server before calling an adapter.

## Limitations

- Text only. No Express dependency and no middleware: you map your request to the adapter shape.

## Related packages

- [`@aidex/sdk`](https://github.com/getaidex/aidex/tree/main/packages/sdk): the `AI` instance they wrap

## License

MIT. See [LICENSE](https://github.com/getaidex/aidex/blob/main/LICENSE).
