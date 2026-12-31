/**
 * The one field genuinely common across media operations that benefit
 * from a free-text description of intent — generating new media, editing
 * existing media, planning a storyboard, applying a general transform.
 * Deliberately NOT extended by every request in this pack: purely
 * technical, parameter-driven operations (`image.optimize`,
 * `video.thumbnail`, `audio.transcribe`, `audio.summarize`,
 * `asset.convert`) are fully described by their own explicit fields —
 * forcing a "creative brief" onto "convert this file to mp4" would be
 * artificial, the same reason @aidex/content never gave every request one
 * shared base type either.
 */
export interface MediaBrief {
  readonly brief: string;
}

/** A reference to an existing media asset — the input every transformation/technical operation in this pack starts from. */
export interface MediaSource {
  readonly url: string;
  readonly mimeType: string;
}

/**
 * `specification`: a text description of what should be produced, not the
 * media itself. `rendered`: `assetUrl` holds bytes of the stated `mimeType`.
 */
export type ArtifactType = 'specification' | 'rendered';

/** The result shape for any operation that produces exactly one output file. Operations with a genuinely richer result (multiple variants, transcribed text, a storyboard) define their own instead. */
export interface MediaAssetResult {
  readonly artifactType: ArtifactType;
  readonly assetUrl: string;
  /** Type of what `assetUrl` actually contains. */
  readonly mimeType: string;
  /** For specifications: the media type the caller asked to have produced. */
  readonly requestedMimeType?: string;
  /** For specifications: the plain-text description, without URI encoding. */
  readonly specification?: string;
}

// --- General (spans any media kind) ---

/** Purely parametric — the target format fully describes the operation, no brief needed. */
export interface AssetConvertRequest {
  readonly source: MediaSource;
  readonly targetFormat: string;
}
export type AssetConvertResult = MediaAssetResult;

/** `brief` describes the transform to apply (e.g. "crop to a square, remove the background"). */
export interface AssetTransformRequest extends MediaBrief {
  readonly source: MediaSource;
}
export type AssetTransformResult = MediaAssetResult;
