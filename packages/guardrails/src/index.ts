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
 *   - execute a request, retry, or fall back between providers (that's
 *     @aidex/gateway's GatewayExecutor)
 *   - hold connections/credentials of any kind
 * A guardrail's `deny` is data returned from composeGuardrails(), never a
 * thrown exception — deciding what a deny means for the rest of a request
 * (stop it? log it? bill for it?) belongs to the execution layer that
 * consumes this package's output, not to this package.
 *
 * SchemaValidatorGuardrail (Milestone 10) resolves the Milestone 4
 * schema-validation deferral: it reuses @aidex/providers' canonical
 * validateAgainstSchema directly rather than duplicating JSON Schema
 * validation logic here. This is the one place @aidex/guardrails depends
 * on @aidex/providers — acyclic (providers never depends on guardrails)
 * and narrow (only the schema-validation utilities, no vendor SDKs or
 * concrete Provider classes). It's also the provider-neutral fallback for
 * structured output generally: wired as an output guardrail, it validates
 * *any* provider's text response against a schema regardless of whether
 * that provider has native schema-constrained generation.
 */
export type { Guardrail, GuardrailContext, GuardrailResult } from './types.js';
export { composeGuardrails } from './compose.js';
export type { GuardrailOutcome, GuardrailWarning } from './compose.js';
export { SizeLimitGuardrail } from './guardrails/SizeLimitGuardrail.js';
export type { SizeLimitGuardrailConfig } from './guardrails/SizeLimitGuardrail.js';
export { MimeAllowlistGuardrail } from './guardrails/MimeAllowlistGuardrail.js';
export type { MimeAllowlistGuardrailConfig } from './guardrails/MimeAllowlistGuardrail.js';
export { SchemaValidatorGuardrail } from './guardrails/SchemaValidatorGuardrail.js';
export type { SchemaValidatorGuardrailConfig } from './guardrails/SchemaValidatorGuardrail.js';
