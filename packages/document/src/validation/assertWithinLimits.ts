import type { DocumentSource } from '../types/DocumentSource.js';
import { InvalidDocumentEngineInputError } from '../errors/InvalidDocumentEngineInputError.js';

/** About 20 MiB of binary data once base64-encoded. */
export const DEFAULT_MAX_CONTENT_LENGTH = 28_000_000;

export interface DocumentInputLimits {
  /** Largest accepted `source.content`, in characters. */
  readonly maxContentLength?: number;
}

export function assertWithinLimits(origin: string, source: DocumentSource, limits: DocumentInputLimits = {}): void {
  const max = limits.maxContentLength ?? DEFAULT_MAX_CONTENT_LENGTH;
  if (!Number.isSafeInteger(max) || max <= 0) {
    throw new InvalidDocumentEngineInputError(origin, 'limits.maxContentLength must be a positive integer');
  }
  if (source.content.length > max) {
    throw new InvalidDocumentEngineInputError(origin, `source.content exceeds the ${max} character limit`);
  }
}
