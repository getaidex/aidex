/**
 * @aidex/gateway — Aidex Gateway 1.1's cross-provider selection/routing,
 * retry/fallback execution, and optional @aidex/guardrails wiring, per the
 * approved architecture:
 *
 *   Provider capabilities -> Model Catalog -> selection/routing -> Guardrails -> Gateway/execution
 *
 * This package implements the routing/selection stage (given a request and
 * @aidex/catalog's ModelCatalog, which candidates satisfy it, ranked), the
 * execution stage (dispatching a request against those candidates with
 * retry/fallback), and now the guardrail-wiring stage — running
 * @aidex/guardrails' composeGuardrails() once before dispatch (input) and
 * once after a successful response (output), never per retry/fallback
 * attempt, via the additive GatewayExecutor.executeWithGuardrails()
 * method. execute() itself is completely unaffected by guardrail
 * configuration — existing callers with no guardrails configured, or that
 * call execute() directly, see zero behavior change. A deny emits a
 * 'guardrail' event via @aidex/observability's ObservabilityBus
 * (executionId + stage + a safe code classification only, never the
 * guardrail's own free-form reason) before GuardrailDeniedError is thrown
 * — see GuardrailDenialMetadata.
 *
 * This package deliberately does not:
 *   - store or resolve connections/credentials (that's @aidex/connections)
 *   - decide *how* a RoutingCandidate becomes a live Provider — callers
 *     supply resolveProvider(candidate): a RoutingCandidate carries only
 *     providerType + modelId (catalog identity, never a connection id),
 *     since @aidex/connections' Connection has no modelId to correlate
 *     against (see the Milestone 4 architecture finding)
 *   - check live provider health, or let routing/health filtering
 *     influence candidate selection — ConnectionManager.checkHealth()
 *     (Milestone 6) is not wired in here; DefaultRoutingPolicy is
 *     unmodified
 *   - implement guardrail logic itself — every guardrail decision (allow/
 *     deny/transform/warn) and their composition is @aidex/guardrails'
 *     own composeGuardrails(), only ever called, never reimplemented
 *   - enforce feature-flag/budget policy (@aidex/ai-control wiring,
 *     BudgetPolicy) — out of this milestone's scope
 *   - resolve tool calls against a registry, or orchestrate a
 *     tool-calling round trip at all (Row 11 / "Tool-calling foundation")
 *     — that lives in @aidex/providers (ToolCallingProvider,
 *     generateWithTools(), toToolDeclarations()/resolveToolCalls()),
 *     independent of GatewayExecutor; see that package's README, "Tool
 *     calling"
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
export { NoCapableCandidateError, GatewayExhaustedError, GuardrailDeniedError } from './execution/errors.js';
export type {
  RetryPolicy,
  FallbackPolicy,
  GatewayExecutorAttempt,
  GatewayExecutorConfig,
  GatewayExecuteParams,
  GatewayExecuteWithGuardrailsResult,
} from './execution/types.js';

/**
 * Typed, stable, versioned trace shapes for a Gateway execution (Milestone
 * 12 / "Observability correlation upgrade") — not yet produced by
 * GatewayExecutor itself; that wiring is a later milestone. Lives here
 * rather than in @aidex/observability because it references
 * RoutingCandidate, and @aidex/observability must stay provider/gateway-
 * agnostic (see that package's own RoutingDecisionMetadata/AttemptMetadata,
 * a structurally-compatible but independently-defined counterpart with no
 * cross-package dependency in either direction).
 */
export type { RoutingTrace, AttemptRecord } from './observability/RoutingTrace.js';
export { toAttemptMetadata, toRoutingDecisionMetadata } from './observability/RoutingTrace.js';
