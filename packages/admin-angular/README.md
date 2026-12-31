# @aidex/admin-angular

An Angular Signal-based AdminService for the AI Control Center.

[Documentation](https://getaidex.github.io/aidex/packages/admin-angular) · [All packages](https://github.com/getaidex/aidex#package-ecosystem) · [Changelog](https://github.com/getaidex/aidex/blob/main/CHANGELOG.md) · [Issues](https://github.com/getaidex/aidex/issues)

This README documents version 2.0.0. `npm view @aidex/admin-angular version` shows the version npm serves. The quick start imports `@aidex/admin/browser`, which needs 2.0.0 or later.

## When to use it

Use it in an Angular application, with `@aidex/admin-elements` for the UI.

## Installation

```sh
npm install @aidex/admin-angular @aidex/admin-elements @aidex/admin-theme
```

Peer dependency: `@angular/core` 21.

## Quick start

```ts
import { DestroyRef, inject } from '@angular/core';
import { AdminService } from '@aidex/admin-angular';
import type { AdminController } from '@aidex/admin/browser';

export class AdminPanel {
  readonly service: AdminService;

  constructor(controller: AdminController) {
    this.service = new AdminService(controller, inject(DestroyRef));
  }

  health() {
    return this.service.snapshot().health;
  }
}
```

## Capabilities

- `snapshot` as an Angular `Signal`
- Controller commands on the service
- Unsubscribes through `DestroyRef`

## API overview

`AdminService`. To render the full UI, import `@aidex/admin-elements`, add `CUSTOM_ELEMENTS_SCHEMA` and set the element's `controller` property.

## Compatibility

- **Runtime:** Browser, inside an Angular application.
- **Modules:** ESM and CommonJS, with TypeScript declarations

## Security

Anyone who can reach the UI can use its controls. Gate it behind your own authentication. Do not put provider API keys in browser code.

## Limitations

- The UI has no authentication or authorization. Protect the page and its data in your application.
- It shows and changes the objects in the same process. A browser app managing a server needs your own API between them.
- No Angular UI components of its own.

## Related packages

- [`@aidex/admin-elements`](https://github.com/getaidex/aidex/tree/main/packages/admin-elements): the UI
- [`@aidex/admin`](https://github.com/getaidex/aidex/tree/main/packages/admin): the controller

## License

MIT. See [LICENSE](https://github.com/getaidex/aidex/blob/main/LICENSE).
