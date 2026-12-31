# `@aidex/ai-control` API reference

Version 2.0.0. These exports complement the [package README](https://github.com/getaidex/aidex/tree/main/packages/ai-control#readme), which covers installation, the main API and limitations.

| Export | Purpose |
| --- | --- |
| `AIControlState` | The `enabled` flag and feature overrides |
| `AIFeatureControl` | Contract to implement your own switch |
| `InMemoryAIFeatureControlConfig` | Options of `InMemoryAIFeatureControl` |

## Declarations

```ts
interface AIControlState {
    readonly enabled: boolean;
    readonly features: Readonly<Record<string, boolean>>;
}

interface AIFeatureControl {
    isEnabled(feature?: string): boolean;
    setEnabled(enabled: boolean): void;
    setFeatureEnabled(feature: string, enabled: boolean): void;
    clearFeatureOverride(feature: string): void;
    getState(): AIControlState;
}

interface InMemoryAIFeatureControlConfig {
    enabled?: boolean;
    store?: FeatureControlStore;
}
```
