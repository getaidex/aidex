import { describe, expect, it } from 'vitest';
import { UnsupportedContentError } from '../shared/errors.js';
import { ToolCallArgumentsParseError } from '../tool-calling/errors.js';
import type { ConversationTurn, ToolDeclaration } from '../tool-calling/types.js';
import { fromOpenAIResponse, fromOpenAIToolResponse, toOpenAIRequest, toOpenAIToolsRequest } from './mapping.js';
import type OpenAI from 'openai';

const GET_WEATHER: ToolDeclaration = {
  name: 'get_weather',
  description: 'Get current weather for a location',
  parameters: { type: 'object', properties: { location: { type: 'string' } }, required: ['location'] },
};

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

describe('toOpenAIToolsRequest', () => {
  const USER_TURN: ConversationTurn = { role: 'user', content: [{ type: 'text', text: 'what is the weather?' }] };

  it('maps a single user turn and declares the given tool', () => {
    const request = toOpenAIToolsRequest([USER_TURN], [GET_WEATHER], 'gpt-5-nano');

    expect(request).toEqual({
      model: 'gpt-5-nano',
      messages: [{ role: 'user', content: [{ type: 'text', text: 'what is the weather?' }] }],
      tools: [
        {
          type: 'function',
          function: {
            name: 'get_weather',
            description: 'Get current weather for a location',
            parameters: GET_WEATHER.parameters,
          },
        },
      ],
    });
  });

  it('omits tools entirely when none are given', () => {
    const request = toOpenAIToolsRequest([USER_TURN], [], 'gpt-5-nano');
    expect(request.tools).toBeUndefined();
  });

  it('maps an assistant turn with a tool_use part to role:"assistant" with tool_calls, content null', () => {
    const assistantTurn: ConversationTurn = {
      role: 'assistant',
      content: [{ type: 'tool_use', id: 'call_abc', name: 'get_weather', input: { location: 'nyc' } }],
    };

    const request = toOpenAIToolsRequest([USER_TURN, assistantTurn], [GET_WEATHER], 'gpt-5-nano');

    expect(request.messages[1]).toEqual({
      role: 'assistant',
      content: null,
      tool_calls: [
        { id: 'call_abc', type: 'function', function: { name: 'get_weather', arguments: '{"location":"nyc"}' } },
      ],
    });
  });

  it('maps a tool-result turn to one role:"tool" message per tool_result part', () => {
    const toolTurn: ConversationTurn = {
      role: 'tool',
      content: [
        { type: 'tool_result', toolUseId: 'call_abc', content: '72F and sunny' },
        { type: 'tool_result', toolUseId: 'call_def', content: 'clear skies' },
      ],
    };

    const request = toOpenAIToolsRequest([toolTurn], [], 'gpt-5-nano');

    expect(request.messages).toEqual([
      { role: 'tool', tool_call_id: 'call_abc', content: '72F and sunny' },
      { role: 'tool', tool_call_id: 'call_def', content: 'clear skies' },
    ]);
  });
});

describe('fromOpenAIToolResponse', () => {
  it('parses a single tool_call into ProviderResponse.toolCalls, parsing JSON arguments into input', () => {
    const sdkResponse = {
      model: 'gpt-5-nano',
      choices: [
        {
          finish_reason: 'tool_calls',
          message: {
            content: null,
            tool_calls: [
              { id: 'call_1', type: 'function', function: { name: 'get_weather', arguments: '{"location":"nyc"}' } },
            ],
          },
        },
      ],
    } as unknown as OpenAI.Chat.Completions.ChatCompletion;

    const response = fromOpenAIToolResponse(sdkResponse, 'openai', 'gpt-5-nano');

    expect(response.toolCalls).toEqual([
      { type: 'tool_use', id: 'call_1', name: 'get_weather', input: { location: 'nyc' } },
    ]);
  });

  it('preserves the OpenAI tool_call_id as ContentPart.tool_use.id', () => {
    const sdkResponse = {
      model: 'gpt-5-nano',
      choices: [
        {
          message: {
            content: null,
            tool_calls: [{ id: 'call_xyz_789', type: 'function', function: { name: 'f', arguments: '{}' } }],
          },
        },
      ],
    } as unknown as OpenAI.Chat.Completions.ChatCompletion;

    const response = fromOpenAIToolResponse(sdkResponse, 'openai', 'gpt-5-nano');

    expect(response.toolCalls?.[0].id).toBe('call_xyz_789');
  });

  it('parses multiple tool_calls from one response, all in order', () => {
    const sdkResponse = {
      model: 'gpt-5-nano',
      choices: [
        {
          message: {
            content: null,
            tool_calls: [
              { id: 'call_1', type: 'function', function: { name: 'get_weather', arguments: '{}' } },
              { id: 'call_2', type: 'function', function: { name: 'get_time', arguments: '{}' } },
            ],
          },
        },
      ],
    } as unknown as OpenAI.Chat.Completions.ChatCompletion;

    const response = fromOpenAIToolResponse(sdkResponse, 'openai', 'gpt-5-nano');

    expect(response.toolCalls?.map((c) => c.id)).toEqual(['call_1', 'call_2']);
  });

  it('throws ToolCallArgumentsParseError, not a silently-unparsed string, on malformed JSON arguments', () => {
    const sdkResponse = {
      model: 'gpt-5-nano',
      choices: [
        {
          message: {
            content: null,
            tool_calls: [{ id: 'call_1', type: 'function', function: { name: 'get_weather', arguments: '{not json' } }],
          },
        },
      ],
    } as unknown as OpenAI.Chat.Completions.ChatCompletion;

    expect(() => fromOpenAIToolResponse(sdkResponse, 'openai', 'gpt-5-nano')).toThrow(ToolCallArgumentsParseError);
  });

  it('leaves toolCalls undefined and content populated for a normal text-only response', () => {
    const sdkResponse = {
      model: 'gpt-5-nano',
      choices: [{ message: { content: 'the weather is nice' } }],
    } as unknown as OpenAI.Chat.Completions.ChatCompletion;

    const response = fromOpenAIToolResponse(sdkResponse, 'openai', 'gpt-5-nano');

    expect(response.content).toBe('the weather is nice');
    expect(response.toolCalls).toBeUndefined();
  });

  it('keeps the full native SDK response on raw', () => {
    const sdkResponse = {
      model: 'gpt-5-nano',
      choices: [{ message: { content: 'ok' } }],
    } as unknown as OpenAI.Chat.Completions.ChatCompletion;

    const response = fromOpenAIToolResponse(sdkResponse, 'openai', 'gpt-5-nano');

    expect(response.raw).toBe(sdkResponse);
  });
});
