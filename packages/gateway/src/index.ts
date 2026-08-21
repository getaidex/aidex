/**
 * @aidex/gateway — Aidex Gateway 1.1's cross-provider selection/routing
 * layer, per the approved architecture:
 *
 *   Provider capabilities -> Model Catalog -> selection/routing -> Gateway/execution
 *
 * This package currently implements only the third stage: given a request
 * and @aidex/catalog's ModelCatalog, which registered model/provider
 * candidates satisfy it, ranked. It deliberately does not:
 *   - store or resolve connections/credentials (that's @aidex/connections)
 *   - execute a request against a provider (a later milestone)
 *   - retry or fall back between candidates (a later milestone)
 *   - check live provider health (a later milestone)
 * A RoutingCandidate carries only providerType + modelId — catalog
 * identity, never a connection id or live Provider — so resolving a
 * selected candidate to something callable is explicitly deferred to
 * whichever later layer owns execution.
 */
export { DefaultRoutingPolicy } from './routing/DefaultRoutingPolicy.js';
export type {
  RoutingCandidate,
  RoutingCapabilityRequirements,
  RoutingOptions,
  RoutingPolicy,
  RoutingRequest,
} from './routing/types.js';
