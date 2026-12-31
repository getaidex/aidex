# @aidex/prompts

A versioned prompt registry with variable substitution and validation.

[Documentation](https://getaidex.github.io/aidex/packages/prompts) · [All packages](https://github.com/getaidex/aidex#package-ecosystem) · [Changelog](https://github.com/getaidex/aidex/blob/main/CHANGELOG.md) · [Issues](https://github.com/getaidex/aidex/issues)

This README documents version 2.0.0. `npm view @aidex/prompts version` shows the version npm serves.

## When to use it

Use it to keep prompt templates in one place and version them.

## Installation

```sh
npm install @aidex/prompts
```

## Quick start

```ts
import { PromptRegistry } from '@aidex/prompts';

const prompts = new PromptRegistry();
prompts.register({ id: 'greeting', version: '1.0.0', template: 'Hello, {{name}}!', variables: ['name'] });

console.log(prompts.render('greeting', { name: 'Ada' })); // Hello, Ada!
```

## Capabilities

- Multiple versions per id, latest by default
- `{{variable}}` substitution
- Errors for unknown prompts and missing variables

## API overview

`PromptRegistry`, `renderPrompt`, `PromptNotFoundError`, `MissingPromptVariableError`, `InvalidPromptError`.

## API reference

All other exports are described in the [`@aidex/prompts` API reference](https://github.com/getaidex/aidex/blob/main/docs/api/prompts.md).

## Compatibility

- **Runtime:** Isomorphic. Runs in Node.js and bundles for the browser.
- **Node.js:** >=20.19.0
- **Modules:** ESM and CommonJS, with TypeScript declarations

## Security

Substitution does not escape input. Treat user-supplied variables as untrusted prompt content.

## Limitations

- In memory only.
- `locale` is stored but not used for resolution.

## Related packages

- [`@aidex/sdk`](https://github.com/getaidex/aidex/tree/main/packages/sdk): `ai.renderPrompt()`

## License

MIT. See [LICENSE](https://github.com/getaidex/aidex/blob/main/LICENSE).
