# `@aidex/document` API reference

Version 2.0.0. Start with the [package README](https://github.com/getaidex/aidex/tree/main/packages/document#readme) for installation and a quick start. Every export of `@aidex/document` is described here.

## Contents

- [Request, result and error handling](#request-result-and-error-handling)
- [Engines](#engines)
- [Workflows](#workflows)
- [Configuration](#configuration)
- [Shared types](#shared-types)
- [Manifest, metadata and identifiers](#manifest-metadata-and-identifiers)
- [Typed errors](#typed-errors)
- [Subpath exports](#subpath-exports)

## Request, result and error handling

```ts
import { DocumentSummarizeEngine, InvalidDocumentEngineInputError, UnparsableProviderResponseError, type DocumentSummarizeRequest, type DocumentSummarizeResult } from '@aidex/document';
import { GeminiProvider, ProviderError } from '@aidex/providers';

const provider = new GeminiProvider({ apiKey: process.env.GEMINI_API_KEY });
const input: DocumentSummarizeRequest = { source: { content: 'Full report text', mimeType: 'text/plain' }, maxLength: 80 };

try {
  const result: DocumentSummarizeResult = await new DocumentSummarizeEngine().execute({
    config: { provider },
    provider,
    request: { strategy: 'document.summarize', input },
  });
  console.log(result.summary);
} catch (error) {
  if (error instanceof InvalidDocumentEngineInputError) console.error('Fix the request:', error.message);
  else if (error instanceof UnparsableProviderResponseError) console.error('Unreadable answer:', error.strategyName);
  else if (error instanceof ProviderError) console.error('Provider failed:', error.message);
  else throw error;
}
```

## Engines

Each engine validates the request, renders a registered prompt, calls `context.provider` and parses the answer. The matching strategy does the same work for kernel dispatch: construct it with a `PromptRegistry` and register it on `Aidex` or `AIBuilder`. Parsers turn a `ProviderResponse` into the result type.

### `document.extract`

Extracts structured field data from a document using the configured AI provider.

Engine `DocumentExtractEngine`, strategy `DocumentExtractStrategy`, parser `parseDocumentExtractResponse`, prompt `DOCUMENT_EXTRACT_PROMPT` (id `DOCUMENT_EXTRACT_PROMPT_ID`).

```ts
interface DocumentExtractRequest {
    readonly source: DocumentSource;
    readonly fields?: readonly string[];
}

interface DocumentExtractResult {
    readonly fields: Record<string, string>;
    readonly confidence?: Record<string, number>;
    readonly confidenceSource?: 'model-reported';
}
```

### `document.ocr`

Extracts raw text from a scanned or image-based document.

Engine `DocumentOcrEngine`, strategy `DocumentOcrStrategy`, parser `parseDocumentOcrResponse`, prompt `DOCUMENT_OCR_PROMPT` (id `DOCUMENT_OCR_PROMPT_ID`).

```ts
interface DocumentOcrRequest {
    readonly source: DocumentSource;
    readonly language?: string;
    readonly pageNumber?: number;
}

interface DocumentOcrResult {
    readonly text: string;
    readonly pages?: readonly OcrPage[];
}
```

### `document.translate`

Translates a document into a target language using the configured AI provider.

Engine `DocumentTranslateEngine`, strategy `DocumentTranslateStrategy`, parser `parseDocumentTranslateResponse`, prompt `DOCUMENT_TRANSLATE_PROMPT` (id `DOCUMENT_TRANSLATE_PROMPT_ID`).

```ts
interface DocumentTranslateRequest {
    readonly source: DocumentSource;
    readonly targetLanguage: string;
    readonly sourceLanguage?: string;
}

interface DocumentTranslateResult {
    readonly translatedText: string;
    readonly detectedSourceLanguage?: string;
}
```

### `document.summarize`

Produces a condensed summary of a document using the configured AI provider.

Engine `DocumentSummarizeEngine`, strategy `DocumentSummarizeStrategy`, parser `parseDocumentSummarizeResponse`, prompt `DOCUMENT_SUMMARIZE_PROMPT` (id `DOCUMENT_SUMMARIZE_PROMPT_ID`).

```ts
interface DocumentSummarizeRequest {
    readonly source: DocumentSource;
    readonly maxLength?: number;
}

interface DocumentSummarizeResult {
    readonly summary: string;
}
```

### `document.classify`

Determines the type or category of a document.

Engine `DocumentClassifyEngine`, strategy `DocumentClassifyStrategy`, parser `parseDocumentClassifyResponse`, prompt `DOCUMENT_CLASSIFY_PROMPT` (id `DOCUMENT_CLASSIFY_PROMPT_ID`).

```ts
interface DocumentClassifyRequest {
    readonly source: DocumentSource;
}

interface DocumentClassifyResult {
    readonly documentType: string;
    readonly confidence?: number;
    readonly confidenceSource?: 'model-reported';
}
```

### `document.keywords`

Extracts key phrases and topics from a document.

Engine `DocumentKeywordsEngine`, strategy `DocumentKeywordsStrategy`, parser `parseDocumentKeywordsResponse`, prompt `DOCUMENT_KEYWORDS_PROMPT` (id `DOCUMENT_KEYWORDS_PROMPT_ID`).

```ts
interface DocumentKeywordsRequest {
    readonly source: DocumentSource;
}

interface DocumentKeywordsResult {
    readonly keywords: readonly string[];
}
```

### `document.transform`

Reformats or restructures a document's content into a target format.

Engine `DocumentTransformEngine`, strategy `DocumentTransformStrategy`, parser `parseDocumentTransformResponse`, prompt `DOCUMENT_TRANSFORM_PROMPT` (id `DOCUMENT_TRANSFORM_PROMPT_ID`).

```ts
interface DocumentTransformRequest {
    readonly source: DocumentSource;
    readonly targetFormat: string;
}

interface DocumentTransformResult {
    readonly content: string;
    readonly mimeType: string;
}
```

### `document.review`

Reviews a document for issues, optionally scoped to specific focus areas.

Engine `DocumentReviewEngine`, strategy `DocumentReviewStrategy`, parser `parseDocumentReviewResponse`, prompt `DOCUMENT_REVIEW_PROMPT` (id `DOCUMENT_REVIEW_PROMPT_ID`).

```ts
interface DocumentReviewRequest {
    readonly source: DocumentSource;
    readonly focusAreas?: readonly string[];
}

interface DocumentReviewResult {
    readonly findings: readonly DocumentReviewFinding[];
    readonly summary?: string;
}
```

### `resume.analyze`

Extracts candidate skills and experience, optionally scored against a job description, using the configured AI provider.

Engine `ResumeAnalysisEngine`, strategy `ResumeAnalysisStrategy`, parser `parseResumeAnalysisResponse`, prompt `RESUME_ANALYSIS_PROMPT` (id `RESUME_ANALYSIS_PROMPT_ID`).

```ts
interface ResumeAnalysisRequest {
    readonly source: DocumentSource;
    readonly jobDescription?: string;
}

interface ResumeAnalysisResult {
    readonly candidateName?: string;
    readonly skills: readonly string[];
    readonly experienceYears?: number;
    readonly summary?: string;
    readonly matchScore?: number;
}
```

### `invoice.extract`

Extracts structured invoice fields and line items from a document using the configured AI provider.

Engine `InvoiceExtractionEngine`, strategy `InvoiceExtractionStrategy`, parser `parseInvoiceExtractionResponse`, prompt `INVOICE_EXTRACTION_PROMPT` (id `INVOICE_EXTRACTION_PROMPT_ID`).

```ts
interface InvoiceExtractionRequest {
    readonly source: DocumentSource;
}

interface InvoiceExtractionResult {
    readonly invoiceNumber?: string;
    readonly issueDate?: string;
    readonly dueDate?: string;
    readonly vendorName?: string;
    readonly totalAmount?: number;
    readonly currency?: string;
    readonly lineItems: readonly InvoiceLineItem[];
}
```

### `contract.review`

Flags risky clauses in a contract, optionally scoped to specific focus areas, using the configured AI provider.

Engine `ContractReviewEngine`, strategy `ContractReviewStrategy`, parser `parseContractReviewResponse`, prompt `CONTRACT_REVIEW_PROMPT` (id `CONTRACT_REVIEW_PROMPT_ID`).

```ts
interface ContractReviewRequest {
    readonly source: DocumentSource;
    readonly focusAreas?: readonly string[];
}

interface ContractReviewResult {
    readonly risks: readonly ContractRisk[];
    readonly summary?: string;
}
```

## Workflows

A workflow runs several engines in order. Call `run(input, provider, options?)`. `options` takes an `AbortSignal` and an `onEvent` callback.

| Workflow | Engines, in order | What it does |
| --- | --- | --- |
| `DocumentAnalysisWorkflow` | `DocumentClassify`, `DocumentKeywords` | Classifies a document and extracts its key phrases, bundled as one analysis package. |
| `DocumentLocalizationWorkflow` | `DocumentTranslate`, `DocumentSummarize` | Translates a document into a target language, then summarizes the translation. |
| `DocumentReviewWorkflow` | `DocumentExtract`, `DocumentReview` | Extracts structured fields from a document, then reviews them for issues. |
| `DocumentTransformationWorkflow` | `DocumentTransform`, `DocumentSummarize` | Reformats a document into a target format, then summarizes the result. |

```ts
import { DocumentAnalysisWorkflow } from '@aidex/document';
import { GeminiProvider } from '@aidex/providers';

const provider = new GeminiProvider({ apiKey: process.env.GEMINI_API_KEY });
const cancel = new AbortController();

const result = await new DocumentAnalysisWorkflow().run({ source: { content: 'Full report text', mimeType: 'text/plain' } }, provider, {
  signal: cancel.signal,
  onEvent: (event) => console.log(event.type),
});
console.log(result);
```

### `DocumentAnalysisWorkflow`

Id constant: `DOCUMENT_ANALYSIS_WORKFLOW_ID`.

```ts
interface DocumentAnalysisWorkflowInput {
    readonly source: DocumentSource;
}

interface DocumentAnalysisPackage {
    readonly classification: DocumentClassifyResult;
    readonly keywords: DocumentKeywordsResult;
}
```

### `DocumentLocalizationWorkflow`

Id constant: `DOCUMENT_LOCALIZATION_WORKFLOW_ID`.

```ts
interface DocumentLocalizationWorkflowInput {
    readonly source: DocumentSource;
    readonly targetLanguage: string;
    readonly sourceLanguage?: string;
    readonly maxLength?: number;
}

interface LocalizedDocumentPackage {
    readonly translation: DocumentTranslateResult;
    readonly summary: DocumentSummarizeResult;
}
```

### `DocumentReviewWorkflow`

Id constant: `DOCUMENT_REVIEW_WORKFLOW_ID`.

```ts
interface DocumentReviewWorkflowInput {
    readonly source: DocumentSource;
    readonly fields?: readonly string[];
    readonly focusAreas?: readonly string[];
}

interface DocumentReviewPackage {
    readonly extracted: DocumentExtractResult;
    readonly review: DocumentReviewResult;
}
```

### `DocumentTransformationWorkflow`

Id constant: `DOCUMENT_TRANSFORMATION_WORKFLOW_ID`.

```ts
interface DocumentTransformationWorkflowInput {
    readonly source: DocumentSource;
    readonly targetFormat: string;
    readonly maxLength?: number;
}

interface DocumentTransformationPackage {
    readonly transformed: DocumentTransformResult;
    readonly summary: DocumentSummarizeResult;
}
```

## Configuration

Every config is optional. `pricing` turns token usage into a cost estimate and `observability` records events on your `ObservabilityBus`.

`ContractReviewEngineConfig`, `ContractReviewStrategyConfig`, `DocumentClassifyEngineConfig`, `DocumentClassifyStrategyConfig`, `DocumentExtractEngineConfig`, `DocumentExtractStrategyConfig`, `DocumentKeywordsEngineConfig`, `DocumentKeywordsStrategyConfig`, `DocumentOcrEngineConfig`, `DocumentOcrStrategyConfig`, `DocumentReviewEngineConfig`, `DocumentReviewStrategyConfig`, `DocumentSummarizeEngineConfig`, `DocumentSummarizeStrategyConfig`, `DocumentTransformEngineConfig`, `DocumentTransformStrategyConfig`, `DocumentTranslateEngineConfig`, `DocumentTranslateStrategyConfig`, `InvoiceExtractionEngineConfig`, `InvoiceExtractionStrategyConfig`, `ResumeAnalysisEngineConfig`, `ResumeAnalysisStrategyConfig` share this shape:

```ts
interface ContractReviewEngineConfig {
    pricing?: DocumentEnginePricing;
    observability?: ObservabilityBus;
    limits?: DocumentInputLimits;
}
```

`DocumentAnalysisWorkflowConfig`, `DocumentLocalizationWorkflowConfig`, `DocumentReviewWorkflowConfig`, `DocumentTransformationWorkflowConfig` share this shape:

```ts
interface DocumentAnalysisWorkflowConfig {
    readonly pricing?: DocumentEnginePricing;
    readonly observability?: ObservabilityBus;
}
```

## Shared types

Types that the requests, results and workflow inputs above are built from, such as sources, briefs, pricing and enumerated values.

```ts
interface ContractRisk {
    readonly clause: string;
    readonly severity: 'low' | 'medium' | 'high';
    readonly explanation: string;
    readonly quote?: string;
}

interface DocumentEnginePricing {
    readonly inputPricePerMillion: number;
    readonly outputPricePerMillion: number;
}

interface DocumentInputLimits {
    readonly maxContentLength?: number;
}

interface DocumentReviewFinding {
    readonly issue: string;
    readonly severity: 'low' | 'medium' | 'high';
    readonly recommendation: string;
    readonly quote?: string;
}

interface DocumentSource {
    readonly content: string;
    readonly mimeType: string;
    readonly filename?: string;
}

interface InvoiceLineItem {
    readonly description: string;
    readonly quantity?: number;
    readonly unitPrice?: number;
    readonly amount?: number;
}

interface OcrPage {
    readonly pageNumber: number;
    readonly text: string;
}
```

## Manifest, metadata and identifiers

| Export | Purpose |
| --- | --- |
| `DocumentEngineId` | Every engine id as a constant |
| `DOCUMENT_ENGINE_METADATA` | One `EngineMetadata` per engine, for `@aidex/catalog` |
| `DOCUMENT_FEATURE_PACKAGE` | Engines, prompts, metadata and workflows for `AIBuilder.use()` |
| `DocumentWorkflow` | Union of the workflow classes |

```ts
const DOCUMENT_ENGINE_METADATA: readonly EngineMetadata[];

const DOCUMENT_FEATURE_PACKAGE: FeaturePackage<DocumentWorkflow>;

const DocumentEngineId: {
    readonly Extract: "document.extract";
    readonly Ocr: "document.ocr";
    readonly Translate: "document.translate";
    readonly Summarize: "document.summarize";
    readonly Classify: "document.classify";
    readonly Keywords: "document.keywords";
    readonly Transform: "document.transform";
    readonly Review: "document.review";
    readonly ResumeAnalyze: "resume.analyze";
    readonly InvoiceExtract: "invoice.extract";
    readonly ContractReview: "contract.review";
};

type DocumentWorkflow = DocumentReviewWorkflow | DocumentAnalysisWorkflow | DocumentTransformationWorkflow | DocumentLocalizationWorkflow;
```

```ts
import { DOCUMENT_FEATURE_PACKAGE } from '@aidex/document';
import { StubProvider } from '@aidex/providers';
import { AIBuilder } from '@aidex/sdk';

const ai = new AIBuilder().provider(new StubProvider()).use(DOCUMENT_FEATURE_PACKAGE).build();
console.log(DOCUMENT_FEATURE_PACKAGE.name, DOCUMENT_FEATURE_PACKAGE.engines?.length, ai);
```

## Input limits

`DEFAULT_MAX_CONTENT_LENGTH` is the largest accepted `source.content`, in characters. Override it per engine with `limits.maxContentLength`.

```ts
const DEFAULT_MAX_CONTENT_LENGTH = 28000000;
```

## Typed errors

| Error | When |
| --- | --- |
| `InvalidDocumentEngineInputError` | A request failed validation. Thrown before the provider is called. `origin` names the engine or strategy |
| `NotImplementedError` | Exported for compatibility. No shipped engine throws it |
| `UnparsableProviderResponseError` | The provider answered in a form the parser cannot read. `strategyName` and `rawContent` help diagnose it. Treat `rawContent` as sensitive |

Provider failures surface as `ProviderError` subclasses from `@aidex/providers`.

```ts
class InvalidDocumentEngineInputError extends Error {
    readonly origin: string;
    constructor(origin: string, reason: string);
}

class NotImplementedError extends Error {
    readonly engineId: string;
    constructor(engineId: string);
}

class UnparsableProviderResponseError extends Error {
    readonly strategyName: string;
    readonly rawContent: string;
    constructor(strategyName: string, rawContent: string, reason: string);
}
```

## Subpath exports

### `@aidex/document/inspect`

Traces quotes and values to your own page text and checks input quality. No provider is called. A text match does not prove the model read the value correctly. Needs 2.0.0 or later.

```ts
import { traceFields, traceQuotes, assessDocumentQuality } from '@aidex/document/inspect';

const pages = [{ pageNumber: 1, text: 'Invoice total 120 EUR. Payment is due within 30 days.' }];
console.log(traceFields({ total: '120 EUR' }, pages));
console.log(traceQuotes(['due within 30 days'], pages));
console.log(assessDocumentQuality(pages, { expectedPageCount: 1 }));
```

| Export | Purpose |
| --- | --- |
| `DocumentInspectionError` | The input is invalid or over a limit |
| `MAX_PAGES` | Largest page count accepted |
| `MAX_TOTAL_TEXT` | Largest total text accepted |
| `PageText` | A page number and its text |
| `QualityAssessment` | Assessment result |
| `QualityFinding` | One quality problem |
| `QualityOptions` | Assessment options |
| `QualityPage` | A page to assess |
| `TextTrace` | Result of tracing one value |
| `assessDocumentQuality` | Flags missing or poor pages |
| `traceFields` | Pages on which each field value occurs |
| `traceQuotes` | Pages on which each quote occurs |

```ts
class DocumentInspectionError extends Error {
    constructor(message: string);
}

const MAX_PAGES = 2000;

const MAX_TOTAL_TEXT = 20000000;

interface PageText {
    readonly pageNumber: number;
    readonly text: string;
}

interface QualityAssessment {
    readonly findings: readonly QualityFinding[];
    readonly checked: readonly ('page-sequence' | 'text' | 'resolution')[];
    readonly notChecked: readonly string[];
}

interface QualityFinding {
    readonly code: 'no-pages' | 'missing-page' | 'unexpected-page' | 'no-text' | 'duplicate-text' | 'low-resolution';
    readonly pageNumber?: number;
    readonly detail: string;
}

interface QualityOptions {
    readonly expectedPageCount?: number;
    readonly minDpi?: number;
}

interface QualityPage {
    readonly pageNumber: number;
    readonly text?: string;
    readonly pixelWidth?: number;
    readonly pixelHeight?: number;
    readonly widthInches?: number;
    readonly heightInches?: number;
}

interface TextTrace {
    readonly status: 'found' | 'multiple-pages' | 'not-found' | 'too-short';
    readonly pages: readonly number[];
    readonly method: 'text-match';
}

function assessDocumentQuality(pages: readonly QualityPage[], options?: QualityOptions): QualityAssessment;

function traceFields(fields: Readonly<Record<string, string>>, pages: readonly PageText[]): Record<string, TextTrace>;

function traceQuotes(values: readonly string[], pages: readonly PageText[]): TextTrace[];
```
