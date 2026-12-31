import { afterEach, describe, expect, it, vi } from 'vitest';
import { createExecutionId } from './createExecutionId.js';

const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('createExecutionId', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('uses randomUUID when available', () => {
    vi.stubGlobal('crypto', { randomUUID: () => 'from-random-uuid' });
    expect(createExecutionId()).toBe('from-random-uuid');
  });

  it('builds a version 4 UUID from getRandomValues', () => {
    vi.stubGlobal('crypto', { getRandomValues: (bytes: Uint8Array) => bytes.fill(0xff) });
    expect(createExecutionId()).toBe('ffffffff-ffff-4fff-bfff-ffffffffffff');
    expect(createExecutionId()).toMatch(uuidV4);
  });

  it('fails closed without secure randomness', () => {
    vi.stubGlobal('crypto', undefined);
    expect(() => createExecutionId()).toThrow(/Secure randomness is unavailable/);
  });
});
