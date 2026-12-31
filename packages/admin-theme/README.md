# @aidex/admin-theme

Light, dark and system design tokens for the AI Control Center, as CSS custom properties.

[Documentation](https://getaidex.github.io/aidex/packages/admin-theme) · [All packages](https://github.com/getaidex/aidex#package-ecosystem) · [Changelog](https://github.com/getaidex/aidex/blob/main/CHANGELOG.md) · [Issues](https://github.com/getaidex/aidex/issues)

This README documents version 2.0.0. `npm view @aidex/admin-theme version` shows the version npm serves.

## When to use it

Use it with any Control Center UI package, or to style your own views consistently.

## Installation

```sh
npm install @aidex/admin-theme
```

## Quick start

```ts
import '@aidex/admin-theme/tokens.css';
```

```html
<html data-theme="dark"></html>
```

## Capabilities

- Colour, spacing, radius and typography tokens
- System theme by default, with light and dark overrides
- Typed token names for programmatic use

## API overview

`@aidex/admin-theme/tokens.css`, and `ADMIN_THEME_TOKENS` with the `AdminThemeToken` type.

## Configuration

Override any `--aidex-*` custom property in your own stylesheet.

## Compatibility

- **Runtime:** Browser CSS. The TypeScript export works anywhere.
- **Modules:** ESM and CommonJS, with TypeScript declarations

## Security

Static CSS and constants. No runtime behavior.

## Limitations

- No components and no theme manager.

## Related packages

- [`@aidex/admin-elements`](https://github.com/getaidex/aidex/tree/main/packages/admin-elements): Web Components UI
- [`@aidex/admin-react`](https://github.com/getaidex/aidex/tree/main/packages/admin-react): React UI

## License

MIT. See [LICENSE](https://github.com/getaidex/aidex/blob/main/LICENSE).
