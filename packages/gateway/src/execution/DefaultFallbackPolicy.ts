import type { RoutingCandidate } from '../routing/types.js';
import type { FallbackPolicy } from './types.js';

/**
 * Advances to the next candidate in the order RoutingPolicy already ranked
 * them — no re-ranking, no re-filtering. `error` is accepted (matching the
 * approved FallbackPolicy contract) but unused here; a policy that wants
 * error-aware fallback (e.g. skip a candidate on the same underlying vendor
 * that just failed) can implement the interface itself.
 */
export class DefaultFallbackPolicy implements FallbackPolicy {
  nextCandidate(
    _failed: RoutingCandidate,
    remaining: readonly RoutingCandidate[]
  ): RoutingCandidate | undefined {
    return remaining[0];
  }
}
