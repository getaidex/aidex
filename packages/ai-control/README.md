# @aidex/ai-control

Global and per-feature runtime switches that block AI execution before a provider is called.

[Documentation](https://getaidex.github.io/aidex/packages/ai-control) · [All packages](https://github.com/getaidex/aidex#package-ecosystem) · [Changelog](https://github.com/getaidex/aidex/blob/main/CHANGELOG.md) · [Issues](https://github.com/getaidex/aidex/issues)

This README documents version 2.0.0. `npm view @aidex/ai-control version` shows the version npm serves.

## When to use it

Use it to turn AI off, globally or per feature, without redeploying.

## Installation

```sh
npm install @aidex/ai-control @aidex/core
```

## Quick start

```ts
import { InMemoryAIFeatureControl, AIFeatureControlPlugin } from '@aidex/ai-control';
import { Aidex } from '@aidex/core';
import { StubProvider } from '@aidex/providers';

const control = new InMemoryAIFeatureControl();
const aidex = new Aidex({ provider: new StubProvider(), plugins: [new AIFeatureControlPlugin(control)] });

control.setFeatureEnabled('text-generation', false);
console.log(control.getState());
```

## Capabilities

- Global enable and disable
- Per-feature overrides
- Optional persistence through a `FeatureControlStore`
- A kernel plugin that rejects disabled executions with `AIDisabledError`

## API overview

`InMemoryAIFeatureControl`, `AIFeatureControlPlugin`, `InMemoryFeatureControlStore`, `AIDisabledError`.

## Configuration

`new InMemoryAIFeatureControl({ enabled?, store? })`, then `persist()` and `load()`.

## API reference

All other exports are described in the [`@aidex/ai-control` API reference](https://github.com/getaidex/aidex/blob/main/docs/api/ai-control.md).

## Compatibility

- **Runtime:** Isomorphic. Runs in Node.js and bundles for the browser.
- **Node.js:** >=20.19.0
- **Modules:** ESM and CommonJS, with TypeScript declarations

## Security

The switch applies to executions that go through the plugin. It is not user authorization.

## Limitations

- Engine handles and direct provider calls do not pass through kernel plugins.
- State is per process unless you supply a shared store and reload it.

## Related packages

- [`@aidex/core`](https://github.com/getaidex/aidex/tree/main/packages/core): plugin lifecycle
- [`@aidex/admin`](https://github.com/getaidex/aidex/tree/main/packages/admin): operate the switches

## License

MIT. See [LICENSE](https://github.com/getaidex/aidex/blob/main/LICENSE).
