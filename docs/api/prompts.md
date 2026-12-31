# `@aidex/prompts` API reference

Version 2.0.0. These exports complement the [package README](https://github.com/getaidex/aidex/tree/main/packages/prompts#readme), which covers installation, the main API and limitations.

| Export | Purpose |
| --- | --- |
| `PromptTemplate` | `id`, `version`, `template`, and optional `variables` and `locale` |

## Declarations

```ts
interface PromptTemplate {
    readonly id: string;
    readonly version: string;
    readonly template: string;
    readonly variables?: readonly string[];
    readonly locale?: string;
}
```
