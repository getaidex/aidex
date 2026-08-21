import type { ContentPart } from '@aidex/core';
import { describe, expect, it } from 'vitest';
import type { GuardrailContext } from '../types.js';
import { MimeAllowlistGuardrail } from './MimeAllowlistGuardrail.js';

const CONTEXT: GuardrailContext = { executionId: 'exec-1', stage: 'input' };

describe('MimeAllowlistGuardrail', () => {
  it('allows a plain string — nothing to check without a mimeType', async () => {
    const guardrail = new MimeAllowlistGuardrail({ allowedMimeTypes: ['image/png'] });

    expect(await guardrail.check('hello', CONTEXT)).toEqual({ decision: 'allow' });
  });

  it('allows a ContentPart[] with only a text part', async () => {
    const guardrail = new MimeAllowlistGuardrail({ allowedMimeTypes: ['image/png'] });
    const parts: readonly ContentPart[] = [{ type: 'text', text: 'hi' }];

    expect(await guardrail.check(parts, CONTEXT)).toEqual({ decision: 'allow' });
  });

  it('allows an image part whose mimeType is in the allowlist', async () => {
    const guardrail = new MimeAllowlistGuardrail({ allowedMimeTypes: ['image/png', 'image/jpeg'] });
    const parts: readonly ContentPart[] = [
      { type: 'image', source: { kind: 'inline', data: 'AAAA' }, mimeType: 'image/png' },
    ];

    expect(await guardrail.check(parts, CONTEXT)).toEqual({ decision: 'allow' });
  });

  it('denies an image part whose mimeType is not in the allowlist', async () => {
    const guardrail = new MimeAllowlistGuardrail({ allowedMimeTypes: ['image/png'] });
    const parts: readonly ContentPart[] = [
      { type: 'image', source: { kind: 'inline', data: 'AAAA' }, mimeType: 'image/tiff' },
    ];

    const result = await guardrail.check(parts, CONTEXT);

    expect(result.decision).toBe('deny');
    expect(result).toMatchObject({ code: 'mime_type_not_allowed' });
  });

  it('denies a file (PDF) part whose mimeType is not in the allowlist', async () => {
    const guardrail = new MimeAllowlistGuardrail({ allowedMimeTypes: ['image/png'] });
    const parts: readonly ContentPart[] = [
      { type: 'file', source: { kind: 'inline', data: 'AAAA' }, mimeType: 'application/pdf' },
    ];

    expect((await guardrail.check(parts, CONTEXT)).decision).toBe('deny');
  });

  it('allows a file (PDF) part whose mimeType is in the allowlist', async () => {
    const guardrail = new MimeAllowlistGuardrail({ allowedMimeTypes: ['application/pdf'] });
    const parts: readonly ContentPart[] = [
      { type: 'file', source: { kind: 'inline', data: 'AAAA' }, mimeType: 'application/pdf' },
    ];

    expect((await guardrail.check(parts, CONTEXT)).decision).toBe('allow');
  });

  it('denies an audio part whose mimeType is not in the allowlist', async () => {
    const guardrail = new MimeAllowlistGuardrail({ allowedMimeTypes: ['image/png'] });
    const parts: readonly ContentPart[] = [
      { type: 'audio', source: { kind: 'inline', data: 'AAAA' }, mimeType: 'audio/mp3' },
    ];

    expect((await guardrail.check(parts, CONTEXT)).decision).toBe('deny');
  });

  it('denies a video part whose mimeType is not in the allowlist', async () => {
    const guardrail = new MimeAllowlistGuardrail({ allowedMimeTypes: ['image/png'] });
    const parts: readonly ContentPart[] = [
      { type: 'video', source: { kind: 'inline', data: 'AAAA' }, mimeType: 'video/mp4' },
    ];

    expect((await guardrail.check(parts, CONTEXT)).decision).toBe('deny');
  });

  it('denies on the first disallowed part when multiple mime-bearing parts are present', async () => {
    const guardrail = new MimeAllowlistGuardrail({ allowedMimeTypes: ['image/png'] });
    const parts: readonly ContentPart[] = [
      { type: 'image', source: { kind: 'inline', data: 'A' }, mimeType: 'image/png' },
      { type: 'file', source: { kind: 'inline', data: 'B' }, mimeType: 'application/pdf' },
    ];

    const result = await guardrail.check(parts, CONTEXT);

    expect(result.decision).toBe('deny');
    expect(result).toMatchObject({ reason: expect.stringContaining('application/pdf') });
  });

  it('allows an empty ContentPart array', async () => {
    const guardrail = new MimeAllowlistGuardrail({ allowedMimeTypes: [] });

    expect(await guardrail.check([], CONTEXT)).toEqual({ decision: 'allow' });
  });

  it('does not silently drop a disallowed part — it denies the whole request rather than transforming', async () => {
    const guardrail = new MimeAllowlistGuardrail({ allowedMimeTypes: ['image/png'] });
    const parts: readonly ContentPart[] = [
      { type: 'text', text: 'hi' },
      { type: 'image', source: { kind: 'inline', data: 'A' }, mimeType: 'image/gif' },
    ];

    const result = await guardrail.check(parts, CONTEXT);

    expect(result.decision).toBe('deny');
  });

  it('is named "mime-allowlist"', () => {
    expect(new MimeAllowlistGuardrail({ allowedMimeTypes: [] }).name).toBe('mime-allowlist');
  });
});
