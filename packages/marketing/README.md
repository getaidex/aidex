# @aidex/marketing

Typed engines and workflows for campaign planning, SEO, social, email and analytics drafts.

[Documentation](https://getaidex.github.io/aidex/packages/marketing) · [All packages](https://github.com/getaidex/aidex#package-ecosystem) · [Changelog](https://github.com/getaidex/aidex/blob/main/CHANGELOG.md) · [Issues](https://github.com/getaidex/aidex/issues)

This README documents version 2.0.0. `npm view @aidex/marketing version` shows the version npm serves.

## When to use it

Use it to draft campaign plans and marketing copy from structured input.

## Installation

```sh
npm install @aidex/marketing @aidex/providers
```

## Quick start

```ts
import { SeoMetaEngine } from '@aidex/marketing';
import { GeminiProvider } from '@aidex/providers';

const provider = new GeminiProvider({ apiKey: process.env.GEMINI_API_KEY });

const result = await new SeoMetaEngine().execute({
  config: { provider },
  provider,
  request: { strategy: 'marketing.seo.meta', input: { content: 'A modular TypeScript platform for AI applications.' } },
});

console.log(result.title);
```

## Capabilities

- 14 provider-backed engines
- Campaign, social, email, SEO and analytics workflows

## Engines

| Engine id | What it does |
| --- | --- |
| `marketing.campaign.plan` | Plans a marketing campaign — objectives, channels, and summary — from a creative brief. |
| `marketing.campaign.brief` | Generates a formal campaign brief document from a raw creative idea. |
| `marketing.campaign.calendar` | Plans a day-by-day content and activity calendar for an already-planned campaign. |
| `marketing.seo.keywords` | Generates a keyword list with estimated volume and difficulty from a topic brief. |
| `marketing.seo.meta` | Generates an SEO title and meta description from existing page content. |
| `marketing.seo.audit` | Audits an existing page or URL for SEO issues and produces a scored report. |
| `marketing.social.caption` | Generates a social media post caption from a creative brief. |
| `marketing.social.hashtags` | Generates a relevant hashtag set for a social media post from a creative brief. |
| `marketing.social.schedule` | Plans a publish schedule for a set of already-written social media posts. |
| `marketing.email.subject` | Generates email subject line variants from a creative brief. |
| `marketing.email.copy` | Generates a subject line and body copy for a marketing email from a creative brief. |
| `marketing.email.sequence` | Generates a multi-step email drip sequence from a creative brief. |
| `marketing.analytics.summary` | Summarizes a set of marketing metrics into a short narrative summary with highlights. |
| `marketing.analytics.insights` | Derives actionable insights and recommendations from a set of marketing metrics. |

## API overview

Each engine id has a matching `…Engine` class, request and result types and a response parser. `MARKETING_FEATURE_PACKAGE` registers engines, prompts and workflows on `AIBuilder.use()`, and `MARKETING_ENGINE_METADATA` feeds `@aidex/catalog`.

## Configuration

Engines take an optional config object, for example pricing for cost estimates and an observability bus. Any `Provider` works.

## API reference

The [`@aidex/marketing` API reference](https://github.com/getaidex/aidex/blob/main/docs/api/marketing.md) covers every export: engine identifiers, request and result types, workflows, strategies, configuration, constants, the feature package manifest and typed errors.

## Compatibility

- **Runtime:** Isomorphic. Runs in Node.js and bundles for the browser.
- **Node.js:** >=20.19.0
- **Modules:** ESM and CommonJS, with TypeScript declarations

## Security

Input you pass is sent to the configured provider. Model output is untrusted: validate it before rendering or acting on it.

## Limitations

- Produces drafts and plans. It does not publish, schedule or send anything.
- Analytics engines summarize the data you provide. They collect none.

## Related packages

- [`@aidex/providers`](https://github.com/getaidex/aidex/tree/main/packages/providers): model providers
- [`@aidex/sdk`](https://github.com/getaidex/aidex/tree/main/packages/sdk): register the pack with `use()`
- [`@aidex/catalog`](https://github.com/getaidex/aidex/tree/main/packages/catalog): engine discovery

## License

MIT. See [LICENSE](https://github.com/getaidex/aidex/blob/main/LICENSE).
