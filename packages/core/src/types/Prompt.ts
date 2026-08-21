import type { ContentPart } from './ContentPart.js';
import type { Metadata } from './Metadata.js';

export interface Prompt {
  /** Plain text remains valid; multimodal/tool content is opted into via the array form. */
  readonly content: string | readonly ContentPart[];
  readonly metadata?: Metadata;
}
