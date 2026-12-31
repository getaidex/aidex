import { validateAgainstSchema, type JsonSchema, type SchemaValidationIssue } from '@aidex/providers/contracts';
import type { Guardrail, GuardrailResult } from '../types.js';

export interface SchemaValidatorGuardrailConfig {
  readonly schema: JsonSchema;
}

function summarizeIssues(issues: readonly SchemaValidationIssue[]): string {
  return issues.map((issue) => `${issue.path}: ${issue.message}`).join('; ');
}

/**
 * Validates a provider's raw text output against a JSON Schema — the
 * provider-neutral fallback for structured output. Regardless of whether
 * the dispatched provider has native schema-constrained generation
 * (currently only GeminiProvider does), wiring this as an output
 * guardrail gives every provider the same guarantee: schema-conformant
 * JSON, or a denial with structural diagnostics — never silently
 * coerced, never repaired. Reuses @aidex/providers' validateAgainstSchema
 * directly, the one canonical JSON Schema validator in Aidex; this
 * guardrail never reimplements schema validation itself, only wraps it
 * in the Guardrail<string> contract so it composes with every other
 * guardrail via composeGuardrails().
 */
export class SchemaValidatorGuardrail implements Guardrail<string> {
  readonly name = 'schema-validator';

  constructor(private readonly config: SchemaValidatorGuardrailConfig) {}

  check(subject: string): GuardrailResult<string> {
    let parsed: unknown;
    try {
      parsed = JSON.parse(subject);
    } catch {
      return { decision: 'deny', reason: 'response is not valid JSON', code: 'invalid_json' };
    }

    const issues = validateAgainstSchema(parsed, this.config.schema);
    if (issues.length > 0) {
      return {
        decision: 'deny',
        reason: `response failed schema validation (${issues.length} issue${issues.length === 1 ? '' : 's'}): ${summarizeIssues(issues)}`,
        code: 'schema_validation_failed',
      };
    }

    return { decision: 'allow' };
  }
}
