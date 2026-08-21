import { describe, expect, it } from 'vitest';
import { UnsupportedContentError } from '../shared/errors.js';
import type { ConversationTurn, ToolDeclaration } from '../tool-calling/types.js';
import {
  fromClaudeResponse,
  fromClaudeToolResponse,
  toClaudeRequest,
  toClaudeToolsRequest,
} from './mapping.js';
import type Anthropic from '@anthropic-ai/sdk';

const GET_WEATHER: ToolDeclaration = {
  name: 'get_weather',
  description: 'Get current weather for a location',
  parameters: { type: 'object', properties: { location: { type: 'string' } }, required: ['location'] },
};

describe('toClaudeRequest', () => {
  it('maps prompt.content into a single user message with model and max_tokens', () => {
    const request = toClaudeRequest({ content: 'hello there' }, 'claude-haiku-4-5-20251001', 1024);
    expect(request).toEqual({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 1024,
      messages: [{ role: 'user', content: 'hello there' }],
    });
  });

  it('maps an inline image ContentPart to a base64 image block', () => {
    const request = toClaudeRequest(
      { content: [{ type: 'image', source: { kind: 'inline', data: 'BASE64DATA' }, mimeType: 'image/png' }] },
      'claude-haiku-4-5-20251001',
      1024
    );

    expect(request.messages).toEqual([
      {
        role: 'user',
        content: [{ type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'BASE64DATA' } }],
      },
    ]);
  });

  it('maps a url-sourced image ContentPart to a url image block', () => {
    const request = toClaudeRequest(
      {
        content: [
          { type: 'image', source: { kind: 'url', url: 'https://example.com/a.png' }, mimeType: 'image/png' },
        ],
      },
      'claude-haiku-4-5-20251001',
      1024
    );

    expect(request.messages).toEqual([
      { role: 'user', content: [{ type: 'image', source: { type: 'url', url: 'https://example.com/a.png' } }] },
    ]);
  });

  it('throws UnsupportedContentError for an unsupported image mimeType', () => {
    expect(() =>
      toClaudeRequest(
        { content: [{ type: 'image', source: { kind: 'inline', data: 'X' }, mimeType: 'image/tiff' }] },
        'claude-haiku-4-5-20251001',
        1024
      )
    ).toThrow(UnsupportedContentError);
  });

  it('maps an inline PDF file ContentPart to a base64 document block', () => {
    const request = toClaudeRequest(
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
      'claude-haiku-4-5-20251001',
      1024
    );

    expect(request.messages).toEqual([
      {
        role: 'user',
        content: [{ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: 'PDFBASE64' } }],
      },
    ]);
  });

  it('throws UnsupportedContentError for a url-sourced file', () => {
    expect(() =>
      toClaudeRequest(
        {
          content: [
            { type: 'file', source: { kind: 'url', url: 'https://example.com/a.pdf' }, mimeType: 'application/pdf' },
          ],
        },
        'claude-haiku-4-5-20251001',
        1024
      )
    ).toThrow(UnsupportedContentError);
  });

  it('throws UnsupportedContentError for an unimplemented modality', () => {
    expect(() =>
      toClaudeRequest(
        { content: [{ type: 'audio', source: { kind: 'inline', data: 'AUDIO' }, mimeType: 'audio/mp3' }] },
        'claude-haiku-4-5-20251001',
        1024
      )
    ).toThrow(UnsupportedContentError);
  });
});

describe('fromClaudeResponse', () => {
  const baseResponse = {
    id: 'msg_1',
    model: 'claude-haiku-4-5-20251001',
    stop_reason: 'end_turn',
    content: [{ type: 'text', text: 'hi back' }],
  } as unknown as Anthropic.Message;

  it('maps the first text content block onto ProviderResponse.content', () => {
    const response = fromClaudeResponse(baseResponse, { content: 'hi' }, 'claude', 'claude-haiku-4-5-20251001');
    expect(response.content).toBe('hi back');
  });

  it('falls back to an empty string when there is no text block', () => {
    const empty = { ...baseResponse, content: [] } as unknown as Anthropic.Message;
    const response = fromClaudeResponse(empty, { content: 'hi' }, 'claude', 'claude-haiku-4-5-20251001');
    expect(response.content).toBe('');
  });

  it('sets model/requestedModel/actualModel/finishReason and preserves prompt.metadata', () => {
    const response = fromClaudeResponse(
      baseResponse,
      { content: 'hi', metadata: { traceId: 'abc' } },
      'claude',
      'claude-haiku-4-5-20251001'
    );
    expect(response.metadata).toMatchObject({
      traceId: 'abc',
      provider: 'claude',
      model: 'claude-haiku-4-5-20251001',
      requestedModel: 'claude-haiku-4-5-20251001',
      actualModel: 'claude-haiku-4-5-20251001',
      finishReason: 'end_turn',
    });
  });

  it('maps usage as input_tokens/output_tokens summed into totalTokens', () => {
    const withUsage = {
      ...baseResponse,
      usage: { input_tokens: 5, output_tokens: 7 },
    } as unknown as Anthropic.Message;
    const response = fromClaudeResponse(withUsage, { content: 'hi' }, 'claude', 'claude-haiku-4-5-20251001');
    expect(response.metadata?.usage).toEqual({ inputTokens: 5, outputTokens: 7, totalTokens: 12 });
  });

  it('populates raw with the full native SDK response', () => {
    const response = fromClaudeResponse(baseResponse, { content: 'hi' }, 'claude', 'claude-haiku-4-5-20251001');
    expect(response.raw).toBe(baseResponse);
  });
});

