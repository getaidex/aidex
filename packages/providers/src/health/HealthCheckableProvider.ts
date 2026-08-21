import type { Provider } from '@aidex/core';

/**
 * Vendor-neutral by design — no Gemini/OpenAI-specific states belong here
 * (mirrors ProviderCapability's own doc comment). `auth_failure`/
 * `config_failure` reuse the same distinction ProviderAuthenticationError/
 * ProviderInvalidRequestError already draw in the error hierarchy;
 * `unknown` is for a provider that ran a check but couldn't determine a
 * more specific state (e.g. no cheap endpoint exists, so it degrades
 * gracefully rather than forcing a billed generate() call to find out).
 */
export type ProviderHealthState =
  | 'healthy'
  | 'degraded'
  | 'rate_limited'
  | 'unavailable'
  | 'auth_failure'
  | 'config_failure'
  | 'unknown';

export interface ProviderHealth {
  readonly state: ProviderHealthState;
  readonly detail?: string;
  /** ISO timestamp of when this check ran. */
  readonly checkedAt: string;
}

/**
 * A Provider that can report its own health without a full (billed)
 * generate() call. Lives only in @aidex/providers — like CapableProvider,
 * the frozen Provider contract in @aidex/core is untouched, and this is
 * optional: most providers won't implement it, and callers must not
 * assume every Provider does (see isHealthCheckableProvider). A
 * conforming implementation is expected to translate its own vendor
 * errors into ProviderHealth states itself (the same way generate()
 * translates them into ProviderError subclasses) — checkHealth() should
 * reject only for cancellation (AbortedError/TimeoutError) or a genuine
 * unexpected/programmer error, never for a classifiable vendor failure.
 */
export interface HealthCheckableProvider extends Provider {
  checkHealth(options?: { signal?: AbortSignal }): Promise<ProviderHealth>;
}

/** Runtime capability guard — feature-detects checkHealth() without importing a concrete provider. */
export function isHealthCheckableProvider(provider: Provider): provider is HealthCheckableProvider {
  return typeof (provider as Partial<HealthCheckableProvider>).checkHealth === 'function';
}
