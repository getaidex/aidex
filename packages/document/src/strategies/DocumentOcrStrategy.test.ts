import type { ExecutionContext, Prompt, Provider } from '@aidex/core';
import { ObservabilityBus } from '@aidex/observability';
import { PromptRegistry } from '@aidex/prompts';
import { StubProvider } from '@aidex/providers';
import { describe, expect, it } from 'vitest';
import { InvalidDocumentEngineInputError } from '../errors/InvalidDocumentEngineInputError.js';
import { DOCUMENT_OCR_PROMPT } from '../prompts/documentOcrPrompt.js';
import { DocumentOcrStrategy, parseDocumentOcrResponse } from './DocumentOcrStrategy.js';

function makePrompts(): PromptRegistry {
  const prompts = new PromptRegistry();
  prompts.register(DOCUMENT_OCR_PROMPT);
  return prompts;
}

function makeContext(provider: Provider): ExecutionContext {
  return { config: { provider }, provider };
}

describe('DocumentOcrStrategy', () => {
  it('exposes its name and version', () => {
    const strategy = new DocumentOcrStrategy(makePrompts());
    expect(strategy.name).toBe('document-ocr');
    expect(strategy.version).toBe('1.0.0');
  });

  it('sends the image as an image ContentPart alongside a text instruction', async () => {
    let seenContent: Prompt['content'] | undefined;
    const provider: Provider = {
      name: 'inline',
      async generate(prompt) {
        seenContent = prompt.content;
        return { content: 'extracted text' };
      },
    };
    const strategy = new DocumentOcrStrategy(makePrompts());

    await strategy.execute(
      { strategy: 'document-ocr', input: { source: { content: 'BASE64IMG', mimeType: 'image/png' } } },
      makeContext(provider)
    );

    expect(Array.isArray(seenContent)).toBe(true);
    const parts = seenContent as Exclude<Prompt['content'], string>;
    expect(parts).toHaveLength(2);
    expect(parts[0]).toMatchObject({ type: 'text' });
    expect(parts[1]).toEqual({
      type: 'image',
      source: { kind: 'inline', data: 'BASE64IMG' },
      mimeType: 'image/png',
    });
  });

  it('sends a PDF source as a file ContentPart, carrying filename through', async () => {
    let seenContent: Prompt['content'] | undefined;
    const provider: Provider = {
      name: 'inline',
      async generate(prompt) {
        seenContent = prompt.content;
        return { content: 'extracted text' };
      },
    };
    const strategy = new DocumentOcrStrategy(makePrompts());

    await strategy.execute(
      {
        strategy: 'document-ocr',
        input: { source: { content: 'BASE64PDF', mimeType: 'application/pdf', filename: 'resume.pdf' } },
      },
      makeContext(provider)
    );

    const parts = seenContent as Exclude<Prompt['content'], string>;
    expect(parts[1]).toEqual({
      type: 'file',
      source: { kind: 'inline', data: 'BASE64PDF' },
      mimeType: 'application/pdf',
      filename: 'resume.pdf',
    });
  });

  it('omits the language instruction when the request does not specify a language', async () => {
    let seenContent: Prompt['content'] | undefined;
    const provider: Provider = {
      name: 'inline',
      async generate(prompt) {
        seenContent = prompt.content;
        return { content: 'ok' };
      },
    };
    const strategy = new DocumentOcrStrategy(makePrompts());

    await strategy.execute(
      { strategy: 'document-ocr', input: { source: { content: 'IMG', mimeType: 'image/png' } } },
      makeContext(provider)
    );

    const parts = seenContent as Exclude<Prompt['content'], string>;
    const textPart = parts[0] as { type: 'text'; text: string };
    expect(textPart.text).not.toContain('The document is in');
  });

  it('substitutes the requested language into the instruction text', async () => {
    let seenContent: Prompt['content'] | undefined;
    const provider: Provider = {
      name: 'inline',
      async generate(prompt) {
        seenContent = prompt.content;
        return { content: 'ok' };
      },
    };
    const strategy = new DocumentOcrStrategy(makePrompts());

    await strategy.execute(
      {
        strategy: 'document-ocr',
        input: { source: { content: 'IMG', mimeType: 'image/png' }, language: 'French' },
      },
      makeContext(provider)
    );

    const parts = seenContent as Exclude<Prompt['content'], string>;
    const textPart = parts[0] as { type: 'text'; text: string };
    expect(textPart.text).toContain('The document is in French.');
  });

  it('rejects a missing source', async () => {
    const provider = new StubProvider();
    const strategy = new DocumentOcrStrategy(makePrompts());

    await expect(
      strategy.execute({ strategy: 'document-ocr', input: {} }, makeContext(provider))
    ).rejects.toBeInstanceOf(InvalidDocumentEngineInputError);
  });

  it('rejects a text/* source — there is nothing for OCR to extract', async () => {
    const provider = new StubProvider();
    const strategy = new DocumentOcrStrategy(makePrompts());

    await expect(
      strategy.execute(
        { strategy: 'document-ocr', input: { source: { content: 'plain text', mimeType: 'text/plain' } } },
        makeContext(provider)
      )
    ).rejects.toThrow('unsupported mimeType');
  });

  it('propagates a rejected provider call without catching it', async () => {
    const providerError = new Error('provider exploded');
    const provider: Provider = {
      name: 'inline',
      async generate() {
        throw providerError;
      },
    };
    const strategy = new DocumentOcrStrategy(makePrompts());

    await expect(
      strategy.execute(
        { strategy: 'document-ocr', input: { source: { content: 'IMG', mimeType: 'image/png' } } },
        makeContext(provider)
      )
    ).rejects.toBe(providerError);
  });

  it('records provider/duration/tokens events on success when observability is configured', async () => {
    const provider: Provider = {
      name: 'test-provider',
      async generate() {
        return {
          content: 'extracted text',
          metadata: { usage: { inputTokens: 50, outputTokens: 10, totalTokens: 60 } },
        };
      },
    };
    const observability = new ObservabilityBus();
    const strategy = new DocumentOcrStrategy(makePrompts(), { observability });

    await strategy.execute(
      { strategy: 'document-ocr', input: { source: { content: 'IMG', mimeType: 'image/png' } } },
      makeContext(provider)
    );

    const events = observability.getTimeline().map((e) => e.event);
    expect(events).toEqual(['provider', 'duration', 'tokens']);
  });
});

describe('parseDocumentOcrResponse', () => {
  it('trims the response content into DocumentOcrResult.text', () => {
    const result = parseDocumentOcrResponse({ content: '  extracted text.  ' });
    expect(result).toEqual({ text: 'extracted text.' });
  });
});
