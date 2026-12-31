# @aidex/sdk

The developer-facing entry point to Aidex: AIBuilder and AI over the kernel, gateway, workflows and tools.

[Documentation](https://getaidex.github.io/aidex/packages/sdk) · [All packages](https://github.com/getaidex/aidex#package-ecosystem) · [Changelog](https://github.com/getaidex/aidex/blob/main/CHANGELOG.md) · [Issues](https://github.com/getaidex/aidex/issues)

This README documents version 2.0.0. `npm view @aidex/sdk version` shows the version npm serves.

`@aidex/sdk` assembles the kernel, registries and optional gateway so application code does not wire them by hand.

## When to use it

Use it to add AI features to application code. It is the recommended starting point.

## Installation

```sh
npm install @aidex/sdk @aidex/providers
```

## Quick start

```ts
import { AIBuilder } from '@aidex/sdk';
import { StubProvider } from '@aidex/providers';

// StubProvider runs offline. Swap in GeminiProvider, OpenAIProvider or ClaudeProvider.
const ai = new AIBuilder().provider(new StubProvider()).build();

console.log(await ai.text('Say hello to Aidex.'));
```

With a hosted model:

```ts
import { AIBuilder } from '@aidex/sdk';
import { GeminiProvider } from '@aidex/providers';

const ai = new AIBuilder()
  .provider(new GeminiProvider({ apiKey: process.env.GEMINI_API_KEY }))
  .build();

console.log(await ai.text('Say hello to Aidex in one short sentence.'));
```

## Capabilities

- Text generation with `ai.text()`
- Custom strategies with `ai.execute()`
- Engines, workflows, prompts and tools registered on the builder
- Cross-provider routing through `ai.gateway()`
- Feature Pack registration with `builder.use()`

## API overview

| Export | Purpose |
| --- | --- |
| `AIBuilder` | `provider()`, `plugin()`, `engine()`, `workflow()`, `prompt()`, `tool()`, `gateway()`, `use()`, `build()` |
| `AI` | `text()`, `execute()`, `engine()`, `workflow()`, `renderPrompt()`, `gateway()` |
| `EngineHandle`, `WorkflowHandle` | Scoped execution handles |

It also re-exports `AidexError`, `GatewayExecutor`, `Workflow`, `PromptRegistry`, `EngineCatalog` and `ToolRegistry`.

## Configuration

Configure through `AIBuilder`. A provider is required. Gateway options are the same as `GatewayExecutor` in `@aidex/gateway`.

## API reference

| Type | Purpose |
| --- | --- |
| `AIConfiguration` | What `AIBuilder` assembles: `provider` and optional `plugins` |
| `FeaturePackage` | A manifest for `builder.use()`: `name`, `version`, and optional `engines`, `prompts`, `plugins`, `metadata`, `workflows` |
| `AidexWorkflowContext` | The `provider`, `config`, `logger` and `metadata` given to SDK workflow handles |
| `EngineMetadata` | Engine description, re-exported from `@aidex/catalog` |

```ts
import { AIBuilder, type FeaturePackage } from '@aidex/sdk';
import { StubProvider } from '@aidex/providers';

const pack: FeaturePackage = {
  name: 'app',
  version: '1.0.0',
  prompts: [{ id: 'greeting', version: '1.0.0', template: 'Hello, {{name}}!' }],
};
const ai = new AIBuilder().provider(new StubProvider()).use(pack).build();
console.log(ai.renderPrompt('greeting', { name: 'Ada' })); // Hello, Ada!
```

All other exports are described in the [`@aidex/sdk` API reference](https://github.com/getaidex/aidex/blob/main/docs/api/sdk.md).

## Compatibility

- **Runtime:** Isomorphic. Runs in Node.js and bundles for the browser.
- **Node.js:** >=20.19.0
- **Modules:** ESM and CommonJS, with TypeScript declarations

## Security

Keep provider API keys on the server. Do not construct a hosted provider in browser code that ships a key.

## Limitations

- Your application owns authentication, authorization, storage and isolation.
- Model output is returned as generated. Validate it before acting on it.

## Related packages

- [`@aidex/core`](https://github.com/getaidex/aidex/tree/main/packages/core): the kernel underneath
- [`@aidex/providers`](https://github.com/getaidex/aidex/tree/main/packages/providers): provider implementations
- [`@aidex/gateway`](https://github.com/getaidex/aidex/tree/main/packages/gateway): routing, retry and fallback
- [`@aidex/workflow`](https://github.com/getaidex/aidex/tree/main/packages/workflow): multi-step orchestration

## License

MIT. See [LICENSE](https://github.com/getaidex/aidex/blob/main/LICENSE).
