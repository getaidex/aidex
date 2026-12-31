import type { DesignOutputFormat } from './DesignOutputFormat.js';

/**
 * The result shape for every engine that produces exactly one visual design.
 * Engines whose result is genuinely richer than "one file" (a brand identity,
 * a two-sided business card, a multi-slide presentation) define their own
 * Result instead of forcing that shape in here.
 */
export interface DesignAssetResult {
  /** `specification`: a text description of the design, not the design file. */
  readonly artifactType: 'specification' | 'rendered';
  readonly assetUrl: string;
  /** Type of what `assetUrl` actually contains. */
  readonly mimeType: string;
  /** Format of what `assetUrl` actually contains; `text` for specifications. */
  readonly format: DesignOutputFormat | 'text';
  /** For specifications: the file format the caller asked to have produced. */
  readonly requestedFormat?: DesignOutputFormat;
  /** For specifications: the plain-text description, without URI encoding. */
  readonly specification?: string;
  readonly width?: number;
  readonly height?: number;
}
