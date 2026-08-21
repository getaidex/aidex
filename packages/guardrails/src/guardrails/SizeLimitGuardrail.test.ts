import type { ContentPart } from '@aidex/core';
import { describe, expect, it } from 'vitest';
import type { GuardrailContext } from '../types.js';
import { SizeLimitGuardrail } from './SizeLimitGuardrail.js';

const CONTEXT: GuardrailContext = { executionId: 'exec-1', stage: 'input' };

describe('SizeLimitGuardrail', () => {
  it('allows a plain string under the byte limit', async () => {
    const guardrail = new SizeLimitGuardrail({ maxTotalBytes: 100 });

    const result = await guardrail.check('hello', CONTEXT);

    expect(result).toEqual({ decision: 'allow' });
  });

  it('denies a plain string over the byte limit', async () => {
    const guardrail = new SizeLimitGuardrail({ maxTotalBytes: 3 });

    const result = await guardrail.check('hello', CONTEXT);

    expect(result.decision).toBe('deny');
    expect(result).toMatchObject({ code: 'content_too_large' });
  });

  it('allows content exactly at the byte limit (boundary)', async () => {
    const guardrail = new SizeLimitGuardrail({ maxTotalBytes: 5 });

    const result = await guardrail.check('hello', CONTEXT);

    expect(result).toEqual({ decision: 'allow' });
  });

  it('denies content one byte over the limit (boundary)', async () => {
    const guardrail = new SizeLimitGuardrail({ maxTotalBytes: 4 });

    const result = await guardrail.check('hello', CONTEXT);

    expect(result.decision).toBe('deny');
  });

  it('counts multi-byte UTF-8 text correctly, not by character count', async () => {
    // 'é' is 1 character but 2 UTF-8 bytes.
    const guardrail = new SizeLimitGuardrail({ maxTotalBytes: 1 });

    const result = await guardrail.check('é', CONTEXT);

    expect(result.decision).toBe('deny');
  });

  it('sums a ContentPart[] text part correctly', async () => {
    const guardrail = new SizeLimitGuardrail({ maxTotalBytes: 5 });
    const parts: readonly ContentPart[] = [{ type: 'text', text: 'hello' }];

    expect((await guardrail.check(parts, CONTEXT)).decision).toBe('allow');
    expect((await guardrail.check([{ type: 'text', text: 'hello!' }], CONTEXT)).decision).toBe('deny');
  });

  it('counts an inline image ContentPart by its decoded base64 byte size', async () => {
    // 'AAAAAAAA' is 8 base64 chars -> 6 decoded bytes.
    const parts: readonly ContentPart[] = [
      { type: 'image', source: { kind: 'inline', data: 'AAAAAAAA' }, mimeType: 'image/png' },
    ];

    expect((await new SizeLimitGuardrail({ maxTotalBytes: 6 }).check(parts, CONTEXT)).decision).toBe('allow');
    expect((await new SizeLimitGuardrail({ maxTotalBytes: 5 }).check(parts, CONTEXT)).decision).toBe('deny');
  });

  it('treats a url-sourced part as zero bytes — size is unknowable without fetching', async () => {
    const parts: readonly ContentPart[] = [
      { type: 'image', source: { kind: 'url', url: 'https://example.com/huge.png' }, mimeType: 'image/png' },
    ];

    const result = await new SizeLimitGuardrail({ maxTotalBytes: 0 }).check(parts, CONTEXT);

    expect(result).toEqual({ decision: 'allow' });
  });

  it('sums bytes across multiple mixed parts', async () => {
    const parts: readonly ContentPart[] = [
      { type: 'text', text: 'hi' }, // 2 bytes
      { type: 'file', source: { kind: 'inline', data: 'AAAAAAAA' }, mimeType: 'application/pdf' }, // 6 bytes
    ];

    expect((await new SizeLimitGuardrail({ maxTotalBytes: 8 }).check(parts, CONTEXT)).decision).toBe('allow');
    expect((await new SizeLimitGuardrail({ maxTotalBytes: 7 }).check(parts, CONTEXT)).decision).toBe('deny');
  });

  it('allows an empty ContentPart array', async () => {
    const guardrail = new SizeLimitGuardrail({ maxTotalBytes: 0 });

    expect(await guardrail.check([], CONTEXT)).toEqual({ decision: 'allow' });
  });

  it('is named "size-limit"', () => {
    expect(new SizeLimitGuardrail({ maxTotalBytes: 1 }).name).toBe('size-limit');
  });
});
