# `@aidex/guardrails` API reference

Version 2.0.0. These exports complement the [package README](https://github.com/getaidex/aidex/tree/main/packages/guardrails#readme), which covers installation, the main API and limitations.

| Export | Purpose |
| --- | --- |
| `GuardrailOutcome` | Result of `composeGuardrails` |
| `GuardrailWarning` | A non-blocking finding |
| `MimeAllowlistGuardrailConfig` | `allowedMimeTypes` and related options |
| `SchemaValidatorGuardrailConfig` | The JSON Schema to enforce |
| `SizeLimitGuardrailConfig` | Size limits |

## Declarations

```ts
interface GuardrailOutcome<T> {
    readonly result: GuardrailResult<T>;
    readonly value: T;
    readonly warnings: readonly GuardrailWarning[];
}

interface GuardrailWarning {
    readonly guardrail: string;
    readonly reason: string;
}

interface MimeAllowlistGuardrailConfig {
    readonly allowedMimeTypes: readonly string[];
}

interface SchemaValidatorGuardrailConfig {
    readonly schema: JsonSchema;
}

interface SizeLimitGuardrailConfig {
    readonly maxTotalBytes: number;
}
```
