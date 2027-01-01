# @aidex/document

Typed document intelligence engines, with source tracing and input quality checks.

[Documentation](https://getaidex.github.io/aidex/packages/document) · [All packages](https://github.com/getaidex/aidex#package-ecosystem) · [Changelog](https://github.com/getaidex/aidex/blob/main/CHANGELOG.md) · [Issues](https://github.com/getaidex/aidex/issues)

This README documents version 2.0.0. `npm view @aidex/document version` shows the version npm serves. `@aidex/document/inspect`, input limits and `DEFAULT_MAX_CONTENT_LENGTH` need 2.0.0 or later.

## When to use it

Use it to extract, translate, summarize, classify or review documents, resumes, invoices and contracts.

## Installation

```sh
npm install @aidex/document @aidex/providers
```

## Quick start

```ts
import { DocumentSummarizeEngine } from '@aidex/document';
import { GeminiProvider } from '@aidex/providers';

const provider = new GeminiProvider({ apiKey: process.env.GEMINI_API_KEY });

const result = await new DocumentSummarizeEngine().execute({
  config: { provider },
  provider,
  request: { strategy: 'document.summarize', input: { source: { content: 'Full text of the report…', mimeType: 'text/plain' } } },
});

console.log(result.summary);
```

Trace quoted values back to your own page text, with no provider call:

```ts
import { traceQuotes, assessDocumentQuality } from '@aidex/document/inspect';

const pages = [{ pageNumber: 1, text: 'Payment is due within 30 days.' }];

console.log(traceQuotes(['due within 30 days'], pages));
console.log(assessDocumentQuality(pages, { expectedPageCount: 1 }));
```

## Capabilities

- Provider-backed engines, including resume, invoice and contract analysis
- Analysis, localization, review and transformation workflows
- Input limits and validation before any provider call
- Quote and field tracing to source pages

## Engines

| Engine id | What it does |
| --- | --- |
| `document.extract` | Extracts structured field data from a document using the configured AI provider. |
| `document.ocr` | Extracts raw text from a scanned or image-based document. |
| `document.translate` | Translates a document into a target language using the configured AI provider. |
| `document.summarize` | Produces a condensed summary of a document using the configured AI provider. |
| `document.classify` | Determines the type or category of a document. |
| `document.keywords` | Extracts key phrases and topics from a document. |
| `document.transform` | Reformats or restructures a document's content into a target format. |
| `document.review` | Reviews a document for issues, optionally scoped to specific focus areas. |
| `resume.analyze` | Extracts candidate skills and experience, optionally scored against a job description, using the configured AI provider. |
| `invoice.extract` | Extracts structured invoice fields and line items from a document using the configured AI provider. |
| `contract.review` | Flags risky clauses in a contract, optionally scoped to specific focus areas, using the configured AI provider. |

## API overview

Each engine id has a matching `…Engine` class, request and result types and a response parser. `DOCUMENT_FEATURE_PACKAGE` registers engines, prompts and workflows on `AIBuilder.use()`, and `DOCUMENT_ENGINE_METADATA` feeds `@aidex/catalog`. `@aidex/document/inspect` exports `traceQuotes`, `traceFields` and `assessDocumentQuality`.

## Configuration

`limits: { maxContentLength }` in an engine config changes the input limit (default 28,000,000 characters).

## API reference

The [`@aidex/document` API reference](https://github.com/getaidex/aidex/blob/main/docs/api/document.md) covers every export: engine identifiers, request and result types, workflows, strategies, configuration, constants, the feature package manifest and typed errors, and the subpath entry points.

## Compatibility

- **Runtime:** Isomorphic. Runs in Node.js and bundles for the browser.
- **Node.js:** >=20.19.0
- **Modules:** ESM and CommonJS, with TypeScript declarations

## Security

Input you pass is sent to the configured provider. Model output is untrusted: validate it before rendering or acting on it. Documents often hold personal data: check your provider terms.

## Limitations

- No local OCR or PDF parsing. `document.ocr` sends the content to your provider; `pages` is returned only when you pass `pageNumber` with a single png, jpeg or webp image.
- Confidence values are reported by the model.
- A matching quote does not prove the model interpreted it correctly.
- Not legal, financial or hiring advice.

## Related packages

- [`@aidex/providers`](https://github.com/getaidex/aidex/tree/main/packages/providers): model providers
- [`@aidex/sdk`](https://github.com/getaidex/aidex/tree/main/packages/sdk): register the pack with `use()`
- [`@aidex/catalog`](https://github.com/getaidex/aidex/tree/main/packages/catalog): engine discovery

## License

MIT. See [LICENSE](https://github.com/getaidex/aidex/blob/main/LICENSE).
