import { describe, expect, it } from 'vitest';
import { UnsupportedContentError } from '../shared/errors.js';
import { fromOpenAIResponse, toOpenAIRequest } from './mapping.js';
import type OpenAI from 'openai';

describe('toOpenAIRequest', () => {
  it('maps prompt.content into a single user message with the given model', () => {
    const request = toOpenAIRequest({ content: 'hello there' }, 'gpt-5-nano');
    expect(request).toEqual({
      model: 'gpt-5-nano',
      messages: [{ role: 'user', content: 'hello there' }],
    });
  });

  it('maps an inline image ContentPart to an image_url data URI', () => {
    const request = toOpenAIRequest(
      { content: [{ type: 'image', source: { kind: 'inline', data: 'BASE64DATA' }, mimeType: 'image/png' }] },
      'gpt-5-nano'
    );

    expect(request.messages).toEqual([
      { role: 'user', content: [{ type: 'image_url', image_url: { url: 'data:image/png;base64,BASE64DATA' } }] },
    ]);
  });

  it('maps a url-sourced image ContentPart to image_url with the url passed through', () => {
    const request = toOpenAIRequest(
      {
        content: [
          { type: 'image', source: { kind: 'url', url: 'https://example.com/a.png' }, mimeType: 'image/png' },
        ],
      },
      'gpt-5-nano'
    );

    expect(request.messages).toEqual([
      { role: 'user', content: [{ type: 'image_url', image_url: { url: 'https://example.com/a.png' } }] },
    ]);
  });

  it('maps an inline PDF file ContentPart to a file content part with file_data', () => {
    const request = toOpenAIRequest(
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
      'gpt-5-nano'
    );

    expect(request.messages).toEqual([
      {
        role: 'user',
        content: [{ type: 'file', file: { file_data: 'data:application/pdf;base64,PDFBASE64', filename: 'resume.pdf' } }],
      },
    ]);
  });

  it('throws UnsupportedContentError for a url-sourced file', () => {
    expect(() =>
      toOpenAIRequest(
        {
          content: [
            { type: 'file', source: { kind: 'url', url: 'https://example.com/a.pdf' }, mimeType: 'application/pdf' },
          ],
        },
        'gpt-5-nano'
      )
    ).toThrow(UnsupportedContentError);
  });

  it('throws UnsupportedContentError for an unimplemented modality', () => {
    expect(() =>
      toOpenAIRequest(
        { content: [{ type: 'audio', source: { kind: 'inline', data: 'AUDIO' }, mimeType: 'audio/mp3' }] },
        'gpt-5-nano'
      )
    ).toThrow(UnsupportedContentError);
  });
});

describe('fromOpenAIResponse', () => {
  const baseResponse = {
    id: 'chatcmpl-1',
    model: 'gpt-5-nano',
    choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content: 'hi back' } }],
  } as unknown as OpenAI.Chat.Completions.ChatCompletion;

  it('maps choices[0].message.content onto ProviderResponse.content', () => {
    const response = fromOpenAIResponse(baseResponse, { content: 'hello' }, 'openai', 'gpt-5-nano');
    expect(response.content).toBe('hi back');
  });

  it('falls back to an empty string when there is no choice', () => {
    const empty = { id: 'x', model: 'gpt-5-nano', choices: [] } as unknown as OpenAI.Chat.Completions.ChatCompletion;
    const response = fromOpenAIResponse(empty, { content: 'hi' }, 'openai', 'gpt-5-nano');
    expect(response.content).toBe('');
  });

  it('sets model/requestedModel/actualModel and preserves prompt.metadata', () => {
    const response = fromOpenAIResponse(
      baseResponse,
      { content: 'hi', metadata: { traceId: 'abc' } },
      'openai',
      'gpt-5-nano'
    );
    expect(response.metadata).toMatchObject({
      traceId: 'abc',
      provider: 'openai',
      model: 'gpt-5-nano',
      requestedModel: 'gpt-5-nano',
      actualModel: 'gpt-5-nano',
      finishReason: 'stop',
    });
  });

  it('maps usage token fields when present', () => {
    const withUsage = {
      ...baseResponse,
      usage: { prompt_tokens: 5, completion_tokens: 7, total_tokens: 12 },
    } as unknown as OpenAI.Chat.Completions.ChatCompletion;

    const response = fromOpenAIResponse(withUsage, { content: 'hi' }, 'openai', 'gpt-5-nano');
    expect(response.metadata?.usage).toEqual({ inputTokens: 5, outputTokens: 7, totalTokens: 12 });
  });

  it('omits usage entirely when the SDK response has none', () => {
    const response = fromOpenAIResponse(baseResponse, { content: 'hi' }, 'openai', 'gpt-5-nano');
    expect(response.metadata?.usage).toBeUndefined();
  });

  it('populates raw with the full native SDK response', () => {
    const response = fromOpenAIResponse(baseResponse, { content: 'hi' }, 'openai', 'gpt-5-nano');
    expect(response.raw).toBe(baseResponse);
  });
});
