# @aidex/admin-vue

A Vue useAdmin composable for the AI Control Center.

[Documentation](https://getaidex.github.io/aidex/packages/admin-vue) · [All packages](https://github.com/getaidex/aidex#package-ecosystem) · [Changelog](https://github.com/getaidex/aidex/blob/main/CHANGELOG.md) · [Issues](https://github.com/getaidex/aidex/issues)

This README documents version 2.0.0. `npm view @aidex/admin-vue version` shows the version npm serves. The quick start imports `@aidex/admin/browser`, which needs 2.0.0 or later.

## When to use it

Use it in a Vue application, with `@aidex/admin-elements` for the UI.

## Installation

```sh
npm install @aidex/admin-vue @aidex/admin-elements @aidex/admin-theme
```

Peer dependency: `vue` 3.3 or later.

## Quick start

```ts
import { AdminController } from '@aidex/admin/browser';
import { InMemoryAIFeatureControl } from '@aidex/ai-control';
import { ConnectionManager } from '@aidex/connections';
import { ObservabilityBus } from '@aidex/observability';

const admin = new AdminController({
  connectionManager: new ConnectionManager(),
  aiControl: new InMemoryAIFeatureControl(),
  observability: new ObservabilityBus(),
});
import { useAdmin } from '@aidex/admin-vue';

export default {
  setup() {
    const snapshot = useAdmin(admin);
    return { snapshot };
  },
};
```

When using the elements in templates, mark them as custom elements:

```js
app.config.compilerOptions.isCustomElement = (tag) => tag.startsWith('aidex-');
```

## Capabilities

- `useAdmin(controller)` returns a reactive `ref` of the snapshot
- Commands are called on the controller directly

## API overview

`useAdmin`.

## Compatibility

- **Runtime:** Browser, inside a Vue 3 application.
- **Modules:** ESM and CommonJS, with TypeScript declarations

## Security

Anyone who can reach the UI can use its controls. Gate it behind your own authentication. Do not put provider API keys in browser code.

## Limitations

- The UI has no authentication or authorization. Protect the page and its data in your application.
- It shows and changes the objects in the same process. A browser app managing a server needs your own API between them.
- No Vue UI components of its own.

## Related packages

- [`@aidex/admin-elements`](https://github.com/getaidex/aidex/tree/main/packages/admin-elements): the UI
- [`@aidex/admin`](https://github.com/getaidex/aidex/tree/main/packages/admin): the controller

## License

MIT. See [LICENSE](https://github.com/getaidex/aidex/blob/main/LICENSE).
