import type { MediaAssetResult } from '../../types/media.types.js';

/**
 * `Provider.generate()` is text-only, so these engines cannot render media.
 * The result is labelled as what it is: a UTF-8 text specification, with the
 * media type the caller asked for kept separately in `requestedMimeType`.
 */
export function mediaAssetFromDescription(description: string, requestedMimeType: string): MediaAssetResult {
  return {
    artifactType: 'specification',
    assetUrl: `data:text/plain;charset=utf-8,${encodeURIComponent(description)}`,
    mimeType: 'text/plain;charset=utf-8',
    requestedMimeType,
    specification: description,
  };
}
