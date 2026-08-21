import type { ContentPart } from './ContentPart.js';
import type { Metadata } from './Metadata.js';

export interface ProviderResponse {
  /** Always the flattened text surface, even when structuredContent is present. */
  readonly content: string;
  /** The full multipart response (e.g. tool calls) when a provider returns more than text. */
  readonly structuredContent?: readonly ContentPart[];
  readonly toolCalls?: readonly Extract<ContentPart, { type: 'tool_use' }>[];
  readonly raw?: unknown;
  readonly metadata?: Metadata;
}
