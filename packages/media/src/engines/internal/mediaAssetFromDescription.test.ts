import { describe, expect, it } from 'vitest';
import { mediaAssetFromDescription } from './mediaAssetFromDescription.js';

describe('mediaAssetFromDescription', () => {
  it('encodes the description into a data: URI and keeps the given mimeType', () => {
    const result = mediaAssetFromDescription('A minimalist blue product shot', 'image/png');
    expect(result.assetUrl).toBe('data:text/plain;charset=utf-8,A%20minimalist%20blue%20product%20shot');
    expect(result.requestedMimeType).toBe('image/png');
  });

  it('is dereferenceable — decoding the URI recovers the original description', () => {
    const description = 'A warm, hand-drawn scene with coffee cups & bold type';
    const result = mediaAssetFromDescription(description, 'video/mp4');
    const [, encoded] = result.assetUrl.split(',');
    expect(decodeURIComponent(encoded)).toBe(description);
  });
});

describe('artifact labelling', () => {
  it('never labels a text description as the requested media type', () => {
    const result = mediaAssetFromDescription('A sunset — ₹ & <b>', 'video/mp4');
    expect(result).toMatchObject({
      artifactType: 'specification',
      mimeType: 'text/plain;charset=utf-8',
      requestedMimeType: 'video/mp4',
      specification: 'A sunset — ₹ & <b>',
    });
    expect(result.assetUrl.startsWith(`data:${result.mimeType},`)).toBe(true);
  });
});
