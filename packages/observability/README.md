# @aidex/observability

Execution events, timing, token and cost tracking for Aidex applications.

[Documentation](https://getaidex.github.io/aidex/packages/observability) · [All packages](https://github.com/getaidex/aidex#package-ecosystem) · [Changelog](https://github.com/getaidex/aidex/blob/main/CHANGELOG.md) · [Issues](https://github.com/getaidex/aidex/issues)

This README documents version 2.0.0. `npm view @aidex/observability version` shows the version npm serves.

## When to use it

Use it to record what each AI execution did, how long it took and what it cost.

## Installation

```sh
npm install @aidex/observability
```

## Quick start

```ts
import { ObservabilityBus } from '@aidex/observability';

const bus = new ObservabilityBus();
bus.subscribe((event) => console.log(event.event, event.metadata));

bus.trackTokens({ executionId: 'exec-1', inputTokens: 120, outputTokens: 40 });
console.log(bus.getTimeline().length); // 1
```

## Capabilities

- Publish and subscribe event bus with a timeline
- Token, cost, duration, retry and error tracking
- Routing attempt and guardrail denial events from the gateway
- `estimateCost` from your own price table

## API overview

`ObservabilityBus`, `ExecutionMetrics`, `ExecutionLogger`, `Timeline`, `CapabilityExecutionRecorder`, `estimateCost`.

## API reference

| Export | Values or purpose |
| --- | --- |
| `ObservabilityEventName` | `tokens`, `cost`, `duration`, `provider`, `engine`, `workflow`, `error`, `retry`, `routing`, `attempt`, `guardrail` |
| `AttemptOutcome` | `success`, `retry`, `fallback`, `exhausted` |
| `GuardrailDenialStage` | `input`, `output` |
| `RoutingCandidateInfo` | A `providerType` and `modelId` pair |

```ts
import { ObservabilityBus, ObservabilityEventName } from '@aidex/observability';

new ObservabilityBus().subscribe((event) => {
  if (event.event === ObservabilityEventName.ERROR) console.error(event.metadata);
});
```

All other exports are described in the [`@aidex/observability` API reference](https://github.com/getaidex/aidex/blob/main/docs/api/observability.md).

## Compatibility

- **Runtime:** Isomorphic. Runs in Node.js and bundles for the browser.
- **Node.js:** >=20.19.0
- **Modules:** ESM and CommonJS, with TypeScript declarations

## Security

Event metadata is whatever callers attach. Do not attach prompts, responses or secrets if events are logged or exported.

## Limitations

- The timeline is in memory. Forward events to your own telemetry system to keep them.
- Cost is an estimate from the prices you supply, not a bill.

## Related packages

- [`@aidex/gateway`](https://github.com/getaidex/aidex/tree/main/packages/gateway): emits routing events
- [`@aidex/admin`](https://github.com/getaidex/aidex/tree/main/packages/admin): renders these events

## License

MIT. See [LICENSE](https://github.com/getaidex/aidex/blob/main/LICENSE).
