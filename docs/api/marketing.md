# `@aidex/marketing` API reference

Version 2.0.0. Start with the [package README](https://github.com/getaidex/aidex/tree/main/packages/marketing#readme) for installation and a quick start. Every export of `@aidex/marketing` is described here.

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
import { SeoMetaEngine, InvalidMarketingEngineInputError, UnparsableProviderResponseError, type SeoMetaRequest, type SeoMetaResult } from '@aidex/marketing';
import { GeminiProvider, ProviderError } from '@aidex/providers';

const provider = new GeminiProvider({ apiKey: process.env.GEMINI_API_KEY });
const input: SeoMetaRequest = { content: 'A modular TypeScript platform.', targetKeyword: 'ai platform' };

try {
  const result: SeoMetaResult = await new SeoMetaEngine().execute({
    config: { provider },
    provider,
    request: { strategy: 'marketing.seo.meta', input },
  });
  console.log(result.title);
} catch (error) {
  if (error instanceof InvalidMarketingEngineInputError) console.error('Fix the request:', error.message);
  else if (error instanceof UnparsableProviderResponseError) console.error('Unreadable answer:', error.strategyName);
  else if (error instanceof ProviderError) console.error('Provider failed:', error.message);
  else throw error;
}
```

## Engines

Each engine validates the request, renders a registered prompt, calls `context.provider` and parses the answer. The matching strategy does the same work for kernel dispatch: construct it with a `PromptRegistry` and register it on `Aidex` or `AIBuilder`. Parsers turn a `ProviderResponse` into the result type.

### `marketing.campaign.plan`

Plans a marketing campaign — objectives, channels, and summary — from a creative brief.

Engine `CampaignPlanEngine`, strategy `CampaignPlanStrategy`, parser `parseCampaignPlanResponse`, prompt `CAMPAIGN_PLAN_PROMPT` (id `CAMPAIGN_PLAN_PROMPT_ID`).

```ts
interface CampaignPlanRequest extends MarketingBrief {
    readonly channels?: readonly MarketingChannel[];
    readonly budget?: number;
    readonly durationDays?: number;
}

interface CampaignPlanResult {
    readonly objectives: readonly CampaignObjective[];
    readonly channels: readonly MarketingChannel[];
    readonly summary: string;
}
```

### `marketing.campaign.brief`

Generates a formal campaign brief document from a raw creative idea.

Engine `CampaignBriefEngine`, strategy `CampaignBriefStrategy`, parser `parseCampaignBriefResponse`, prompt `CAMPAIGN_BRIEF_PROMPT` (id `CAMPAIGN_BRIEF_PROMPT_ID`).

```ts
interface CampaignBriefRequest extends MarketingBrief {
    readonly product?: string;
}

interface CampaignBriefResult {
    readonly document: string;
    readonly objectives: readonly string[];
}
```

### `marketing.campaign.calendar`

Plans a day-by-day content and activity calendar for an already-planned campaign.

Engine `CampaignCalendarEngine`, strategy `CampaignCalendarStrategy`, parser `parseCampaignCalendarResponse`, prompt `CAMPAIGN_CALENDAR_PROMPT` (id `CAMPAIGN_CALENDAR_PROMPT_ID`).

```ts
interface CampaignCalendarRequest {
    readonly campaignContext: string;
    readonly startDate: string;
    readonly durationDays: number;
    readonly channels?: readonly MarketingChannel[];
}

interface CampaignCalendarResult {
    readonly entries: readonly CampaignCalendarEntry[];
}
```

### `marketing.seo.keywords`

Generates a keyword list with estimated volume and difficulty from a topic brief.

Engine `SeoKeywordsEngine`, strategy `SeoKeywordsStrategy`, parser `parseSeoKeywordsResponse`, prompt `SEO_KEYWORDS_PROMPT` (id `SEO_KEYWORDS_PROMPT_ID`).

```ts
interface SeoKeywordsRequest extends MarketingBrief {
    readonly market?: string;
}

interface SeoKeywordsResult {
    readonly keywords: readonly SeoKeyword[];
}
```

### `marketing.seo.meta`

Generates an SEO title and meta description from existing page content.

Engine `SeoMetaEngine`, strategy `SeoMetaStrategy`, parser `parseSeoMetaResponse`, prompt `SEO_META_PROMPT` (id `SEO_META_PROMPT_ID`).

```ts
interface SeoMetaRequest {
    readonly content: string;
    readonly targetKeyword?: string;
}

interface SeoMetaResult {
    readonly title: string;
    readonly description: string;
}
```

### `marketing.seo.audit`

Audits an existing page or URL for SEO issues and produces a scored report.

Engine `SeoAuditEngine`, strategy `SeoAuditStrategy`, parser `parseSeoAuditResponse`, prompt `SEO_AUDIT_PROMPT` (id `SEO_AUDIT_PROMPT_ID`).

```ts
interface SeoAuditRequest {
    readonly url: string;
    readonly content?: string;
}

interface SeoAuditResult {
    readonly score: number;
    readonly findings: readonly SeoAuditFinding[];
}
```

### `marketing.social.caption`

Generates a social media post caption from a creative brief.

Engine `SocialCaptionEngine`, strategy `SocialCaptionStrategy`, parser `parseSocialCaptionResponse`, prompt `SOCIAL_CAPTION_PROMPT` (id `SOCIAL_CAPTION_PROMPT_ID`).

```ts
interface SocialCaptionRequest extends MarketingBrief {
    readonly platform?: SocialPlatform;
}

interface SocialCaptionResult {
    readonly caption: string;
}
```

### `marketing.social.hashtags`

Generates a relevant hashtag set for a social media post from a creative brief.

Engine `SocialHashtagsEngine`, strategy `SocialHashtagsStrategy`, parser `parseSocialHashtagsResponse`, prompt `SOCIAL_HASHTAGS_PROMPT` (id `SOCIAL_HASHTAGS_PROMPT_ID`).

```ts
interface SocialHashtagsRequest extends MarketingBrief {
    readonly platform?: SocialPlatform;
    readonly count?: number;
}

interface SocialHashtagsResult {
    readonly hashtags: readonly string[];
}
```

### `marketing.social.schedule`

Plans a publish schedule for a set of already-written social media posts.

Engine `SocialScheduleEngine`, strategy `SocialScheduleStrategy`, parser `parseSocialScheduleResponse`, prompt `SOCIAL_SCHEDULE_PROMPT` (id `SOCIAL_SCHEDULE_PROMPT_ID`).

```ts
interface SocialScheduleRequest {
    readonly posts: readonly SocialPostDraft[];
    readonly startDate: string;
}

interface SocialScheduleResult {
    readonly scheduled: readonly ScheduledPost[];
}
```

### `marketing.email.subject`

Generates email subject line variants from a creative brief.

Engine `EmailSubjectEngine`, strategy `EmailSubjectStrategy`, parser `parseEmailSubjectResponse`, prompt `EMAIL_SUBJECT_PROMPT` (id `EMAIL_SUBJECT_PROMPT_ID`).

```ts
interface EmailSubjectRequest extends MarketingBrief {
    readonly variantCount?: number;
}

interface EmailSubjectResult {
    readonly subjects: readonly string[];
}
```

### `marketing.email.copy`

Generates a subject line and body copy for a marketing email from a creative brief.

Engine `EmailCopyEngine`, strategy `EmailCopyStrategy`, parser `parseEmailCopyResponse`, prompt `EMAIL_COPY_PROMPT` (id `EMAIL_COPY_PROMPT_ID`).

```ts
interface EmailCopyRequest extends MarketingBrief {
    readonly callToAction?: string;
}

interface EmailCopyResult {
    readonly subject: string;
    readonly body: string;
}
```

### `marketing.email.sequence`

Generates a multi-step email drip sequence from a creative brief.

Engine `EmailSequenceEngine`, strategy `EmailSequenceStrategy`, parser `parseEmailSequenceResponse`, prompt `EMAIL_SEQUENCE_PROMPT` (id `EMAIL_SEQUENCE_PROMPT_ID`).

```ts
interface EmailSequenceRequest extends MarketingBrief {
    readonly stepCount?: number;
}

interface EmailSequenceResult {
    readonly steps: readonly EmailSequenceStep[];
}
```

### `marketing.analytics.summary`

Summarizes a set of marketing metrics into a short narrative summary with highlights.

Engine `AnalyticsSummaryEngine`, strategy `AnalyticsSummaryStrategy`, parser `parseAnalyticsSummaryResponse`, prompt `ANALYTICS_SUMMARY_PROMPT` (id `ANALYTICS_SUMMARY_PROMPT_ID`).

```ts
interface AnalyticsSummaryRequest {
    readonly metrics: readonly MetricPoint[];
    readonly periodLabel?: string;
}

interface AnalyticsSummaryResult {
    readonly summary: string;
    readonly highlights: readonly string[];
}
```

### `marketing.analytics.insights`

Derives actionable insights and recommendations from a set of marketing metrics.

Engine `AnalyticsInsightsEngine`, strategy `AnalyticsInsightsStrategy`, parser `parseAnalyticsInsightsResponse`, prompt `ANALYTICS_INSIGHTS_PROMPT` (id `ANALYTICS_INSIGHTS_PROMPT_ID`).

```ts
interface AnalyticsInsightsRequest {
    readonly metrics: readonly MetricPoint[];
    readonly goal?: string;
}

interface AnalyticsInsightsResult {
    readonly insights: readonly AnalyticsInsight[];
}
```

## Workflows

A workflow runs several engines in order. Call `run(input, provider, options?)`. `options` takes an `AbortSignal` and an `onEvent` callback.

| Workflow | Engines, in order | What it does |
| --- | --- | --- |
| `AnalyticsWorkflow` | `AnalyticsSummary`, `AnalyticsInsights` | Produces an analytics report — summary and insights — from a set of marketing metrics. |
| `CampaignWorkflow` | `CampaignBrief`, `CampaignPlan`, `CampaignCalendar` | Produces a complete campaign package — brief, plan, and calendar — from a raw idea. |
| `EmailWorkflow` | `EmailSubject`, `EmailCopy`, `EmailSequence` | Produces an email campaign package — subjects, copy, and a drip sequence — from a creative brief. |
| `SeoWorkflow` | `SeoKeywords`, `SeoMeta`, `SeoAudit` | Produces an SEO package — keywords, meta tags, and an audit — from a topic and page content. |
| `SocialWorkflow` | `SocialCaption`, `SocialHashtags`, `SocialSchedule` | Produces a social publishing package — caption, hashtags, and schedule — from a creative brief. |

```ts
import { SeoWorkflow } from '@aidex/marketing';
import { GeminiProvider } from '@aidex/providers';

const provider = new GeminiProvider({ apiKey: process.env.GEMINI_API_KEY });
const cancel = new AbortController();

const result = await new SeoWorkflow().run({ brief: 'Launch page', content: 'A modular TypeScript platform.', url: 'https://example.com' }, provider, {
  signal: cancel.signal,
  onEvent: (event) => console.log(event.type),
});
console.log(result);
```

### `AnalyticsWorkflow`

Id constant: `ANALYTICS_WORKFLOW_ID`.

```ts
interface AnalyticsWorkflowInput {
    readonly metrics: readonly MetricPoint[];
    readonly periodLabel?: string;
    readonly goal?: string;
}

interface AnalyticsReport {
    readonly summary: AnalyticsSummaryResult;
    readonly insights: AnalyticsInsightsResult;
}
```

### `CampaignWorkflow`

Id constant: `CAMPAIGN_WORKFLOW_ID`.

```ts
interface CampaignWorkflowInput {
    readonly brief: string;
    readonly targetAudience?: string;
    readonly product?: string;
    readonly channels?: readonly MarketingChannel[];
    readonly budget?: number;
    readonly startDate: string;
    readonly durationDays: number;
}

interface CampaignPackage {
    readonly brief: CampaignBriefResult;
    readonly plan: CampaignPlanResult;
    readonly calendar: CampaignCalendarResult;
}
```

### `EmailWorkflow`

Id constant: `EMAIL_WORKFLOW_ID`.

```ts
interface EmailWorkflowInput {
    readonly brief: string;
    readonly targetAudience?: string;
    readonly callToAction?: string;
    readonly variantCount?: number;
    readonly stepCount?: number;
}

interface EmailCampaignPackage {
    readonly subjects: EmailSubjectResult;
    readonly copy: EmailCopyResult;
    readonly sequence: EmailSequenceResult;
}
```

### `SeoWorkflow`

Id constant: `SEO_WORKFLOW_ID`.

```ts
interface SeoWorkflowInput {
    readonly brief: string;
    readonly targetAudience?: string;
    readonly market?: string;
    readonly content: string;
    readonly url: string;
}

interface SeoPackage {
    readonly keywords: SeoKeywordsResult;
    readonly meta: SeoMetaResult;
    readonly audit: SeoAuditResult;
}
```

### `SocialWorkflow`

Id constant: `SOCIAL_WORKFLOW_ID`.

```ts
interface SocialWorkflowInput {
    readonly brief: string;
    readonly targetAudience?: string;
    readonly platform?: SocialPlatform;
    readonly hashtagCount?: number;
    readonly startDate: string;
}

interface SocialPublishingPackage {
    readonly caption: SocialCaptionResult;
    readonly hashtags: SocialHashtagsResult;
    readonly schedule: SocialScheduleResult;
}
```

## Configuration

Every config is optional. `pricing` turns token usage into a cost estimate and `observability` records events on your `ObservabilityBus`.

`AnalyticsInsightsEngineConfig`, `AnalyticsInsightsStrategyConfig`, `AnalyticsSummaryEngineConfig`, `AnalyticsSummaryStrategyConfig`, `CampaignBriefEngineConfig`, `CampaignBriefStrategyConfig`, `CampaignCalendarEngineConfig`, `CampaignCalendarStrategyConfig`, `CampaignPlanEngineConfig`, `CampaignPlanStrategyConfig`, `EmailCopyEngineConfig`, `EmailCopyStrategyConfig`, `EmailSequenceEngineConfig`, `EmailSequenceStrategyConfig`, `EmailSubjectEngineConfig`, `EmailSubjectStrategyConfig`, `SeoAuditEngineConfig`, `SeoAuditStrategyConfig`, `SeoKeywordsEngineConfig`, `SeoKeywordsStrategyConfig`, `SeoMetaEngineConfig`, `SeoMetaStrategyConfig`, `SocialCaptionEngineConfig`, `SocialCaptionStrategyConfig`, `SocialHashtagsEngineConfig`, `SocialHashtagsStrategyConfig`, `SocialScheduleEngineConfig`, `SocialScheduleStrategyConfig` share this shape:

```ts
interface AnalyticsInsightsEngineConfig {
    pricing?: MarketingEnginePricing;
    observability?: ObservabilityBus;
}
```

`AnalyticsWorkflowConfig`, `CampaignWorkflowConfig`, `EmailWorkflowConfig`, `SeoWorkflowConfig`, `SocialWorkflowConfig` share this shape:

```ts
interface AnalyticsWorkflowConfig {
    readonly pricing?: MarketingEnginePricing;
    readonly observability?: ObservabilityBus;
}
```

## Shared types

Types that the requests, results and workflow inputs above are built from, such as sources, briefs, pricing and enumerated values.

```ts
interface AnalyticsInsight {
    readonly observation: string;
    readonly recommendation: string;
}

interface CampaignCalendarEntry {
    readonly date: string;
    readonly channel: MarketingChannel;
    readonly activity: string;
}

interface CampaignObjective {
    readonly goal: string;
    readonly metric?: string;
}

interface EmailSequenceStep {
    readonly subject: string;
    readonly body: string;
    readonly sendDayOffset: number;
}

interface MarketingBrief {
    readonly brief: string;
    readonly targetAudience?: string;
}

type MarketingChannel = 'email' | 'social' | 'seo' | 'paid-ads' | 'content';

interface MarketingEnginePricing {
    readonly inputPricePerMillion: number;
    readonly outputPricePerMillion: number;
}

interface MetricPoint {
    readonly name: string;
    readonly value: number;
}

interface ScheduledPost extends SocialPostDraft {
    readonly publishAt: string;
}

interface SeoAuditFinding {
    readonly issue: string;
    readonly severity: 'low' | 'medium' | 'high';
    readonly recommendation: string;
}

interface SeoKeyword {
    readonly keyword: string;
    readonly estimatedVolume?: number;
    readonly difficulty?: 'low' | 'medium' | 'high';
}

type SocialPlatform = 'instagram' | 'twitter' | 'linkedin' | 'facebook' | 'tiktok';

interface SocialPostDraft {
    readonly content: string;
    readonly platform: SocialPlatform;
}
```

## Manifest, metadata and identifiers

| Export | Purpose |
| --- | --- |
| `MarketingEngineId` | Every engine id as a constant |
| `MARKETING_ENGINE_METADATA` | One `EngineMetadata` per engine, for `@aidex/catalog` |
| `MARKETING_FEATURE_PACKAGE` | Engines, prompts, metadata and workflows for `AIBuilder.use()` |
| `MarketingWorkflow` | Union of the workflow classes |

```ts
const MARKETING_ENGINE_METADATA: readonly EngineMetadata[];

const MARKETING_FEATURE_PACKAGE: FeaturePackage<MarketingWorkflow>;

const MarketingEngineId: {
    readonly CampaignPlan: "marketing.campaign.plan";
    readonly CampaignBrief: "marketing.campaign.brief";
    readonly CampaignCalendar: "marketing.campaign.calendar";
    readonly SeoKeywords: "marketing.seo.keywords";
    readonly SeoMeta: "marketing.seo.meta";
    readonly SeoAudit: "marketing.seo.audit";
    readonly SocialCaption: "marketing.social.caption";
    readonly SocialHashtags: "marketing.social.hashtags";
    readonly SocialSchedule: "marketing.social.schedule";
    readonly EmailSubject: "marketing.email.subject";
    readonly EmailCopy: "marketing.email.copy";
    readonly EmailSequence: "marketing.email.sequence";
    readonly AnalyticsSummary: "marketing.analytics.summary";
    readonly AnalyticsInsights: "marketing.analytics.insights";
};

type MarketingWorkflow = CampaignWorkflow | SocialWorkflow | EmailWorkflow | SeoWorkflow | AnalyticsWorkflow;
```

```ts
import { MARKETING_FEATURE_PACKAGE } from '@aidex/marketing';
import { StubProvider } from '@aidex/providers';
import { AIBuilder } from '@aidex/sdk';

const ai = new AIBuilder().provider(new StubProvider()).use(MARKETING_FEATURE_PACKAGE).build();
console.log(MARKETING_FEATURE_PACKAGE.name, MARKETING_FEATURE_PACKAGE.engines?.length, ai);
```

## Typed errors

| Error | When |
| --- | --- |
| `InvalidMarketingEngineInputError` | A request failed validation. Thrown before the provider is called. `origin` names the engine or strategy |
| `UnparsableProviderResponseError` | The provider answered in a form the parser cannot read. `strategyName` and `rawContent` help diagnose it. Treat `rawContent` as sensitive |

Provider failures surface as `ProviderError` subclasses from `@aidex/providers`.

```ts
class InvalidMarketingEngineInputError extends Error {
    readonly origin: string;
    constructor(origin: string, reason: string);
}

class UnparsableProviderResponseError extends Error {
    readonly strategyName: string;
    readonly rawContent: string;
    constructor(strategyName: string, rawContent: string, reason: string);
}
```
