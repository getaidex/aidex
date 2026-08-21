import type { GenerateContentResponse } from '@google/genai';
import { describe, expect, it } from 'vitest';
import type { ConversationTurn, ToolDeclaration } from '../tool-calling/types.js';
import { UnsupportedContentError } from '../shared/errors.js';
import { fromGeminiResponse, fromGeminiToolCallResponse, toGeminiRequest, toGeminiToolsRequest } from './mapping.js';

const GET_WEATHER: ToolDeclaration = {
  name: 'get_weather',
  description: 'Get current weather for a location',
  parameters: { type: 'object', properties: { location: { type: 'string' } }, required: ['location'] },
};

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

describe('toGeminiToolsRequest', () => {
  const USER_TURN: ConversationTurn = { role: 'user', content: [{ type: 'text', text: 'what is the weather?' }] };

  it('maps a single user turn and declares the given tool as a functionDeclaration', () => {
    const request = toGeminiToolsRequest([USER_TURN], [GET_WEATHER], 'gemini-2.0-flash');

    expect(request).toEqual({
      model: 'gemini-2.0-flash',
      contents: [{ role: 'user', parts: [{ text: 'what is the weather?' }] }],
      config: {
        tools: [
          {
            functionDeclarations: [
              {
                name: 'get_weather',
                description: 'Get current weather for a location',
                parametersJsonSchema: GET_WEATHER.parameters,
              },
            ],
          },
        ],
      },
    });
  });

  it('omits tools from config entirely when none are given', () => {
    const request = toGeminiToolsRequest([USER_TURN], [], 'gemini-2.0-flash');
    expect(request.config).toBeUndefined();
  });

  it('maps an assistant turn to role "model"', () => {
    const assistantTurn: ConversationTurn = {
      role: 'assistant',
      content: [{ type: 'tool_use', id: 'call_0', name: 'get_weather', input: { location: 'nyc' } }],
    };

    const request = toGeminiToolsRequest([USER_TURN, assistantTurn], [GET_WEATHER], 'gemini-2.0-flash');

    expect(request.contents).toEqual([
      { role: 'user', parts: [{ text: 'what is the weather?' }] },
      {
        role: 'model',
        parts: [{ functionCall: { id: 'call_0', name: 'get_weather', args: { location: 'nyc' } } }],
      },
    ]);
  });

  it('maps a tool-result turn to role "user" carrying a functionResponse part, correlated by id', () => {
    const toolTurn: ConversationTurn = {
      role: 'tool',
      content: [{ type: 'tool_result', toolUseId: 'call_0', content: '72F and sunny' }],
    };

    const request = toGeminiToolsRequest([USER_TURN, toolTurn], [GET_WEATHER], 'gemini-2.0-flash');

    expect(request.contents).toEqual([
      { role: 'user', parts: [{ text: 'what is the weather?' }] },
      { role: 'user', parts: [{ functionResponse: { id: 'call_0', response: { output: '72F and sunny' } } }] },
    ]);
  });

  it('maps a tool_result with isError:true onto a functionResponse error field', () => {
    const toolTurn: ConversationTurn = {
      role: 'tool',
      content: [{ type: 'tool_result', toolUseId: 'call_0', content: 'location not found', isError: true }],
    };

    const request = toGeminiToolsRequest([toolTurn], [], 'gemini-2.0-flash');

    expect(request.contents).toEqual([
      { role: 'user', parts: [{ functionResponse: { id: 'call_0', response: { error: 'location not found' } } }] },
    ]);
  });

  it('attaches the abort signal onto config.abortSignal alongside tools', () => {
    const controller = new AbortController();
    const request = toGeminiToolsRequest([USER_TURN], [GET_WEATHER], 'gemini-2.0-flash', controller.signal);
    expect(request.config?.abortSignal).toBe(controller.signal);
  });
});

describe('fromGeminiToolCallResponse', () => {
  it('parses a single functionCall part into ProviderResponse.toolCalls', () => {
    const sdkResponse = {
      text: '',
      modelVersion: 'gemini-2.0-flash',
      candidates: [
        {
          content: {
            parts: [{ functionCall: { id: 'call_1', name: 'get_weather', args: { location: 'nyc' } } }],
          },
        },
      ],
    } as unknown as GenerateContentResponse;

    const response = fromGeminiToolCallResponse(sdkResponse, 'gemini', 'gemini-2.0-flash');

    expect(response.toolCalls).toEqual([
      { type: 'tool_use', id: 'call_1', name: 'get_weather', input: { location: 'nyc' } },
    ]);
  });

  it('synthesizes a deterministic positional id when Gemini omits FunctionCall.id', () => {
    const sdkResponse = {
      text: '',
      candidates: [{ content: { parts: [{ functionCall: { name: 'get_weather', args: {} } }] } }],
    } as unknown as GenerateContentResponse;

    const response = fromGeminiToolCallResponse(sdkResponse, 'gemini', 'gemini-2.0-flash');

    expect(response.toolCalls?.[0].id).toBe('call_0');
  });

  it('parses multiple functionCall parts from one response, all in order', () => {
    const sdkResponse = {
      text: '',
      candidates: [
        {
          content: {
            parts: [
              { functionCall: { name: 'get_weather', args: { location: 'nyc' } } },
              { functionCall: { name: 'get_time', args: { location: 'nyc' } } },
            ],
          },
        },
      ],
    } as unknown as GenerateContentResponse;

    const response = fromGeminiToolCallResponse(sdkResponse, 'gemini', 'gemini-2.0-flash');

    expect(response.toolCalls).toEqual([
      { type: 'tool_use', id: 'call_0', name: 'get_weather', input: { location: 'nyc' } },
      { type: 'tool_use', id: 'call_1', name: 'get_time', input: { location: 'nyc' } },
    ]);
  });

  it('leaves toolCalls undefined and content populated for a normal text-only response', () => {
    const sdkResponse = {
      text: 'the weather is nice',
      candidates: [{ content: { parts: [{ text: 'the weather is nice' }] } }],
    } as unknown as GenerateContentResponse;

    const response = fromGeminiToolCallResponse(sdkResponse, 'gemini', 'gemini-2.0-flash');

    expect(response.content).toBe('the weather is nice');
    expect(response.toolCalls).toBeUndefined();
  });

  it('sets provider/requestedModel/actualModel metadata', () => {
    const sdkResponse = { text: '', modelVersion: 'gemini-2.0-flash', candidates: [] } as unknown as GenerateContentResponse;

    const response = fromGeminiToolCallResponse(sdkResponse, 'gemini', 'gemini-2.0-flash');

    expect(response.metadata).toMatchObject({
      provider: 'gemini',
      model: 'gemini-2.0-flash',
      requestedModel: 'gemini-2.0-flash',
      actualModel: 'gemini-2.0-flash',
    });
  });

  it('keeps the full native SDK response on raw', () => {
    const sdkResponse = { text: '', candidates: [] } as unknown as GenerateContentResponse;
    const response = fromGeminiToolCallResponse(sdkResponse, 'gemini', 'gemini-2.0-flash');
    expect(response.raw).toBe(sdkResponse);
  });
});
