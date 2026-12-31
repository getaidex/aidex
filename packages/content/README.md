# @aidex/content

Typed engines and workflows for generating and editing written content.

[Documentation](https://getaidex.github.io/aidex/packages/content) · [All packages](https://github.com/getaidex/aidex#package-ecosystem) · [Changelog](https://github.com/getaidex/aidex/blob/main/CHANGELOG.md) · [Issues](https://github.com/getaidex/aidex/issues)

This README documents version 2.0.0. `npm view @aidex/content version` shows the version npm serves.

A Feature Pack: engine ids, typed requests and results, and multi-step workflows built on the public Aidex contracts.

## When to use it

Use it for rewriting, translating, summarizing, SEO copy, blog, email and social drafts.

## Installation

```sh
npm install @aidex/content @aidex/providers
```

## Quick start

```ts
import { ContentRewriteEngine } from '@aidex/content';
import { GeminiProvider } from '@aidex/providers';

const provider = new GeminiProvider({ apiKey: process.env.GEMINI_API_KEY });

const result = await new ContentRewriteEngine().execute({
  config: { provider },
  provider,
  request: { strategy: 'content.rewrite', input: { content: 'Our product is good.', instructions: 'Make it specific.' } },
});

console.log(result.rewrittenContent);
```

## Capabilities

- 14 provider-backed engines
- 6 workflows, including article, blog, email, social, product launch and repurposing
- Typed results parsed from model output

## Engines

| Engine id | What it does |
| --- | --- |
| `content.generate` | Generates new content from a topic using the configured AI provider. |
| `content.rewrite` | Rewrites existing content using the configured AI provider. |
| `content.expand` | Expands existing content with more detail using the configured AI provider. |
| `content.shorten` | Shortens existing content using the configured AI provider. |
| `content.translate` | Translates content into a target language using the configured AI provider. |
| `content.summarize` | Summarizes existing content using the configured AI provider. |
| `content.tone` | Adjusts the tone of existing content using the configured AI provider. |
| `content.seo` | SEO-optimizes existing content using the configured AI provider. |
| `content.blog` | Generates a blog post from a topic using the configured AI provider. |
| `content.email` | Generates an email for a given purpose using the configured AI provider. |
| `content.social` | Generates a social media post from a topic using the configured AI provider. |
| `content.product-description` | Generates a product description using the configured AI provider. |
| `content.headline` | Generates headline variants for a topic using the configured AI provider. |
| `content.tagline` | Generates tagline variants for a brand using the configured AI provider. |

## API overview

Each engine id has a matching `…Engine` class, request and result types and a response parser. `CONTENT_FEATURE_PACKAGE` registers engines, prompts and workflows on `AIBuilder.use()`, and `CONTENT_ENGINE_METADATA` feeds `@aidex/catalog`.

## Configuration

Engines take an optional config object, for example pricing for cost estimates and an observability bus. Any `Provider` works.

## API reference

The [`@aidex/content` API reference](https://github.com/getaidex/aidex/blob/main/docs/api/content.md) covers every export: engine identifiers, request and result types, workflows, strategies, configuration, constants, the feature package manifest and typed errors.

## Compatibility

- **Runtime:** Isomorphic. Runs in Node.js and bundles for the browser.
- **Node.js:** >=20.19.0
- **Modules:** ESM and CommonJS, with TypeScript declarations

## Security

Input you pass is sent to the configured provider. Model output is untrusted: validate it before rendering or acting on it.

## Limitations

- Output quality and factual accuracy depend on the model.
- A response the parser cannot read throws `UnparsableProviderResponseError`.

## Related packages

- [`@aidex/providers`](https://github.com/getaidex/aidex/tree/main/packages/providers): model providers
- [`@aidex/sdk`](https://github.com/getaidex/aidex/tree/main/packages/sdk): register the pack with `use()`
- [`@aidex/catalog`](https://github.com/getaidex/aidex/tree/main/packages/catalog): engine discovery

## License

MIT. See [LICENSE](https://github.com/getaidex/aidex/blob/main/LICENSE).
