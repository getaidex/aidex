# `@aidex/core` API reference

Version 2.0.0. These exports complement the [package README](https://github.com/getaidex/aidex/tree/main/packages/core#readme), which covers installation, the main API and limitations.

| Export | Purpose |
| --- | --- |
| `AidexConfig` | Constructor options of `Aidex` |
| `AidexErrorOptions` | Options of `AidexError` |
| `AidexOptions` | Per-request generation options |
| `AidexRequest` | What `execute` receives |
| `ContentPart` | One part of multimodal content |
| `ContentSource` | Where a media part comes from |
| `ExecutionContext` | What strategies and plugins receive |
| `ILogger` | Logger contract |
| `Metadata` | Free-form key and value data |
| `ModalityKind` | `text`, `image`, `file`, `audio`, `video`, `tool_use` or `tool_result` |
| `NormalizedContent` | Result of `normalizeContent` |
| `Prompt` | What a provider receives |
| `ProviderResponse` | What a provider returns |

## Declarations

```ts
interface AidexConfig {
    name?: string;
    version?: string;
    provider: Provider;
    logger?: ILogger;
    plugins?: Plugin[];
    metadata?: Metadata;
}

interface AidexErrorOptions {
    code?: string;
    executionId?: string;
    cause?: unknown;
}

interface AidexOptions {
    timeout?: number;
    signal?: AbortSignal;
    stream?: boolean;
    debug?: boolean;
    executionId?: string;
    [key: string]: unknown;
}

interface AidexRequest<TContext = unknown> {
    strategy: string;
    input?: unknown;
    context?: TContext;
    metadata?: Metadata;
    options?: AidexOptions;
    executionId?: string;
}

type ContentPart = {
    readonly type: 'text';
    readonly text: string;
} | {
    readonly type: 'image';
    readonly source: ContentSource;
    readonly mimeType: string;
} | {
    readonly type: 'file';
    readonly source: ContentSource;
    readonly mimeType: string;
    readonly filename?: string;
} | {
    readonly type: 'audio';
    readonly source: ContentSource;
    readonly mimeType: string;
} | {
    readonly type: 'video';
    readonly source: ContentSource;
    readonly mimeType: string;
} | {
    readonly type: 'tool_use';
    readonly id: string;
    readonly name: string;
    readonly input: unknown;
} | {
    readonly type: 'tool_result';
    readonly toolUseId: string;
    readonly content: string | readonly ContentPart[];
    readonly isError?: boolean;
};

type ContentSource = {
    readonly kind: 'inline';
    readonly data: string;
} | {
    readonly kind: 'url';
    readonly url: string;
};

interface ExecutionContext<TContext = unknown> {
    config: AidexConfig;
    provider: Provider;
    logger?: ILogger;
    request?: AidexRequest<TContext>;
    metadata?: Metadata;
    executionId?: string;
}

interface ILogger {
    debug(...args: unknown[]): void;
    info(...args: unknown[]): void;
    warn(...args: unknown[]): void;
    error(...args: unknown[]): void;
}

type Metadata = Record<string, unknown>;

type ModalityKind = 'text' | 'image' | 'file' | 'audio' | 'video' | 'tool_use' | 'tool_result';

interface NormalizedContent {
    readonly parts: readonly ContentPart[];
    readonly modalities: readonly ModalityKind[];
}

interface Prompt {
    readonly content: string | readonly ContentPart[];
    readonly metadata?: Metadata;
}

interface ProviderResponse {
    readonly content: string;
    readonly structuredContent?: readonly ContentPart[];
    readonly toolCalls?: readonly Extract<ContentPart, {
        type: 'tool_use';
    }>[];
    readonly raw?: unknown;
    readonly metadata?: Metadata;
}
```
