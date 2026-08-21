import type { GenerateContentResponse } from '@google/genai';
import { describe, expect, it } from 'vitest';
import { UnsupportedContentError } from '../shared/errors.js';
import { fromGeminiResponse, toGeminiRequest } from './mapping.js';

describe('toGeminiRequest', () => {
  it('maps prompt.content to contents and passes the model through', () => {
    const request = toGeminiRequest({ content: 'hello' }, 'gemini-2.0-flash');

    expect(request).toEqual({ model: 'gemini-2.0-flash', contents: 'hello' });
  });

  it('attaches the abort signal onto config.abortSignal when given', () => {
    const controller = new AbortController();

    const request = toGeminiRequest({ content: 'hi' }, 'gemini-2.0-flash', controller.signal);

    expect(request.config).toEqual({ abortSignal: controller.signal });
  });

  it('omits config entirely when no abort signal is given', () => {
    const request = toGeminiRequest({ content: 'hi' }, 'gemini-2.0-flash');
    expect(request.config).toBeUndefined();
  });

  it('maps an inline image ContentPart to inlineData', () => {
    const request = toGeminiRequest(
      { content: [{ type: 'image', source: { kind: 'inline', data: 'BASE64DATA' }, mimeType: 'image/png' }] },
      'gemini-2.0-flash'
    );

    expect(request.contents).toEqual([{ inlineData: { data: 'BASE64DATA', mimeType: 'image/png' } }]);
  });

  it('maps an inline PDF file ContentPart to inlineData', () => {
    const request = toGeminiRequest(
      {
        content: [
          {
            type: 'file',
            source: { kind: 'inline', data: 'PDFBASE64' },
            mimeType: 'application/pdf',
            filename: 'resume.pdf',
          },
        ],
      },
      'gemini-2.0-flash'
    );

    expect(request.contents).toEqual([{ inlineData: { data: 'PDFBASE64', mimeType: 'application/pdf' } }]);
  });

  it('maps mixed text + image parts in order', () => {
    const request = toGeminiRequest(
      {
        content: [
          { type: 'text', text: 'Describe this image.' },
          { type: 'image', source: { kind: 'inline', data: 'IMGDATA' }, mimeType: 'image/jpeg' },
        ],
      },
      'gemini-2.0-flash'
    );

    expect(request.contents).toEqual([
      { text: 'Describe this image.' },
      { inlineData: { data: 'IMGDATA', mimeType: 'image/jpeg' } },
    ]);
  });

  it('throws UnsupportedContentError for a url-sourced image', () => {
    expect(() =>
      toGeminiRequest(
        {
          content: [
            { type: 'image', source: { kind: 'url', url: 'https://example.com/a.png' }, mimeType: 'image/png' },
          ],
        },
        'gemini-2.0-flash'
      )
    ).toThrow(UnsupportedContentError);
  });

  it('throws UnsupportedContentError for an unimplemented modality', () => {
    expect(() =>
      toGeminiRequest(
        { content: [{ type: 'audio', source: { kind: 'inline', data: 'AUDIO' }, mimeType: 'audio/mp3' }] },
        'gemini-2.0-flash'
      )
    ).toThrow(UnsupportedContentError);
  });
});

describe('fromGeminiResponse', () => {
  it('maps sdkResponse.text onto content', () => {
    const sdkResponse = { text: 'the answer' } as GenerateContentResponse;

    const response = fromGeminiResponse(sdkResponse, { content: 'q' }, 'gemini', 'gemini-2.0-flash');

    expect(response.content).toBe('the answer');
  });

  it('falls back to an empty string when the SDK response has no text', () => {
    const sdkResponse = {} as GenerateContentResponse;

    const response = fromGeminiResponse(sdkResponse, { content: 'q' }, 'gemini', 'gemini-2.0-flash');

    expect(response.content).toBe('');
  });

  it('preserves prompt.metadata and appends provider/model/finishReason', () => {
    const sdkResponse = {
      text: 'ok',
      modelVersion: 'gemini-2.0-flash-001',
      candidates: [{ finishReason: 'STOP' }],
    } as GenerateContentResponse;

    const response = fromGeminiResponse(
      sdkResponse,
      { content: 'q', metadata: { traceId: 'abc' } },
      'gemini',
      'gemini-2.0-flash-001'
    );

    expect(response.metadata).toEqual({
      traceId: 'abc',
      provider: 'gemini',
      model: 'gemini-2.0-flash-001',
      requestedModel: 'gemini-2.0-flash-001',
      actualModel: 'gemini-2.0-flash-001',
      finishReason: 'STOP',
    });
  });

  it('sets model/requestedModel/actualModel distinctly, demonstrating the requested-vs-actual pairing', () => {
    const sdkResponse = {
      text: 'ok',
      modelVersion: 'gemini-2.0-flash-001',
    } as GenerateContentResponse;

    const response = fromGeminiResponse(
      sdkResponse,
      { content: 'q', metadata: { traceId: 'xyz' } },
      'gemini',
      'gemini-2.0-flash'
    );

    expect(response.metadata).toMatchObject({
      traceId: 'xyz',
      provider: 'gemini',
      model: 'gemini-2.0-flash-001',
      requestedModel: 'gemini-2.0-flash',
      actualModel: 'gemini-2.0-flash-001',
    });
  });

  it('maps usage using the standardized inputTokens/outputTokens/totalTokens names', () => {
    const sdkResponse = {
      text: 'ok',
      usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 20, totalTokenCount: 30 },
    } as GenerateContentResponse;

    const response = fromGeminiResponse(sdkResponse, { content: 'q' }, 'gemini', 'gemini-2.0-flash');

    expect(response.metadata?.usage).toEqual({
      inputTokens: 10,
      outputTokens: 20,
      totalTokens: 30,
    });
  });

  it('omits usage entirely when the SDK response has no usageMetadata', () => {
    const sdkResponse = { text: 'ok' } as GenerateContentResponse;

    const response = fromGeminiResponse(sdkResponse, { content: 'q' }, 'gemini', 'gemini-2.0-flash');

    expect(response.metadata?.usage).toBeUndefined();
  });

  it('propagates executionId from prompt.metadata through to response.metadata', () => {
    const sdkResponse = { text: 'ok' } as GenerateContentResponse;

    const response = fromGeminiResponse(
      sdkResponse,
      { content: 'q', metadata: { executionId: 'exec-e2e-2' } },
      'gemini',
      'gemini-2.0-flash'
    );

    expect(response.metadata?.executionId).toBe('exec-e2e-2');
  });

  it('keeps the full native SDK response on raw', () => {
    const sdkResponse = { text: 'ok', modelVersion: 'x' } as GenerateContentResponse;

    const response = fromGeminiResponse(sdkResponse, { content: 'q' }, 'gemini', 'gemini-2.0-flash');

    expect(response.raw).toBe(sdkResponse);
  });
});
