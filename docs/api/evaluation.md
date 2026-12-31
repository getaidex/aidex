# `@aidex/evaluation` API reference

Version 2.0.0. These exports complement the [package README](https://github.com/getaidex/aidex/tree/main/packages/evaluation#readme), which covers installation, the main API and limitations.

| Export | Purpose |
| --- | --- |
| `BenchmarkCase` | A named function to benchmark, with optional scoring |
| `BenchmarkOptions` | `runs`, `pricing` and `now` |

## Declarations

```ts
interface BenchmarkCase<TResult = unknown> {
    readonly name: string;
    execute(): Promise<TResult>;
    scoreOutput?(result: TResult): number;
    estimateTokens?(result: TResult): {
        inputTokens: number;
        outputTokens: number;
    };
}

interface BenchmarkOptions {
    readonly runs?: number;
    readonly pricing?: {
        inputPricePerMillion: number;
        outputPricePerMillion: number;
    };
    readonly now?: () => number;
}
```
