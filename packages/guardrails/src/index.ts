/**
 * @aidex/guardrails — Aidex Gateway 1.1's composable, provider-agnostic
 * input/output validators, per the approved architecture:
 *
 *   Provider capabilities -> Model Catalog -> Routing/selection -> Guardrails -> Gateway/execution
 *
 * This package owns only the Guardrail<T> contract, its composition
 * (composeGuardrails), and a small set of built-in guardrails. It
 * deliberately does not:
 *   - select or rank candidates (that's @aidex/gateway's routing module)
 *   - declare or check provider capabilities (that's @aidex/providers /
 *     @aidex/catalog's ModelCatalog)
 *   - execute a request, retry, or fall back between providers (a later
 *     milestone)
 *   - hold connections/credentials of any kind
 * A guardrail's `deny` is data returned from composeGuardrails(), never a
 * thrown exception — deciding what a deny means for the rest of a request
 * (stop it? log it? bill for it?) belongs to the execution layer that
 * consumes this package's output, not to this package.
 *
 * Schema-validation as a built-in guardrail is deliberately deferred, not
 * omitted by oversight: the only existing JSON-schema validator lives
 * internal to @aidex/providers, and reusing it here vs. duplicating it
 * is the same open question the "structured output generalization"
 * milestone has to answer regardless of guardrails — addressed there.
 */
export type { Guardrail, GuardrailContext, GuardrailResult } from './types.js';
export { composeGuardrails } from './compose.js';
export type { GuardrailOutcome, GuardrailWarning } from './compose.js';
export { SizeLimitGuardrail } from './guardrails/SizeLimitGuardrail.js';
export type { SizeLimitGuardrailConfig } from './guardrails/SizeLimitGuardrail.js';
export { MimeAllowlistGuardrail } from './guardrails/MimeAllowlistGuardrail.js';
export type { MimeAllowlistGuardrailConfig } from './guardrails/MimeAllowlistGuardrail.js';
