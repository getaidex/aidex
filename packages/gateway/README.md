# @aidex/gateway

Cross-provider routing, retry and fallback for Aidex, with optional guardrails.

[Documentation](https://getaidex.github.io/aidex/packages/gateway) · [All packages](https://github.com/getaidex/aidex#package-ecosystem) · [Changelog](https://github.com/getaidex/aidex/blob/main/CHANGELOG.md) · [Issues](https://github.com/getaidex/aidex/issues)

This README documents version 2.0.0. `npm view @aidex/gateway version` shows the version npm serves.

The gateway selects candidates from a model catalog and executes them with retry and fallback. You supply how a candidate becomes a live provider.

## When to use it

Use it when one request may be served by several models or vendors, or must survive transient failures.

## Installation

```sh
npm install @aidex/gateway @aidex/catalog @aidex/providers
```

## Quick start

```ts
import { GatewayExecutor, DefaultRetryPolicy, DefaultFallbackPolicy } from '@aidex/gateway';
import { StubProvider } from '@aidex/providers';

const executor = new GatewayExecutor({
  retryPolicy: new DefaultRetryPolicy(),
  fallbackPolicy: new DefaultFallbackPolicy(),
  resolveProvider: () => new StubProvider(),
});

const response = await executor.execute({
  candidates: [{ providerType: 'stub', modelId: 'stub-1' }],
  prompt: { content: 'Hello' },
});
console.log(response.content);
```

## Capabilities

- Capability-aware candidate selection from `ModelCatalog`
- Retry of transient errors and fallback across candidates
- Input and output guardrails through `executeWithGuardrails()`
- Routing and attempt events on an `ObservabilityBus`
- Available from the SDK as `ai.gateway()`

## API overview

| Export | Purpose |
| --- | --- |
| `GatewayExecutor` | `execute()`, `executeWithGuardrails()` |
| `DefaultRoutingPolicy`, `DefaultRetryPolicy`, `DefaultFallbackPolicy` | Replaceable policies |
| `GatewayExhaustedError`, `NoCapableCandidateError`, `GuardrailDeniedError` | Errors |

## Configuration

`new GatewayExecutor({ retryPolicy, fallbackPolicy, resolveProvider, inputGuardrails?, ... })`. Guardrails apply only when you pass them.

## API reference

`RoutingCapabilityRequirements` is what a routing request asks of a model. It is `ModelCatalogFilter` from `@aidex/catalog` without `providerType` and `status`.

```ts
import { DefaultRoutingPolicy, type RoutingCapabilityRequirements } from '@aidex/gateway';
import { ModelCatalog } from '@aidex/catalog';

const capabilities: RoutingCapabilityRequirements = { structuredOutput: true };
console.log(new DefaultRoutingPolicy().selectCandidates({ capabilities }, new ModelCatalog()));
```

All other exports are described in the [`@aidex/gateway` API reference](https://github.com/getaidex/aidex/blob/main/docs/api/gateway.md).

## Compatibility

- **Runtime:** Isomorphic. Runs in Node.js and bundles for the browser.
- **Node.js:** >=20.19.0
- **Modules:** ESM and CommonJS, with TypeScript declarations

## Security

Guardrails are checks you configure, not a security boundary. A fallback can send the same prompt to another vendor, so list only candidates that may receive the data.

## Limitations

- No connection or credential management. See `@aidex/connections`.
- No streaming orchestration.

## Related packages

- [`@aidex/catalog`](https://github.com/getaidex/aidex/tree/main/packages/catalog): model metadata
- [`@aidex/guardrails`](https://github.com/getaidex/aidex/tree/main/packages/guardrails): validators
- [`@aidex/observability`](https://github.com/getaidex/aidex/tree/main/packages/observability): events and cost

## License

MIT. See [LICENSE](https://github.com/getaidex/aidex/blob/main/LICENSE).
