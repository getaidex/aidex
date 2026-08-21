import { describe, expect, it } from 'vitest';
import type { Provider } from '@aidex/core';
import { isHealthCheckableProvider } from './HealthCheckableProvider.js';

describe('isHealthCheckableProvider', () => {
  it('returns false for a Provider without checkHealth', () => {
    const provider: Provider = { name: 'plain', async generate() { return { content: 'x' }; } };
    expect(isHealthCheckableProvider(provider)).toBe(false);
  });

  it('returns true for a Provider that implements checkHealth', () => {
    const provider: Provider & { checkHealth: () => void } = {
      name: 'health-aware',
      async generate() {
        return { content: 'x' };
      },
      checkHealth() {},
    };
    expect(isHealthCheckableProvider(provider)).toBe(true);
  });

  it('returns false when checkHealth exists but is not a function', () => {
    const provider = { name: 'weird', generate: async () => ({ content: 'x' }), checkHealth: 'nope' };
    expect(isHealthCheckableProvider(provider as unknown as Provider)).toBe(false);
  });
});
