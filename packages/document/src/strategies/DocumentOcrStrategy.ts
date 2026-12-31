import type { AidexRequest, ContentPart, ExecutionContext, Prompt, ProviderResponse, Strategy } from '@aidex/core';
import type { ObservabilityBus } from '@aidex/observability';
import type { PromptRegistry } from '@aidex/prompts';
import { DOCUMENT_OCR_PROMPT_ID } from '../prompts/documentOcrPrompt.js';
import type { DocumentEnginePricing } from '../pricing/DocumentEnginePricing.js';
import type { DocumentOcrRequest, DocumentOcrResult } from '../types/DocumentOcr.js';
import type { DocumentSource } from '../types/DocumentSource.js';
import { InvalidDocumentEngineInputError } from '../errors/InvalidDocumentEngineInputError.js';
import { assertHasValidSource } from '../validation/assertHasValidSource.js';
import { callProviderWithObservability } from '../observability/callProviderWithObservability.js';
import { assertWithinLimits, type DocumentInputLimits } from '../validation/assertWithinLimits.js';

export interface DocumentOcrStrategyConfig {
  /** Never hardcoded — supply the configured Provider's current rates if cost tracking is wanted. */
  pricing?: DocumentEnginePricing;
  /** Optional; when supplied, every execute() call records provider/duration/tokens/cost/error events. */
  observability?: ObservabilityBus;
  /** Optional input bounds; see DEFAULT_MAX_CONTENT_LENGTH. */
  limits?: DocumentInputLimits;
}

/** Its own step so parsing is unit-testable on its own, mirroring parseDocumentSummarizeResponse. */
export function parseDocumentOcrResponse(response: ProviderResponse): DocumentOcrResult {
  return { text: response.content.trim() };
}

function toMediaPart(source: DocumentSource): ContentPart {
  const inline = { kind: 'inline' as const, data: source.content };
  if (source.mimeType === 'application/pdf') {
    return { type: 'file', source: inline, mimeType: source.mimeType, filename: source.filename };
  }
  return { type: 'image', source: inline, mimeType: source.mimeType };
}

/**
 * The first AI-backed Strategy in @aidex/document to send a DocumentSource's
 * bytes to the provider as an actual image/file ContentPart, instead of
 * interpolating source.content into a text template — OCR has no text to
 * interpolate, the document image/file *is* the input. Only image/* and
 * application/pdf sources are accepted; a text/* source has nothing for OCR
 * to extract (that's every other strategy's job).
 */
export class DocumentOcrStrategy implements Strategy<DocumentOcrResult> {
  readonly name = 'document-ocr';
  readonly version = '1.0.0';

  private readonly pricing?: DocumentEnginePricing;
  private readonly observability?: ObservabilityBus;
  private readonly limits?: DocumentInputLimits;

  constructor(
    private readonly prompts: PromptRegistry,
    config: DocumentOcrStrategyConfig = {}
  ) {
    this.pricing = config.pricing;
    this.observability = config.observability;
    this.limits = config.limits;
  }

  async execute(request: AidexRequest, context: ExecutionContext): Promise<DocumentOcrResult> {
    const input = request.input;
    assertHasValidSource(this.name, input);
    assertWithinLimits(this.name, input.source, this.limits);

    const { source, language, pageNumber } = input as DocumentOcrRequest;
    if (!source.mimeType.startsWith('image/') && source.mimeType !== 'application/pdf') {
      throw new InvalidDocumentEngineInputError(
        this.name,
        `unsupported mimeType "${source.mimeType}" — this strategy only extracts text from image/* or application/pdf sources`
      );
    }

    if (pageNumber !== undefined) {
      if (!Number.isSafeInteger(pageNumber) || pageNumber < 1) {
        throw new InvalidDocumentEngineInputError(this.name, 'pageNumber must be a positive integer');
      }
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(source.mimeType)) {
        throw new InvalidDocumentEngineInputError(this.name, 'pageNumber applies only to a single png, jpeg or webp image');
      }
    }

    const instructionText = this.prompts.render(DOCUMENT_OCR_PROMPT_ID, {
      languageInstruction: language ? ` The document is in ${language}.` : '',
    });

    const prompt: Prompt = {
      content: [{ type: 'text', text: instructionText }, toMediaPart(source)],
      metadata: request.metadata,
    };

    const response = await callProviderWithObservability({
      strategyName: this.name,
      providerName: context.provider.name,
      pricing: this.pricing,
      observability: this.observability,
      call: () => context.provider.generate(prompt, request.options),
    });

    const result = parseDocumentOcrResponse(response);
    return pageNumber === undefined ? result : { ...result, pages: [{ pageNumber, text: result.text }] };
  }
}
