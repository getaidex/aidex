# @aidex/admin-elements

The AI Control Center as native Web Components.

[Documentation](https://getaidex.github.io/aidex/packages/admin-elements) · [All packages](https://github.com/getaidex/aidex#package-ecosystem) · [Changelog](https://github.com/getaidex/aidex/blob/main/CHANGELOG.md) · [Issues](https://github.com/getaidex/aidex/issues)

## When to use it

Use it in any framework, or none, to render the full Control Center.

## Installation

```sh
npm install @aidex/admin-elements @aidex/admin-theme
```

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
import '@aidex/admin-elements';
import '@aidex/admin-theme/tokens.css';

const shell = document.querySelector('aidex-control-center') as HTMLElement & { controller?: AdminController };
shell.controller = admin;
```

```html
<aidex-control-center></aidex-control-center>
```

## Capabilities

- `<aidex-control-center>` shell with Overview, Executions, Routing, Guardrails, Connections, Providers, AI Control and Observability
- Individual section elements
- Light, dark and system theming

## API overview

Importing the package registers the `aidex-*` custom elements and exports their classes. Set `controller` as a DOM property, not an attribute.

## Configuration

Theme through `@aidex/admin-theme` CSS custom properties.

## Compatibility

- **Runtime:** Browsers with Custom Elements. The import needs a bundler for the CSS file.
- **Modules:** ESM and CommonJS, with TypeScript declarations

## Security

Anyone who can reach the UI can use its controls. Gate it behind your own authentication. Do not put provider API keys in browser code.

## Limitations

- The UI has no authentication or authorization. Protect the page and its data in your application.
- It shows and changes the objects in the same process. A browser app managing a server needs your own API between them.

## Related packages

- [`@aidex/admin`](https://github.com/getaidex/aidex/tree/main/packages/admin): the controller
- [`@aidex/admin-theme`](https://github.com/getaidex/aidex/tree/main/packages/admin-theme): tokens

## License

MIT. See [LICENSE](https://github.com/getaidex/aidex/blob/main/LICENSE).