describe('toClaudeToolsRequest', () => {
  const USER_TURN: ConversationTurn = { role: 'user', content: [{ type: 'text', text: 'what is the weather?' }] };

  it('maps a single user turn and declares the given tool as name/description/input_schema', () => {
    const request = toClaudeToolsRequest([USER_TURN], [GET_WEATHER], 'claude-haiku-4-5-20251001', 1024);

    expect(request).toEqual({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 1024,
      messages: [{ role: 'user', content: [{ type: 'text', text: 'what is the weather?' }] }],
      tools: [
        {
          name: 'get_weather',
          description: 'Get current weather for a location',
          input_schema: { type: 'object', properties: { location: { type: 'string' } }, required: ['location'] },
        },
      ],
    });
  });

  it('omits tools entirely when none are given', () => {
    const request = toClaudeToolsRequest([USER_TURN], [], 'claude-haiku-4-5-20251001', 1024);
    expect(request.tools).toBeUndefined();
  });

  it('maps an assistant turn with a tool_use part to a tool_use content block', () => {
    const assistantTurn: ConversationTurn = {
      role: 'assistant',
      content: [{ type: 'tool_use', id: 'toolu_1', name: 'get_weather', input: { location: 'nyc' } }],
    };

    const request = toClaudeToolsRequest([USER_TURN, assistantTurn], [GET_WEATHER], 'claude-haiku-4-5-20251001', 1024);

    expect(request.messages[1]).toEqual({
      role: 'assistant',
      content: [{ type: 'tool_use', id: 'toolu_1', name: 'get_weather', input: { location: 'nyc' } }],
    });
  });

  it('maps a tool-result turn to a user-role message with a tool_result block, preserving the id', () => {
    const toolTurn: ConversationTurn = {
      role: 'tool',
      content: [{ type: 'tool_result', toolUseId: 'toolu_1', content: '72F and sunny' }],
    };

    const request = toClaudeToolsRequest([toolTurn], [], 'claude-haiku-4-5-20251001', 1024);

    expect(request.messages).toEqual([
      { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'toolu_1', content: '72F and sunny' }] },
    ]);
  });

  it('supports multiple tool_result blocks in a single tool turn', () => {
    const toolTurn: ConversationTurn = {
      role: 'tool',
      content: [
        { type: 'tool_result', toolUseId: 'toolu_1', content: '72F and sunny' },
        { type: 'tool_result', toolUseId: 'toolu_2', content: 'clear skies', isError: false },
      ],
    };

    const request = toClaudeToolsRequest([toolTurn], [], 'claude-haiku-4-5-20251001', 1024);

    expect(request.messages[0].content).toEqual([
      { type: 'tool_result', tool_use_id: 'toolu_1', content: '72F and sunny' },
      { type: 'tool_result', tool_use_id: 'toolu_2', content: 'clear skies', is_error: false },
    ]);
  });
});

describe('fromClaudeToolResponse', () => {
  it('parses a single tool_use block into ProviderResponse.toolCalls, preserving the id', () => {
    const sdkResponse = {
      model: 'claude-haiku-4-5-20251001',
      stop_reason: 'tool_use',
      content: [{ type: 'tool_use', id: 'toolu_1', name: 'get_weather', input: { location: 'nyc' } }],
    } as unknown as Anthropic.Message;

    const response = fromClaudeToolResponse(sdkResponse, 'claude', 'claude-haiku-4-5-20251001');

    expect(response.toolCalls).toEqual([
      { type: 'tool_use', id: 'toolu_1', name: 'get_weather', input: { location: 'nyc' } },
    ]);
  });

  it('parses multiple tool_use blocks from one response, all in order', () => {
    const sdkResponse = {
      model: 'claude-haiku-4-5-20251001',
      content: [
        { type: 'tool_use', id: 'toolu_1', name: 'get_weather', input: { location: 'nyc' } },
        { type: 'tool_use', id: 'toolu_2', name: 'get_time', input: { location: 'nyc' } },
      ],
    } as unknown as Anthropic.Message;

    const response = fromClaudeToolResponse(sdkResponse, 'claude', 'claude-haiku-4-5-20251001');

    expect(response.toolCalls?.map((c) => c.id)).toEqual(['toolu_1', 'toolu_2']);
  });

  it('leaves toolCalls undefined and content populated for a normal text-only response', () => {
    const sdkResponse = {
      model: 'claude-haiku-4-5-20251001',
      content: [{ type: 'text', text: 'the weather is nice' }],
    } as unknown as Anthropic.Message;

    const response = fromClaudeToolResponse(sdkResponse, 'claude', 'claude-haiku-4-5-20251001');

    expect(response.content).toBe('the weather is nice');
    expect(response.toolCalls).toBeUndefined();
  });

  it('keeps the full native SDK response on raw', () => {
    const sdkResponse = {
      model: 'claude-haiku-4-5-20251001',
      content: [{ type: 'text', text: 'ok' }],
    } as unknown as Anthropic.Message;

    const response = fromClaudeToolResponse(sdkResponse, 'claude', 'claude-haiku-4-5-20251001');

    expect(response.raw).toBe(sdkResponse);
  });
});
