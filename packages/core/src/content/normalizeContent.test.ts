import { describe, expect, it } from 'vitest';
import { normalizeContent } from './normalizeContent.js';

describe('normalizeContent', () => {
  it('wraps a plain string into a single text part', () => {
    const result = normalizeContent('hello');

    expect(result.parts).toEqual([{ type: 'text', text: 'hello' }]);
    expect(result.modalities).toEqual(['text']);
  });

  it('passes an already-structured ContentPart array through unchanged', () => {
    const parts = [
      { type: 'text' as const, text: 'describe this' },
      {
        type: 'image' as const,
        source: { kind: 'inline' as const, data: 'AAAA' },
        mimeType: 'image/png',
      },
    ];

    const result = normalizeContent(parts);

    expect(result.parts).toBe(parts);
    expect(result.modalities).toEqual(['text', 'image']);
  });

  it('deduplicates repeated modalities', () => {
    const parts = [
      { type: 'text' as const, text: 'a' },
      { type: 'text' as const, text: 'b' },
      {
        type: 'image' as const,
        source: { kind: 'url' as const, url: 'https://example.com/a.png' },
        mimeType: 'image/png',
      },
    ];

    const result = normalizeContent(parts);

    expect(result.modalities).toEqual(['text', 'image']);
  });

  it('returns an empty modalities list for an empty content array', () => {
    const result = normalizeContent([]);

    expect(result.parts).toEqual([]);
    expect(result.modalities).toEqual([]);
  });
});
