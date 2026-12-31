import type { DocumentSource } from './DocumentSource.js';

export interface DocumentOcrRequest {
  readonly source: DocumentSource;
  readonly language?: string;
  /**
   * Which page of the original document this single image is. Supply it to get
   * `pages` in the result. Only for single-page image types, never PDFs.
   */
  readonly pageNumber?: number;
}

export interface OcrPage {
  readonly pageNumber: number;
  readonly text: string;
}

export interface DocumentOcrResult {
  readonly text: string;
  readonly pages?: readonly OcrPage[];
}
