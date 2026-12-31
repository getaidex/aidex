# @aidex/cli

A command-dispatch class over the Aidex SDK. A library, not a terminal program.

[Documentation](https://getaidex.github.io/aidex/packages/cli) · [All packages](https://github.com/getaidex/aidex#package-ecosystem) · [Changelog](https://github.com/getaidex/aidex/blob/main/CHANGELOG.md) · [Issues](https://github.com/getaidex/aidex/issues)

This README documents version 2.0.0. `npm view @aidex/cli version` shows the version npm serves.

## When to use it

Use it to give your own command-line tool named commands backed by AI. For project setup, use [`getaidex`](https://github.com/getaidex/aidex/tree/main/packages/getaidex).

## Installation

```sh
npm install @aidex/cli @aidex/sdk @aidex/providers
```

## Quick start

```ts
import { CLI } from '@aidex/cli';
import { StubProvider } from '@aidex/providers';
import { AIBuilder } from '@aidex/sdk';

const cli = new CLI(new AIBuilder().provider(new StubProvider()).build(), '1.0.0');

console.log(await cli.execute('text', 'hello'));
console.log(await cli.execute('version')); // 1.0.0
```

## Capabilities

- Built-in `text` and `version` commands
- Custom commands with `register({ name, execute(ai, input) })`

## API overview

`CLI` with `register()` and `execute(name, input?)`.

## Compatibility

- **Runtime:** Isomorphic. Runs in Node.js and bundles for the browser.
- **Node.js:** >=20.19.0
- **Modules:** ESM and CommonJS, with TypeScript declarations

## Security

Treat command input as untrusted if it comes from users.

## Limitations

- Installs no `bin` executable and parses no flags.

## Related packages

- [`@aidex/sdk`](https://github.com/getaidex/aidex/tree/main/packages/sdk): does the AI work
- [`getaidex`](https://github.com/getaidex/aidex/tree/main/packages/getaidex): project initializer

## License

MIT. See [LICENSE](https://github.com/getaidex/aidex/blob/main/LICENSE).
