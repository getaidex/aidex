import type { ContentPart } from '../types/ContentPart.js';
import type { Prompt } from '../types/Prompt.js';

export type ModalityKind = 'text' | 'image' | 'file' | 'audio' | 'video' | 'tool_use' | 'tool_result';

/** Canonical form every downstream stage (guardrails, routing, providers) consumes. */
export interface NormalizedContent {
  readonly parts: readonly ContentPart[];
  readonly modalities: readonly ModalityKind[];
}

/**
 * Every caller-facing content shape is normalized exactly once, here, into
 * this canonical form — nothing downstream re-parses or re-branches on
 * whether the original input was a string or a ContentPart[]. Pure — no
 * I/O, no provider knowledge — so it's usable by direct Provider callers,
 * not just @aidex/gateway.
 */
export function normalizeContent(input: Prompt['content']): NormalizedContent {
  const parts: readonly ContentPart[] = typeof input === 'string' ? [{ type: 'text', text: input }] : input;

  const modalities: ModalityKind[] = [];
  for (const part of parts) {
    if (!modalities.includes(part.type)) {
      modalities.push(part.type);
    }
  }

  return { parts, modalities };
}
