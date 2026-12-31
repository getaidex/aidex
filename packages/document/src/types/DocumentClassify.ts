import type { DocumentSource } from './DocumentSource.js';

export interface DocumentClassifyRequest {
  readonly source: DocumentSource;
}

export interface DocumentClassifyResult {
  readonly documentType: string;
  /** Values in [0, 1] as stated by the model. Not calibrated or independently measured. */
  readonly confidence?: number;
  /** Present whenever `confidence` is. */
  readonly confidenceSource?: 'model-reported';
}
