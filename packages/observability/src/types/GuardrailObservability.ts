/** Which guardrail stage produced the denial — mirrors @aidex/guardrails' own GuardrailContext.stage exactly. */
export type GuardrailDenialStage = 'input' | 'output';

/**
 * `executionId` is mandatory, same reasoning as RoutingDecisionMetadata/
 * AttemptMetadata. `code` is the only denial detail carried here —
 * @aidex/guardrails' composeGuardrails() does not currently track which
 * guardrail (by name) produced a deny (unlike its own `warn` path, which
 * does), so no guardrail-name field is invented here; `code` is `.code`
 * from the guardrail's own GuardrailResult, an author-supplied short
 * classification token (e.g. "content_too_large"), the same "safe
 * classification, not raw error.message" discipline AttemptMetadata.errorType
 * already applies to provider errors — never the free-form `reason` string,
 * which an application-supplied guardrail could in principle put anything
 * into (unlike `code`, which by every built-in guardrail's own convention
 * is a short, structural token).
 */
export interface GuardrailDenialMetadata {
  readonly executionId: string;
  readonly stage: GuardrailDenialStage;
  readonly code?: string;
  /** Matches ObservabilityEvent.metadata's own index signature, so ObservabilityBus.emit() accepts this directly. */
  readonly [key: string]: unknown;
}
