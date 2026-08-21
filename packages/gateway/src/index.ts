/**
 * @aidex/gateway — Aidex Gateway 1.1's cross-provider selection/routing and
 * retry/fallback execution, per the approved architecture:
 *
 *   Provider capabilities -> Model Catalog -> selection/routing -> Guardrails -> Gateway/execution
 *
 * This package implements the routing/selection stage (given a request and
 * @aidex/catalog's ModelCatalog, which candidates satisfy it, ranked) and
 * the execution stage (dispatching a request against those candidates with
 * retry/fallback). It deliberately does not:
 *   - store or resolve connections/credentials (that's @aidex/connections)
 *   - decide *how* a RoutingCandidate becomes a live Provider — callers
 *     supply resolveProvider(candidate): a RoutingCandidate carries only
 *     providerType + modelId (catalog identity, never a connection id),
 *     since @aidex/connections' Connection has no modelId to correlate
 *     against (see the Milestone 4 architecture finding)
 *   - check live provider health (a later milestone)
 *   - run guardrails or policy (that's @aidex/guardrails, wired in by
 *     whichever layer calls this package)
 */
export { DefaultRoutingPolicy } from './routing/DefaultRoutingPolicy.js';
export type {
  RoutingCandidate,
  RoutingCapabilityRequirements,
  RoutingOptions,
  RoutingPolicy,
  RoutingRequest,
} from './routing/types.js';

export { DefaultRetryPolicy } from './execution/DefaultRetryPolicy.js';
export type { DefaultRetryPolicyConfig } from './execution/DefaultRetryPolicy.js';
export { DefaultFallbackPolicy } from './execution/DefaultFallbackPolicy.js';
export { GatewayExecutor } from './execution/GatewayExecutor.js';
export { NoCapableCandidateError, GatewayExhaustedError } from './execution/errors.js';
export type {
  RetryPolicy,
  FallbackPolicy,
  GatewayExecutorAttempt,
  GatewayExecutorConfig,
  GatewayExecuteParams,
} from './execution/types.js';
