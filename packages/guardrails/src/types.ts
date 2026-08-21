/**
 * A Guardrail's verdict on one subject. `deny` is the only decision that
 * stops a pipeline — `warn` is observability-only (never alters flow) and
 * `transform` hands the next guardrail a new value rather than mutating
 * the original in place. This type carries no concept of "why we stopped
 * the whole request" (that's an execution-layer decision, not this
 * package's) — composeGuardrails() (compose.ts) only ever returns data,
 * never throws.
 */
export type GuardrailResult<T> =
  | { readonly decision: 'allow' }
  | { readonly decision: 'warn'; readonly reason: string }
  | { readonly decision: 'transform'; readonly value: T; readonly reason?: string }
  | { readonly decision: 'deny'; readonly reason: string; readonly code?: string };

export interface GuardrailContext {
  readonly executionId: string;
  readonly stage: 'input' | 'output';
}

/**
 * The one contract every guardrail — built-in or application-supplied —
 * implements. Generic over its subject type so the same framework serves
 * content guardrails (Prompt['content']), output guardrails, or anything
 * else a later milestone needs to gate; nothing here is Prompt-specific.
 * check() may be async so a future guardrail (e.g. a PII API call) isn't
 * forced synchronous, but none of this milestone's built-ins need it.
 */
export interface Guardrail<T> {
  readonly name: string;
  check(subject: T, context: GuardrailContext): GuardrailResult<T> | Promise<GuardrailResult<T>>;
}
