# `@aidex/mcp-aidex` API reference

Version 2.0.0. These exports complement the [package README](https://github.com/getaidex/aidex/tree/main/packages/mcp-aidex#readme), which covers installation, the main API and limitations.

| Export | Purpose |
| --- | --- |
| `ToolToMCPToolAdapterConfig` | Tool registry adapter options, including fixed permission grants |

## Declarations

```ts
interface ToolToMCPToolAdapterConfig {
    readonly registry: ToolRegistry;
    readonly toolId: string;
    readonly name?: string;
    readonly description?: string;
    readonly inputSchema?: Record<string, unknown>;
    readonly grantedPermissions?: readonly string[];
}
```
