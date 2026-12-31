# `@aidex/content` API reference

Version 2.0.0. Start with the [package README](https://github.com/getaidex/aidex/tree/main/packages/content#readme) for installation and a quick start. Every export of `@aidex/content` is described here.

## Contents

- [Request, result and error handling](#request-result-and-error-handling)
- [Engines](#engines)
- [Workflows](#workflows)
- [Configuration](#configuration)
- [Shared types](#shared-types)
- [Manifest, metadata and identifiers](#manifest-metadata-and-identifiers)
- [Typed errors](#typed-errors)

## Request, result and error handling

```ts
import { ContentRewriteEngine, InvalidContentEngineInputError, UnparsableProviderResponseError, type ContentRewriteRequest, type ContentRewriteResult } from '@aidex/content';
import { GeminiProvider, ProviderError } from '@aidex/providers';

const provider = new GeminiProvider({ apiKey: process.env.GEMINI_API_KEY });
const input: ContentRewriteRequest = { content: 'Our product is good.', instructions: 'Make it specific.' };

try {
  const result: ContentRewriteResult = await new ContentRewriteEngine().execute({
    config: { provider },
    provider,
    request: { strategy: 'content.rewrite', input },
  });
  console.log(result.rewrittenContent);
} catch (error) {
  if (error instanceof InvalidContentEngineInputError) console.error('Fix the request:', error.message);
  else if (error instanceof UnparsableProviderResponseError) console.error('Unreadable answer:', error.strategyName);
  else if (error instanceof ProviderError) console.error('Provider failed:', error.message);
  else throw error;
}
```

## Engines

Each engine validates the request, renders a registered prompt, calls `context.provider` and parses the answer. The matching strategy does the same work for kernel dispatch: construct it with a `PromptRegistry` and register it on `Aidex` or `AIBuilder`. Parsers turn a `ProviderResponse` into the result type.

### `content.generate`

Generates new content from a topic using the configured AI provider.

Engine `ContentGenerateEngine`, strategy `ContentGenerateStrategy`, parser `parseContentGenerateResponse`, prompt `CONTENT_GENERATE_PROMPT` (id `CONTENT_GENERATE_PROMPT_ID`).

```ts
interface ContentGenerateRequest {
    readonly topic: string;
    readonly keywords?: readonly string[];
    readonly tone?: string;
    readonly length?: number;
}

interface ContentGenerateResult {
    readonly content: string;
}
```

### `content.rewrite`

Rewrites existing content using the configured AI provider.

Engine `ContentRewriteEngine`, strategy `ContentRewriteStrategy`, parser `parseContentRewriteResponse`, prompt `CONTENT_REWRITE_PROMPT` (id `CONTENT_REWRITE_PROMPT_ID`).

```ts
interface ContentRewriteRequest {
    readonly content: string;
    readonly instructions?: string;
}

interface ContentRewriteResult {
    readonly rewrittenContent: string;
}
```

### `content.expand`

Expands existing content with more detail using the configured AI provider.

Engine `ContentExpandEngine`, strategy `ContentExpandStrategy`, parser `parseContentExpandResponse`, prompt `CONTENT_EXPAND_PROMPT` (id `CONTENT_EXPAND_PROMPT_ID`).

```ts
interface ContentExpandRequest {
    readonly content: string;
    readonly targetLength?: number;
}

interface ContentExpandResult {
    readonly expandedContent: string;
}
```

### `content.shorten`

Shortens existing content using the configured AI provider.

Engine `ContentShortenEngine`, strategy `ContentShortenStrategy`, parser `parseContentShortenResponse`, prompt `CONTENT_SHORTEN_PROMPT` (id `CONTENT_SHORTEN_PROMPT_ID`).

```ts
interface ContentShortenRequest {
    readonly content: string;
    readonly targetLength?: number;
}

interface ContentShortenResult {
    readonly shortenedContent: string;
}
```

### `content.translate`

Translates content into a target language using the configured AI provider.

Engine `ContentTranslateEngine`, strategy `ContentTranslateStrategy`, parser `parseContentTranslateResponse`, prompt `CONTENT_TRANSLATE_PROMPT` (id `CONTENT_TRANSLATE_PROMPT_ID`).

```ts
interface ContentTranslateRequest {
    readonly content: string;
    readonly targetLanguage: string;
    readonly sourceLanguage?: string;
}

interface ContentTranslateResult {
    readonly translatedContent: string;
    readonly detectedSourceLanguage?: string;
}
```

### `content.summarize`

Summarizes existing content using the configured AI provider.

Engine `ContentSummarizeEngine`, strategy `ContentSummarizeStrategy`, parser `parseContentSummarizeResponse`, prompt `CONTENT_SUMMARIZE_PROMPT` (id `CONTENT_SUMMARIZE_PROMPT_ID`).

```ts
interface ContentSummarizeRequest {
    readonly content: string;
    readonly maxLength?: number;
}

interface ContentSummarizeResult {
    readonly summary: string;
}
```

### `content.tone`

Adjusts the tone of existing content using the configured AI provider.

Engine `ContentToneEngine`, strategy `ContentToneStrategy`, parser `parseContentToneResponse`, prompt `CONTENT_TONE_PROMPT` (id `CONTENT_TONE_PROMPT_ID`).

```ts
interface ContentToneRequest {
    readonly content: string;
    readonly tone: string;
}

interface ContentToneResult {
    readonly content: string;
}
```

### `content.seo`

SEO-optimizes existing content using the configured AI provider.

Engine `ContentSeoEngine`, strategy `ContentSeoStrategy`, parser `parseContentSeoResponse`, prompt `CONTENT_SEO_PROMPT` (id `CONTENT_SEO_PROMPT_ID`).

```ts
interface ContentSeoRequest {
    readonly content: string;
    readonly targetKeywords?: readonly string[];
}

interface ContentSeoResult {
    readonly optimizedContent: string;
    readonly suggestedKeywords?: readonly string[];
    readonly metaDescription?: string;
}
```

### `content.blog`

Generates a blog post from a topic using the configured AI provider.

Engine `ContentBlogEngine`, strategy `ContentBlogStrategy`, parser `parseContentBlogResponse`, prompt `CONTENT_BLOG_PROMPT` (id `CONTENT_BLOG_PROMPT_ID`).

```ts
interface ContentBlogRequest {
    readonly topic: string;
    readonly keywords?: readonly string[];
    readonly tone?: string;
    readonly targetLength?: number;
}

interface ContentBlogResult {
    readonly title: string;
    readonly content: string;
}
```

### `content.email`

Generates an email for a given purpose using the configured AI provider.

Engine `ContentEmailEngine`, strategy `ContentEmailStrategy`, parser `parseContentEmailResponse`, prompt `CONTENT_EMAIL_PROMPT` (id `CONTENT_EMAIL_PROMPT_ID`).

```ts
interface ContentEmailRequest {
    readonly purpose: string;
    readonly tone?: string;
    readonly recipientContext?: string;
}

interface ContentEmailResult {
    readonly subject: string;
    readonly body: string;
}
```

### `content.social`

Generates a social media post from a topic using the configured AI provider.

Engine `ContentSocialEngine`, strategy `ContentSocialStrategy`, parser `parseContentSocialResponse`, prompt `CONTENT_SOCIAL_PROMPT` (id `CONTENT_SOCIAL_PROMPT_ID`).

```ts
interface ContentSocialRequest {
    readonly topic: string;
    readonly platform?: string;
    readonly tone?: string;
}

interface ContentSocialResult {
    readonly content: string;
    readonly hashtags?: readonly string[];
}
```

### `content.product-description`

Generates a product description using the configured AI provider.

Engine `ContentProductDescriptionEngine`, strategy `ContentProductDescriptionStrategy`, parser `parseContentProductDescriptionResponse`, prompt `CONTENT_PRODUCT_DESCRIPTION_PROMPT` (id `CONTENT_PRODUCT_DESCRIPTION_PROMPT_ID`).

```ts
interface ContentProductDescriptionRequest {
    readonly productName: string;
    readonly features?: readonly string[];
    readonly tone?: string;
}

interface ContentProductDescriptionResult {
    readonly description: string;
}
```

### `content.headline`

Generates headline variants for a topic using the configured AI provider.

Engine `ContentHeadlineEngine`, strategy `ContentHeadlineStrategy`, parser `parseContentHeadlineResponse`, prompt `CONTENT_HEADLINE_PROMPT` (id `CONTENT_HEADLINE_PROMPT_ID`).

```ts
interface ContentHeadlineRequest {
    readonly topic: string;
    readonly count?: number;
}

interface ContentHeadlineResult {
    readonly headlines: readonly string[];
}
```

### `content.tagline`

Generates tagline variants for a brand using the configured AI provider.

Engine `ContentTaglineEngine`, strategy `ContentTaglineStrategy`, parser `parseContentTaglineResponse`, prompt `CONTENT_TAGLINE_PROMPT` (id `CONTENT_TAGLINE_PROMPT_ID`).

```ts
interface ContentTaglineRequest {
    readonly brandName: string;
    readonly description?: string;
    readonly count?: number;
}

interface ContentTaglineResult {
    readonly taglines: readonly string[];
}
```

## Workflows

A workflow runs several engines in order. Call `run(input, provider, options?)`. `options` takes an `AbortSignal` and an `onEvent` callback.

| Workflow | Engines, in order | What it does |
| --- | --- | --- |
| `ContentArticleWorkflow` | `ContentGenerate`, `ContentRewrite`, `ContentExpand` | Drafts an article from a topic, rewrites it per instructions, then expands it to a target length. |
| `ContentBlogWorkflow` | `ContentBlog`, `ContentSeo`, `ContentHeadline` | Generates a blog post, optimizes it for SEO, and produces alternate headline ideas. |
| `ContentEmailWorkflow` | `ContentEmail`, `ContentTone`, `ContentTranslate` | Generates an email, adjusts its tone, then translates the body for a target-language audience. |
| `ContentProductLaunchWorkflow` | `ContentProductDescription`, `ContentSeo`, `ContentTagline` | Writes a product description, optimizes it for SEO, and generates tagline options from it. |
| `ContentRepurposeWorkflow` | `ContentSummarize`, `ContentSocial`, `ContentEmail` | Summarizes existing content, then repurposes the summary into a social post and an email. |
| `ContentSocialWorkflow` | `ContentSocial`, `ContentTone`, `ContentShorten` | Generates a social post, adjusts its tone, then shortens it to fit platform limits. |

```ts
import { ContentArticleWorkflow } from '@aidex/content';
import { GeminiProvider } from '@aidex/providers';

const provider = new GeminiProvider({ apiKey: process.env.GEMINI_API_KEY });
const cancel = new AbortController();

const result = await new ContentArticleWorkflow().run({ topic: 'Release notes' }, provider, {
  signal: cancel.signal,
  onEvent: (event) => console.log(event.type),
});
console.log(result);
```

### `ContentArticleWorkflow`

Id constant: `CONTENT_ARTICLE_WORKFLOW_ID`.

```ts
interface ContentArticleWorkflowInput {
    readonly topic: string;
    readonly keywords?: readonly string[];
    readonly tone?: string;
    readonly length?: number;
    readonly rewriteInstructions?: string;
    readonly targetLength?: number;
}

interface ContentArticlePackage {
    readonly generated: ContentGenerateResult;
    readonly rewritten: ContentRewriteResult;
    readonly expanded: ContentExpandResult;
}
```

### `ContentBlogWorkflow`

Id constant: `CONTENT_BLOG_WORKFLOW_ID`.

```ts
interface ContentBlogWorkflowInput {
    readonly topic: string;
    readonly keywords?: readonly string[];
    readonly tone?: string;
    readonly targetLength?: number;
    readonly targetKeywords?: readonly string[];
    readonly headlineCount?: number;
}

interface ContentBlogPackage {
    readonly blog: ContentBlogResult;
    readonly seo: ContentSeoResult;
    readonly headlines: ContentHeadlineResult;
}
```

### `ContentEmailWorkflow`

Id constant: `CONTENT_EMAIL_WORKFLOW_ID`.

```ts
interface ContentEmailWorkflowInput {
    readonly purpose: string;
    readonly tone: string;
    readonly recipientContext?: string;
    readonly targetLanguage: string;
    readonly sourceLanguage?: string;
}

interface ContentEmailPackage {
    readonly email: ContentEmailResult;
    readonly toned: ContentToneResult;
    readonly translated: ContentTranslateResult;
}
```

### `ContentProductLaunchWorkflow`

Id constant: `CONTENT_PRODUCT_LAUNCH_WORKFLOW_ID`.

```ts
interface ContentProductLaunchWorkflowInput {
    readonly productName: string;
    readonly features?: readonly string[];
    readonly tone?: string;
    readonly targetKeywords?: readonly string[];
    readonly taglineCount?: number;
}

interface ContentProductLaunchPackage {
    readonly description: ContentProductDescriptionResult;
    readonly seo: ContentSeoResult;
    readonly taglines: ContentTaglineResult;
}
```

### `ContentRepurposeWorkflow`

Id constant: `CONTENT_REPURPOSE_WORKFLOW_ID`.

```ts
interface ContentRepurposeWorkflowInput {
    readonly content: string;
    readonly maxLength?: number;
    readonly platform?: string;
    readonly socialTone?: string;
    readonly emailTone?: string;
}

interface ContentRepurposePackage {
    readonly summary: ContentSummarizeResult;
    readonly social: ContentSocialResult;
    readonly email: ContentEmailResult;
}
```

### `ContentSocialWorkflow`

Id constant: `CONTENT_SOCIAL_WORKFLOW_ID`.

```ts
interface ContentSocialWorkflowInput {
    readonly topic: string;
    readonly platform?: string;
    readonly tone: string;
    readonly targetLength?: number;
}

interface ContentSocialPackage {
    readonly social: ContentSocialResult;
    readonly toned: ContentToneResult;
    readonly shortened: ContentShortenResult;
}
```

## Configuration

Every config is optional. `pricing` turns token usage into a cost estimate and `observability` records events on your `ObservabilityBus`.

`ContentBlogEngineConfig`, `ContentBlogStrategyConfig`, `ContentEmailEngineConfig`, `ContentEmailStrategyConfig`, `ContentExpandEngineConfig`, `ContentExpandStrategyConfig`, `ContentGenerateEngineConfig`, `ContentGenerateStrategyConfig`, `ContentHeadlineEngineConfig`, `ContentHeadlineStrategyConfig`, `ContentProductDescriptionEngineConfig`, `ContentProductDescriptionStrategyConfig`, `ContentRewriteEngineConfig`, `ContentRewriteStrategyConfig`, `ContentSeoEngineConfig`, `ContentSeoStrategyConfig`, `ContentShortenEngineConfig`, `ContentShortenStrategyConfig`, `ContentSocialEngineConfig`, `ContentSocialStrategyConfig`, `ContentSummarizeEngineConfig`, `ContentSummarizeStrategyConfig`, `ContentTaglineEngineConfig`, `ContentTaglineStrategyConfig`, `ContentToneEngineConfig`, `ContentToneStrategyConfig`, `ContentTranslateEngineConfig`, `ContentTranslateStrategyConfig` share this shape:

```ts
interface ContentBlogEngineConfig {
    pricing?: ContentEnginePricing;
    observability?: ObservabilityBus;
}
```

`ContentArticleWorkflowConfig`, `ContentBlogWorkflowConfig`, `ContentEmailWorkflowConfig`, `ContentProductLaunchWorkflowConfig`, `ContentRepurposeWorkflowConfig`, `ContentSocialWorkflowConfig` share this shape:

```ts
interface ContentArticleWorkflowConfig {
    readonly pricing?: ContentEnginePricing;
    readonly observability?: ObservabilityBus;
}
```

## Shared types

Types that the requests, results and workflow inputs above are built from, such as sources, briefs, pricing and enumerated values.

```ts
interface ContentEnginePricing {
    readonly inputPricePerMillion: number;
    readonly outputPricePerMillion: number;
}
```

## Manifest, metadata and identifiers

| Export | Purpose |
| --- | --- |
| `ContentEngineId` | Every engine id as a constant |
| `CONTENT_ENGINE_METADATA` | One `EngineMetadata` per engine, for `@aidex/catalog` |
| `CONTENT_FEATURE_PACKAGE` | Engines, prompts, metadata and workflows for `AIBuilder.use()` |
| `ContentWorkflow` | Union of the workflow classes |

```ts
const CONTENT_ENGINE_METADATA: readonly EngineMetadata[];

const CONTENT_FEATURE_PACKAGE: FeaturePackage<ContentWorkflow>;

const ContentEngineId: {
    readonly Generate: "content.generate";
    readonly Rewrite: "content.rewrite";
    readonly Expand: "content.expand";
    readonly Shorten: "content.shorten";
    readonly Translate: "content.translate";
    readonly Summarize: "content.summarize";
    readonly Tone: "content.tone";
    readonly Seo: "content.seo";
    readonly Blog: "content.blog";
    readonly Email: "content.email";
    readonly Social: "content.social";
    readonly ProductDescription: "content.product-description";
    readonly Headline: "content.headline";
    readonly Tagline: "content.tagline";
};

type ContentWorkflow = ContentBlogWorkflow | ContentSocialWorkflow | ContentEmailWorkflow | ContentRepurposeWorkflow | ContentArticleWorkflow | ContentProductLaunchWorkflow;
```

```ts
import { CONTENT_FEATURE_PACKAGE } from '@aidex/content';
import { StubProvider } from '@aidex/providers';
import { AIBuilder } from '@aidex/sdk';

const ai = new AIBuilder().provider(new StubProvider()).use(CONTENT_FEATURE_PACKAGE).build();
console.log(CONTENT_FEATURE_PACKAGE.name, CONTENT_FEATURE_PACKAGE.engines?.length, ai);
```

## Typed errors

| Error | When |
| --- | --- |
| `InvalidContentEngineInputError` | A request failed validation. Thrown before the provider is called. `origin` names the engine or strategy |
| `UnparsableProviderResponseError` | The provider answered in a form the parser cannot read. `strategyName` and `rawContent` help diagnose it. Treat `rawContent` as sensitive |

Provider failures surface as `ProviderError` subclasses from `@aidex/providers`.

```ts
class InvalidContentEngineInputError extends Error {
    readonly origin: string;
    constructor(origin: string, reason: string);
}

class UnparsableProviderResponseError extends Error {
    readonly strategyName: string;
    readonly rawContent: string;
    constructor(strategyName: string, rawContent: string, reason: string);
}
```
