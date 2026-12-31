import type { DocumentSource } from './DocumentSource.js';

/** `fields`, when supplied, limits extraction to those field names. */
export interface DocumentExtractRequest {
  readonly source: DocumentSource;
  readonly fields?: readonly string[];
}

export interface DocumentExtractResult {
  readonly fields: Record<string, string>;
  /** Values in [0, 1] as stated by the model. Not calibrated or independently measured. */
  readonly confidence?: Record<string, number>;
  /** Present whenever `confidence` is. */
  readonly confidenceSource?: 'model-reported';
}
