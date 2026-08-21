import { normalizeContent, type Prompt } from '@aidex/core';
import type { Guardrail, GuardrailResult } from '../types.js';

export interface MimeAllowlistGuardrailConfig {
  readonly allowedMimeTypes: readonly string[];
}

/**
 * Denies content containing any image/file/audio/video part whose
 * mimeType isn't in the configured allowlist — the whole request is
 * denied, never silently stripped of the disallowed part. Text parts have
 * no mimeType and are never checked.
 */
export class MimeAllowlistGuardrail implements Guardrail<Prompt['content']> {
  readonly name = 'mime-allowlist';

  constructor(private readonly config: MimeAllowlistGuardrailConfig) {}

  check(subject: Prompt['content']): GuardrailResult<Prompt['content']> {
    const { parts } = normalizeContent(subject);

    for (const part of parts) {
      if ('mimeType' in part && !this.config.allowedMimeTypes.includes(part.mimeType)) {
        return {
          decision: 'deny',
          reason: `"${part.type}" content has mimeType "${part.mimeType}", which is not in the allowlist`,
          code: 'mime_type_not_allowed',
        };
      }
    }

    return { decision: 'allow' };
  }
}
