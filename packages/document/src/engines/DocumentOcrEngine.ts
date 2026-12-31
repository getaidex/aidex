import type { ExecutionContext } from '@aidex/core';
import type { Engine } from '@aidex/engines';
import type { ObservabilityBus } from '@aidex/observability';
import { PromptRegistry } from '@aidex/prompts';
import { DocumentEngineId } from '../identifiers.js';
import type { DocumentEnginePricing } from '../pricing/DocumentEnginePricing.js';
import { DOCUMENT_OCR_PROMPT } from '../prompts/documentOcrPrompt.js';
import { DocumentOcrStrategy } from '../strategies/DocumentOcrStrategy.js';
import type { DocumentOcrResult } from '../types/DocumentOcr.js';
import { assertHasValidSource } from '../validation/assertHasValidSource.js';
import type { DocumentInputLimits } from '../validation/assertWithinLimits.js';

export interface DocumentOcrEngineConfig {
  /** Never hardcoded — supply the configured Provider's current rates if cost tracking is wanted. */
  pricing?: DocumentEnginePricing;
  /** Optional; when supplied, every execute() call records provider/duration/tokens/cost/error events. */
  observability?: ObservabilityBus;
  /** Optional input bounds; see DEFAULT_MAX_CONTENT_LENGTH. */
  limits?: DocumentInputLimits;
}

/**
 * Extracts raw text from an image or PDF document by sending it to the
 * configured Provider as an image/file ContentPart — the first Document
 * engine to use real multimodal input instead of a text-only prompt
 * template. Follows the exact Engine/Strategy composition established by
 * DocumentSummarizeEngine.
 */
export class DocumentOcrEngine implements Engine<DocumentOcrResult> {
  readonly id = DocumentEngineId.Ocr;
  readonly name = 'Document OCR';
  readonly description = 'Extracts raw text from a scanned or image-based document.';
  readonly version = '1.0.0';

  private readonly strategy: DocumentOcrStrategy;

  constructor(config: DocumentOcrEngineConfig = {}) {
    const prompts = new PromptRegistry();
    prompts.register(DOCUMENT_OCR_PROMPT);
    this.strategy = new DocumentOcrStrategy(prompts, config);
  }

  async execute(context: ExecutionContext): Promise<DocumentOcrResult> {
    const input = context.request?.input;
    assertHasValidSource(this.id, input);

    return this.strategy.execute(
      {
        strategy: this.strategy.name,
        input,
        metadata: context.request?.metadata,
        options: context.request?.options,
      },
      context
    );
  }
}
