import type { ContentPart, Prompt } from '@aidex/core';
import type { JsonSchema } from '@aidex/providers';
import { describe, expect, it } from 'vitest';
import { composeGuardrails } from './compose.js';
import { MimeAllowlistGuardrail } from './guardrails/MimeAllowlistGuardrail.js';
import { SchemaValidatorGuardrail } from './guardrails/SchemaValidatorGuardrail.js';
import { SizeLimitGuardrail } from './guardrails/SizeLimitGuardrail.js';
import type { GuardrailContext } from './types.js';

const CONTEXT: GuardrailContext = { executionId: 'exec-integration', stage: 'input' };

/**
 * composeGuardrails() driving the two real built-ins together against a
 * genuine multimodal Prompt.content (text + inline PDF), the exact shape
 * DocumentOcrStrategy builds — proves the Milestone-1 ContentPart model and
 * this Guardrails milestone actually compose, not just each in isolation.
 */
describe('SizeLimitGuardrail + MimeAllowlistGuardrail composed', () => {
  function makeContent(pdfBase64: string): Prompt['content'] {
    const parts: ContentPart[] = [
      { type: 'text', text: 'Extract all text from this document.' },
      { type: 'file', source: { kind: 'inline', data: pdfBase64 }, mimeType: 'application/pdf', filename: 'resume.pdf' },
    ];
    return parts;
  }

  it('allows a small, allowlisted PDF through both guardrails unchanged', async () => {
    const outcome = await composeGuardrails(
      [
        new MimeAllowlistGuardrail({ allowedMimeTypes: ['application/pdf', 'image/png'] }),
        new SizeLimitGuardrail({ maxTotalBytes: 10_000 }),
      ],
      makeContent('AAAAAAAA'),
      CONTEXT
    );

    expect(outcome.result).toEqual({ decision: 'allow' });
  });

  it('denies at the mime stage before the size guardrail even runs, for a disallowed mimeType', async () => {
    const parts: ContentPart[] = [
      { type: 'file', source: { kind: 'inline', data: 'AAAA' }, mimeType: 'application/msword' },
    ];

    const outcome = await composeGuardrails(
      [
        new MimeAllowlistGuardrail({ allowedMimeTypes: ['application/pdf'] }),
        new SizeLimitGuardrail({ maxTotalBytes: 10_000 }),
      ],
      parts,
      CONTEXT
    );

    expect(outcome.result).toMatchObject({ decision: 'deny', code: 'mime_type_not_allowed' });
  });

  it('denies at the size stage for an allowlisted mimeType that is too large', async () => {
    // 40 base64 chars -> 30 decoded bytes.
    const oversizedPdf = 'A'.repeat(40);

    const outcome = await composeGuardrails(
      [
        new MimeAllowlistGuardrail({ allowedMimeTypes: ['application/pdf'] }),
        new SizeLimitGuardrail({ maxTotalBytes: 20 }),
      ],
      makeContent(oversizedPdf),
      CONTEXT
    );

    expect(outcome.result).toMatchObject({ decision: 'deny', code: 'content_too_large' });
  });

  it('a plain string Prompt.content (the pre-Milestone-1 shape) still composes correctly', async () => {
    const outcome = await composeGuardrails(
      [new MimeAllowlistGuardrail({ allowedMimeTypes: [] }), new SizeLimitGuardrail({ maxTotalBytes: 100 })],
      'a plain text prompt',
      CONTEXT
    );

    expect(outcome.result).toEqual({ decision: 'allow' });
  });
});

/**
 * SizeLimitGuardrail + SchemaValidatorGuardrail composed at the output
 * stage — the two guardrails a structured-output request would actually
 * configure together: bound the response size, then validate it's
 * schema-conformant JSON. Proves the Milestone 10 guardrail composes with
 * an existing Milestone-Guardrails built-in, not just in isolation.
 */
describe('SizeLimitGuardrail + SchemaValidatorGuardrail composed (output stage)', () => {
  const OUTPUT_CONTEXT: GuardrailContext = { executionId: 'exec-structured', stage: 'output' };
  const SCHEMA: JsonSchema = {
    type: 'object',
    properties: { answer: { type: 'string' } },
    required: ['answer'],
  };

  it('allows a small, schema-conformant response', async () => {
    const outcome = await composeGuardrails(
      [new SizeLimitGuardrail({ maxTotalBytes: 1000 }), new SchemaValidatorGuardrail({ schema: SCHEMA })],
      JSON.stringify({ answer: 'yes' }),
      OUTPUT_CONTEXT
    );

    expect(outcome.result).toEqual({ decision: 'allow' });
  });

  it('denies at the size stage before schema validation even runs, for an oversized response', async () => {
    const outcome = await composeGuardrails(
      [new SizeLimitGuardrail({ maxTotalBytes: 5 }), new SchemaValidatorGuardrail({ schema: SCHEMA })],
      JSON.stringify({ answer: 'a much longer response than the byte limit allows' }),
      OUTPUT_CONTEXT
    );

    expect(outcome.result).toMatchObject({ decision: 'deny', code: 'content_too_large' });
  });

  it('denies at the schema stage for a response within the size limit but violating the schema', async () => {
    const outcome = await composeGuardrails(
      [new SizeLimitGuardrail({ maxTotalBytes: 1000 }), new SchemaValidatorGuardrail({ schema: SCHEMA })],
      JSON.stringify({ wrong: 'field' }),
      OUTPUT_CONTEXT
    );

    expect(outcome.result).toMatchObject({ decision: 'deny', code: 'schema_validation_failed' });
  });
});
