import { ProviderUnavailableError } from '@aidex/providers';
import { describe, expect, it } from 'vitest';
import type { RoutingCandidate } from '../routing/types.js';
import { DefaultFallbackPolicy } from './DefaultFallbackPolicy.js';

const A: RoutingCandidate = { providerType: 'gemini', modelId: 'a' };
const B: RoutingCandidate = { providerType: 'openai', modelId: 'b' };
const C: RoutingCandidate = { providerType: 'claude', modelId: 'c' };

describe('DefaultFallbackPolicy', () => {
  it('advances to the first remaining candidate in ranked order', () => {
    const policy = new DefaultFallbackPolicy();

    expect(policy.nextCandidate(A, [B, C], new ProviderUnavailableError('gemini'))).toEqual(B);
  });

  it('returns undefined when no candidates remain', () => {
    const policy = new DefaultFallbackPolicy();

    expect(policy.nextCandidate(A, [], new ProviderUnavailableError('gemini'))).toBeUndefined();
  });

  it('does not mutate the remaining list', () => {
    const policy = new DefaultFallbackPolicy();
    const remaining: RoutingCandidate[] = [B, C];

    policy.nextCandidate(A, remaining, new ProviderUnavailableError('gemini'));

    expect(remaining).toEqual([B, C]);
  });
});
