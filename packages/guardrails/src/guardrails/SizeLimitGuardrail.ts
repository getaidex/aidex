import { normalizeContent, type ContentPart, type Prompt } from '@aidex/core';
import type { Guardrail, GuardrailResult } from '../types.js';

export interface SizeLimitGuardrailConfig {
  readonly maxTotalBytes: number;
}

const textEncoder = new TextEncoder();

/** '==' or '=' padding means the last 6-bit group(s) encode fewer than 3 real bytes. */
function estimateBase64Bytes(base64: string): number {
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - padding;
}

function estimatePartBytes(part: ContentPart): number {
  switch (part.type) {
    case 'text':
      return textEncoder.encode(part.text).length;
    case 'image':
    case 'file':
    case 'audio':
    case 'video':
      // A url source's size is unknowable without fetching it — guardrails
      // stay pure/no-I/O, so it counts as 0 rather than guessing.
      return part.source.kind === 'inline' ? estimateBase64Bytes(part.source.data) : 0;
    case 'tool_use':
      return textEncoder.encode(JSON.stringify(part.input)).length;
    case 'tool_result':
      return typeof part.content === 'string'
        ? textEncoder.encode(part.content).length
        : part.content.reduce((total, nested) => total + estimatePartBytes(nested), 0);
    default:
      return 0;
  }
}

function estimateContentBytes(content: Prompt['content']): number {
  return normalizeContent(content).parts.reduce((total, part) => total + estimatePartBytes(part), 0);
}

/**
 * Denies content whose estimated byte size exceeds a configured limit.
 * Text is measured as UTF-8 bytes; inline image/file/audio/video parts are
 * measured by their decoded base64 size; url-sourced parts count as 0
 * (unknowable without an I/O call this package deliberately never makes).
 */
export class SizeLimitGuardrail implements Guardrail<Prompt['content']> {
  readonly name = 'size-limit';

  constructor(private readonly config: SizeLimitGuardrailConfig) {}

  check(subject: Prompt['content']): GuardrailResult<Prompt['content']> {
    const totalBytes = estimateContentBytes(subject);
    if (totalBytes > this.config.maxTotalBytes) {
      return {
        decision: 'deny',
        reason: `content is ${totalBytes} bytes, exceeding the ${this.config.maxTotalBytes} byte limit`,
        code: 'content_too_large',
      };
    }
    return { decision: 'allow' };
  }
}
