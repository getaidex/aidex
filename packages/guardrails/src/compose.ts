import type { Guardrail, GuardrailContext, GuardrailResult } from './types.js';

export interface GuardrailWarning {
  readonly guardrail: string;
  readonly reason: string;
}

export interface GuardrailOutcome<T> {
  /** The terminal decision: the first deny encountered, or 'allow' if every guardrail passed. */
  readonly result: GuardrailResult<T>;
  /** The subject as of the terminal decision — every transform applied up to that point, never rolled back. */
  readonly value: T;
  readonly warnings: readonly GuardrailWarning[];
}

/**
 * Runs guardrails in the given order against one subject, threading each
 * transform's output into the next guardrail. Short-circuits on the first
 * `deny` — later guardrails never run. `warn` never alters flow or value,
 * only collects for the caller's own observability. Never throws on a
 * guardrail's own decision — a `deny` is data in the returned outcome, not
 * an exception; deciding what a deny *means* for the rest of a pipeline
 * (stop the request? log it? bill for it?) is an execution-layer decision,
 * not this function's.
 */
export async function composeGuardrails<T>(
  guardrails: readonly Guardrail<T>[],
  subject: T,
  context: GuardrailContext
): Promise<GuardrailOutcome<T>> {
  let value = subject;
  const warnings: GuardrailWarning[] = [];

  for (const guardrail of guardrails) {
    const result = await guardrail.check(value, context);

    if (result.decision === 'deny') {
      return { result, value, warnings };
    }
    if (result.decision === 'transform') {
      value = result.value;
    }
    if (result.decision === 'warn') {
      warnings.push({ guardrail: guardrail.name, reason: result.reason });
    }
  }

  return { result: { decision: 'allow' }, value, warnings };
}
