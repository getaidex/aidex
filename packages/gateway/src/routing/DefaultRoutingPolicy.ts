import type { ModelCatalog, ModelCatalogEntry } from '@aidex/catalog';
import type { RoutingCandidate, RoutingOptions, RoutingPolicy, RoutingRequest } from './types.js';

const DEFAULT_ACCEPTABLE_STATUSES = ['active', 'preview'] as const;

function priorityKey(providerType: string, modelId: string): string {
  return `${providerType}::${modelId}`;
}

/** Entries with an explicit priority sort ahead of, and by, that value; unlisted entries tie at 0 among themselves. */
function comparePriority(
  a: ModelCatalogEntry,
  b: ModelCatalogEntry,
  priority: Readonly<Record<string, number>> | undefined
): number {
  const pa = priority?.[priorityKey(a.providerType, a.modelId)];
  const pb = priority?.[priorityKey(b.providerType, b.modelId)];
  if (pa !== undefined && pb !== undefined) {
    return pa - pb;
  }
  if (pa !== undefined) {
    return -1;
  }
  if (pb !== undefined) {
    return 1;
  }
  return 0;
}

function compareCost(a: ModelCatalogEntry, b: ModelCatalogEntry): number {
  const ca = a.pricing?.inputPricePerMillion;
  const cb = b.pricing?.inputPricePerMillion;
  if (ca !== undefined && cb !== undefined) {
    return ca - cb;
  }
  if (ca !== undefined) {
    return -1;
  }
  if (cb !== undefined) {
    return 1;
  }
  return 0;
}

function compareLatency(a: ModelCatalogEntry, b: ModelCatalogEntry): number {
  const la = a.latencyHintMs;
  const lb = b.latencyHintMs;
  if (la !== undefined && lb !== undefined) {
    return la - lb;
  }
  if (la !== undefined) {
    return -1;
  }
  if (lb !== undefined) {
    return 1;
  }
  return 0;
}

/**
 * The reference RoutingPolicy: hard-filters ModelCatalog entries down to
 * those satisfying every requested capability (delegated entirely to
 * ModelCatalog.list() — never reimplemented here) plus the requested
 * providerType/lifecycle-status constraints, then ranks the survivors by
 * explicit priority, then declared cost, then declared latency hint,
 * falling back to catalog registration order (Array.sort is stable) when
 * none of those distinguish two entries. No live health/connection data
 * factors in — that doesn't exist yet at this layer (see Milestone 6).
 * RoutingPolicy is an interface; applications can supply their own ranking
 * instead of this one.
 */
export class DefaultRoutingPolicy implements RoutingPolicy {
  selectCandidates(
    request: RoutingRequest,
    catalog: ModelCatalog,
    options: RoutingOptions = {}
  ): readonly RoutingCandidate[] {
    const acceptableStatuses = options.acceptableStatuses ?? DEFAULT_ACCEPTABLE_STATUSES;

    return catalog
      .list(request.capabilities)
      .filter(
        (entry) => !request.allowedProviderTypes || request.allowedProviderTypes.includes(entry.providerType)
      )
      .filter((entry) => acceptableStatuses.includes(entry.lifecycle.status))
      .sort(
        (a, b) =>
          comparePriority(a, b, options.priority) || compareCost(a, b) || compareLatency(a, b)
      )
      .map((entry) => ({ providerType: entry.providerType, modelId: entry.modelId }));
  }
}
