import { describe, expect, it } from 'vitest';
import type { ExecutionContext } from '@aidex/core';
import { DocumentOcrEngine } from '../engines/DocumentOcrEngine.js';
import { DocumentReviewEngine } from '../engines/DocumentReviewEngine.js';
import { DocumentSummarizeEngine } from '../engines/DocumentSummarizeEngine.js';

function context(input: unknown, content = 'text read'): ExecutionContext {
  const provider = { name: 'stub', generate: async () => ({ content }) };
  return { config: { provider }, provider, request: { strategy: 'x', input } } as unknown as ExecutionContext;
}
const source = (extra: object) => ({ source: { content: 'aGVsbG8=', mimeType: 'image/png', ...extra } });

describe('document input validation', () => {
  it('enforces a configured size limit', async () => {
    const engine = new DocumentSummarizeEngine({ limits: { maxContentLength: 4 } });
    await expect(engine.execute(context(source({ content: 'hello', mimeType: 'text/plain' })))).rejects.toThrow('character limit');
  });

  it.each([
    ['blank content', { content: '  \n ' }],
    ['bad mime type', { mimeType: 'png' }],
    ['control characters in the filename', { filename: 'a\u0000.png' }],
  ])('rejects %s', async (_name, extra) => {
    await expect(new DocumentOcrEngine().execute(context(source(extra)))).rejects.toThrow('source.');
  });

  it('returns a page only when the caller identifies it', async () => {
    const engine = new DocumentOcrEngine();
    await expect(engine.execute(context({ ...source({}), pageNumber: 3 })))
      .resolves.toEqual({ text: 'text read', pages: [{ pageNumber: 3, text: 'text read' }] });
    await expect(engine.execute(context(source({})))).resolves.toEqual({ text: 'text read' });
    await expect(engine.execute(context({ ...source({ mimeType: 'application/pdf' }), pageNumber: 1 }))).rejects.toThrow('single');
    await expect(engine.execute(context({ ...source({}), pageNumber: 0 }))).rejects.toThrow('positive integer');
  });
});

describe('review excerpts', () => {
  it('keeps a quote when the model returns one and omits a null', async () => {
    const content = JSON.stringify({ findings: [
      { issue: 'a', severity: 'low', recommendation: 'b', quote: 'within 7 days' },
      { issue: 'c', severity: 'low', recommendation: 'd', quote: null },
    ] });
    const result = await new DocumentReviewEngine().execute(context(source({ content: 'Pay within 7 days', mimeType: 'text/plain' }), content));
    expect(result.findings[0].quote).toBe('within 7 days');
    expect(result.findings[1]).not.toHaveProperty('quote');
  });
});
