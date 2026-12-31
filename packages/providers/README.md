# @aidex/providers

Provider implementations for Gemini, OpenAI, Claude and OpenRouter behind one Aidex Provider contract.

[Documentation](https://getaidex.github.io/aidex/packages/providers) · [All packages](https://github.com/getaidex/aidex#package-ecosystem) · [Changelog](https://github.com/getaidex/aidex/blob/main/CHANGELOG.md) · [Issues](https://github.com/getaidex/aidex/issues)

This README documents version 2.0.0. `npm view @aidex/providers version` shows the version npm serves. `@aidex/providers/contracts` needs 2.0.0 or later.

## When to use it

Use it to call a hosted model, or as the reference when implementing your own `Provider`.

## Installation

```sh
npm install @aidex/providers
```

The vendor SDKs (`@google/genai`, `openai`, `@anthropic-ai/sdk`) are installed as dependencies.

## Quick start

```ts
import { StubProvider, ProviderCapability, createProviderCapabilities } from '@aidex/providers';

const provider = new StubProvider(); // offline, deterministic
const response = await provider.generate({ content: 'hello' });
console.log(response.content);

createProviderCapabilities([ProviderCapability.TextGeneration]);
```

A hosted provider:

```ts
import { ClaudeProvider } from '@aidex/providers';

const provider = new ClaudeProvider({ apiKey: process.env.ANTHROPIC_API_KEY });
const { content } = await provider.generate({ content: 'Name three primary colours.' });
console.log(content);
```

## Capabilities

- `GeminiProvider`, `OpenAIProvider`, `ClaudeProvider`, `OpenRouterProvider`, `StubProvider`
- Capability declaration and checks
- Multimodal content, tool calling and structured output, where the provider supports them
- A typed `ProviderError` hierarchy for authentication, rate limit, availability and request errors

## API overview

| Export | Purpose |
| --- | --- |
| Provider classes | Implement `Provider` from `@aidex/core` |
| `toToolDeclarations`, `resolveToolCalls` | Tool-calling round trips |
| `validateAgainstSchema` | JSON Schema validation |
| `ProviderError` and subclasses | Error handling |

`@aidex/providers/contracts` exposes only the errors, health contract and schema validator, with no vendor SDK.

## Configuration

Each provider takes a config object with `apiKey` and optional model and pricing settings. Your editor shows the exact fields from the shipped types.

## API reference

| Type | Purpose |
| --- | --- |
| `CapableProvider` | A `Provider` with `getCapabilities()` |
| `ProviderCapabilities` | A boolean for each `ProviderCapability` |
| `ConversationTurn` | One `user`, `assistant` or `tool` turn with content parts, used in tool-calling round trips |

| Error | When |
| --- | --- |
| `ProviderAuthenticationError` | The key was rejected |
| `ProviderRateLimitError` | The vendor limited the request |
| `ProviderUnavailableError`, `TimeoutError` | The vendor did not answer usably |
| `ProviderInvalidRequestError`, `UnsupportedContentError` | The request or content type is not accepted |

All extend `ProviderError`.

```ts
import { StubProvider, ProviderError, ProviderRateLimitError } from '@aidex/providers';

try {
  await new StubProvider().generate({ content: 'hi' });
} catch (error) {
  if (error instanceof ProviderRateLimitError) console.log('retry later');
  else if (error instanceof ProviderError) console.log(error.message);
  else throw error;
}
```

All other exports are described in the [`@aidex/providers` API reference](https://github.com/getaidex/aidex/blob/main/docs/api/providers.md).

## Compatibility

- **Runtime:** Node.js server. `@aidex/providers/contracts` also bundles for the browser.
- **Node.js:** >=20.19.0
- **Modules:** ESM and CommonJS, with TypeScript declarations

## Security

API keys are secrets. Read them from the environment or a secret manager on the server. Prompts and attachments are sent to the vendor you select.

## Limitations

- Features differ by vendor and model. Check capabilities before relying on one.
- Vendor usage is billed by the vendor. Aidex does not make third-party models free.

## Related packages

- [`@aidex/gateway`](https://github.com/getaidex/aidex/tree/main/packages/gateway): route across providers
- [`@aidex/connections`](https://github.com/getaidex/aidex/tree/main/packages/connections): manage named provider configurations
- [`@aidex/tools`](https://github.com/getaidex/aidex/tree/main/packages/tools): tools that models can call

## License

MIT. See [LICENSE](https://github.com/getaidex/aidex/blob/main/LICENSE).
