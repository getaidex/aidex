import type { DesignAssetResult } from '../../types/DesignAssetResult.js';
import type { DesignOutputFormat } from '../../types/DesignOutputFormat.js';

/**
 * `Provider.generate()` is text-only, so these engines cannot render designs.
 * The result is labelled as a UTF-8 text specification, with the format the
 * caller asked for kept separately in `requestedFormat`.
 */
export function assetFromDescription(description: string, requestedFormat: DesignOutputFormat): DesignAssetResult {
  return {
    artifactType: 'specification',
    assetUrl: `data:text/plain;charset=utf-8,${encodeURIComponent(description)}`,
    mimeType: 'text/plain;charset=utf-8',
    format: 'text',
    requestedFormat,
    specification: description,
  };
}
