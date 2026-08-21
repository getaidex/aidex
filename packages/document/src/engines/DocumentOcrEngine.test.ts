import type { AidexRequest, ExecutionContext, Provider } from '@aidex/core';
import { StubProvider } from '@aidex/providers';
import { describe, expect, it } from 'vitest';
import { InvalidDocumentEngineInputError } from '../errors/InvalidDocumentEngineInputError.js';
import { DocumentOcrEngine } from './DocumentOcrEngine.js';

function makeContext(provider: Provider, request?: AidexRequest): ExecutionContext {
  return { config: { provider }, provider, request };
}

describe('DocumentOcrEngine', () => {
  it('exposes id/name/description/version', () => {
    const engine = new DocumentOcrEngine();
    expect(engine.id).toBe('document.ocr');
    expect(engine.name).toBe('Document OCR');
    expect(engine.description).toBeTruthy();
    expect(engine.version).toBe('1.0.0');
  });

  it('extracts text from a valid image document via the configured provider', async () => {
    const provider = new StubProvider();
    const engine = new DocumentOcrEngine();

    const result = await engine.execute(
      makeContext(provider, {
        strategy: 'document.ocr',
        input: { source: { content: 'BASE64IMG', mimeType: 'image/png' } },
      })
    );

    expect(result.text.length).toBeGreaterThan(0);
  });

  it('rejects a request with no input at all', async () => {
    const provider = new StubProvider();
    const engine = new DocumentOcrEngine();

    await expect(engine.execute(makeContext(provider))).rejects.toBeInstanceOf(
      InvalidDocumentEngineInputError
    );
  });

  it('rejects a text/* source', async () => {
    const provider = new StubProvider();
    const engine = new DocumentOcrEngine();

    await expect(
      engine.execute(
        makeContext(provider, {
          strategy: 'document.ocr',
          input: { source: { content: 'plain text', mimeType: 'text/plain' } },
        })
      )
    ).rejects.toThrow('unsupported mimeType');
  });
});
