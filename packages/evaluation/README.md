# @aidex/evaluation

Benchmark AI calls for success rate, latency, cost and your own quality score.

[Documentation](https://getaidex.github.io/aidex/packages/evaluation) · [All packages](https://github.com/getaidex/aidex#package-ecosystem) · [Changelog](https://github.com/getaidex/aidex/blob/main/CHANGELOG.md) · [Issues](https://github.com/getaidex/aidex/issues)

This README documents version 2.0.0. `npm view @aidex/evaluation version` shows the version npm serves.

## When to use it

Use it to compare providers, models or prompts with repeatable cases.

## Installation

```sh
npm install @aidex/evaluation
```

## Quick start

```ts
import { Evaluator } from '@aidex/evaluation';

const [summary] = await new Evaluator().compare(
  [{ name: 'baseline', execute: async () => 'ok', scoreOutput: (r) => (r === 'ok' ? 1 : 0) }],
  { runs: 3 },
);

console.log(summary?.successRate, summary?.averageQualityScore); // 1 1
```

## Capabilities

- Repeated runs with failures captured rather than thrown
- Average latency, quality score and cost per case
- Side-by-side comparison with `compare()`

## API overview

`Evaluator` with `run(case, options)` and `compare(cases, options)`.

## Configuration

`runs`, `pricing` (`inputPricePerMillion`, `outputPricePerMillion`) and an injectable `now` clock. Cost needs both `pricing` and `estimateTokens()` on the case.

## API reference

`run()` returns a `BenchmarkSummary`: `caseName`, `runs` (one `BenchmarkResult` each), `successRate`, and `averageDurationMs`, `averageQualityScore` and `averageCost` when the runs produced them.

All other exports are described in the [`@aidex/evaluation` API reference](https://github.com/getaidex/aidex/blob/main/docs/api/evaluation.md).

## Compatibility

- **Runtime:** Isomorphic. Runs in Node.js and bundles for the browser.
- **Node.js:** >=20.19.0
- **Modules:** ESM and CommonJS, with TypeScript declarations

## Security

Cases run arbitrary functions you provide, with full process trust.

## Limitations

- No built-in quality judge. You write `scoreOutput()`.
- No report storage.

## Related packages

- [`@aidex/observability`](https://github.com/getaidex/aidex/tree/main/packages/observability): cost estimation

## License

MIT. See [LICENSE](https://github.com/getaidex/aidex/blob/main/LICENSE).
