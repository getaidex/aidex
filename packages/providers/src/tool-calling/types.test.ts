import { describe, expect, it } from 'vitest';
import type { Provider } from '@aidex/core';
import { isToolCallingProvider } from './types.js';

describe('isToolCallingProvider', () => {
  it('returns false for a Provider without generateWithTools', () => {
    const provider: Provider = { name: 'plain', async generate() { return { content: 'x' }; } };
    expect(isToolCallingProvider(provider)).toBe(false);
  });

  it('returns true for a Provider that implements generateWithTools', () => {
    const provider: Provider & { generateWithTools: () => void } = {
      name: 'tools',
      async generate() {
        return { content: 'x' };
      },
      generateWithTools() {},
    };
    expect(isToolCallingProvider(provider)).toBe(true);
  });

  it('returns false when generateWithTools exists but is not a function', () => {
    const provider = { name: 'weird', generate: async () => ({ content: 'x' }), generateWithTools: 'nope' };
    expect(isToolCallingProvider(provider as unknown as Provider)).toBe(false);
  });
});
