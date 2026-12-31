# @aidex/guardrails

Composable input and output validators for Aidex Gateway.

[Documentation](https://getaidex.github.io/aidex/packages/guardrails) · [All packages](https://github.com/getaidex/aidex#package-ecosystem) · [Changelog](https://github.com/getaidex/aidex/blob/main/CHANGELOG.md) · [Issues](https://github.com/getaidex/aidex/issues)

This README documents version 2.0.0. `npm view @aidex/guardrails version` shows the version npm serves.

## When to use it

Use it to enforce size, MIME type or JSON Schema rules around model calls.

## Installation

```sh
npm install @aidex/guardrails
```

## Quick start

```ts
import { composeGuardrails, SizeLimitGuardrail, MimeAllowlistGuardrail } from '@aidex/guardrails';

const outcome = await composeGuardrails(
  [
    new SizeLimitGuardrail({ maxTotalBytes: 5_000_000 }),
    new MimeAllowlistGuardrail({ allowedMimeTypes: ['image/png', 'image/jpeg'] }),
  ],
  'Describe this product.',
  { executionId: 'exec-1', stage: 'input' },
);

console.log(outcome.result.decision); // allow
```

## Capabilities

- `SizeLimitGuardrail`, `MimeAllowlistGuardrail`, `SchemaValidatorGuardrail`
- Ordered composition with `composeGuardrails`
- Custom guardrails by implementing `Guardrail`

## API overview

The three guardrail classes, `composeGuardrails`, and the `Guardrail`, `GuardrailResult` and `GuardrailContext` types.

## Configuration

Pass guardrails to `GatewayExecutor` as `inputGuardrails` or `outputGuardrails`, or run them yourself.

## API reference

All other exports are described in the [`@aidex/guardrails` API reference](https://github.com/getaidex/aidex/blob/main/docs/api/guardrails.md).

## Compatibility

- **Runtime:** Isomorphic. Runs in Node.js and bundles for the browser.
- **Node.js:** >=20.19.0
- **Modules:** ESM and CommonJS, with TypeScript declarations

## Security

These are structural checks. They do not detect prompt injection, harmful content or personal data.

## Limitations

- No content moderation.
- Enforced only on the paths where you call or configure them.

## Related packages

- [`@aidex/gateway`](https://github.com/getaidex/aidex/tree/main/packages/gateway): runs guardrails around provider calls
- [`@aidex/observability`](https://github.com/getaidex/aidex/tree/main/packages/observability): records denials

## License

MIT. See [LICENSE](https://github.com/getaidex/aidex/blob/main/LICENSE).
