import { describe, expect, it } from 'vitest';
import { assessDocumentQuality, DocumentInspectionError, traceFields, traceQuotes } from './index.js';

const pages = [
  { pageNumber: 1, text: 'Invoice INV-42\nTotal due: 1,100.50 INR' },
  { pageNumber: 2, text: 'Payment terms: 30 days. Invoice INV-42' },
];

describe('provenance', () => {
  it('reports the pages a value really occurs on', () => {
    expect(traceFields({ number: 'inv-42', terms: '30  days', vendor: 'Acme Ltd' }, pages)).toEqual({
      number: { status: 'multiple-pages', pages: [1, 2], method: 'text-match' },
      terms: { status: 'found', pages: [2], method: 'text-match' },
      vendor: { status: 'not-found', pages: [], method: 'text-match' },
    });
  });

  it('does not match inside longer numbers or words, or on very short values', () => {
    expect(traceQuotes(['100', '1,100', 'voice', '30'], pages).map((t) => t.status))
      .toEqual(['not-found', 'not-found', 'not-found', 'too-short']);
    expect(traceQuotes(['1,100.50'], pages)[0].pages).toEqual([1]);
  });

  it('rejects invalid pages', () => {
    expect(() => traceQuotes(['abc'], [{ pageNumber: 0, text: '' }])).toThrow(DocumentInspectionError);
    expect(() => traceQuotes(['abc'], [pages[0], pages[0]])).toThrow('unique');
    expect(() => traceQuotes([5 as never], pages)).toThrow(DocumentInspectionError);
  });
});

describe('assessDocumentQuality', () => {
  it('finds gaps, empty and repeated pages and low resolution', () => {
    const size = { pixelWidth: 800, pixelHeight: 1100, widthInches: 8, heightInches: 11 };
    const report = assessDocumentQuality(
      [{ pageNumber: 1, text: 'same', ...size }, { pageNumber: 3, text: ' Same ', ...size }, { pageNumber: 4, text: '  ' }],
      { expectedPageCount: 3 },
    );
    expect(report.findings.map((f) => [f.code, f.pageNumber])).toEqual([
      ['missing-page', 2], ['low-resolution', 1], ['duplicate-text', 3], ['low-resolution', 3],
      ['unexpected-page', 4], ['no-text', 4],
    ]);
    expect(report.checked).toEqual(['page-sequence', 'text']);
    expect(report.notChecked).toContain('resolution');
  });

  it('does not claim checks it had no data for', () => {
    expect(assessDocumentQuality([]).checked).toEqual([]);
    expect(assessDocumentQuality([{ pageNumber: 1 }]).checked).toEqual(['page-sequence']);
    expect(() => assessDocumentQuality([], { expectedPageCount: 0 })).toThrow(DocumentInspectionError);
  });
});
