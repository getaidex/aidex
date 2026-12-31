# `@aidex/connections` API reference

Version 2.0.0. These exports complement the [package README](https://github.com/getaidex/aidex/tree/main/packages/connections#readme), which covers installation, the main API and limitations.

| Export | Purpose |
| --- | --- |
| `ConnectionHealthCheckOptions` | Options of a health check |
| `ConnectionHealthCheckResult` | Outcome of a health check |
| `ConnectionManagerConfig` | Constructor options of `ConnectionManager` |
| `RegisterConnectionInput` | Arguments of `register` |
| `ResolveOptions` | Options of `resolve` |
| `StoredConnectionRecord` | What a `ConnectionStore` saves, including secrets |
| `UpdateConnectionInput` | Arguments of an update |

## Declarations

```ts
interface ConnectionHealthCheckOptions {
    executionId?: string;
    signal?: AbortSignal;
}

type ConnectionHealthCheckResult = {
    readonly supported: true;
    readonly health: ProviderHealth;
} | {
    readonly supported: false;
    readonly reason: string;
};

interface ConnectionManagerConfig {
    store?: ConnectionStore;
}

interface RegisterConnectionInput {
    id: string;
    providerType: string;
    config: Record<string, unknown>;
    enabled?: boolean;
    metadata?: Metadata;
}

interface ResolveOptions {
    executionId?: string;
}

interface StoredConnectionRecord {
    readonly id: string;
    readonly providerType: string;
    readonly config: Record<string, unknown>;
    readonly enabled: boolean;
    readonly metadata?: Metadata;
}

interface UpdateConnectionInput {
    config?: Record<string, unknown>;
    enabled?: boolean;
    metadata?: Metadata;
}
```
