import type { RoutingMode } from '../routing/RoutingStrategy.js';

/**
 * The common shape a Provider's ProviderResponse.metadata should follow,
 * regardless of vendor — so an application reading response.metadata.usage
 * doesn't need to know whether the provider was Gemini, OpenAI, or
 * anything else. Every field but `provider` is optional: a provider
 * populates whichever it genuinely has (a deterministic stub has no real
 * model/usage; a real vendor call usually has both). The index signature
 * still allows a provider to attach vendor-specific extras beyond this
 * standard set — standardization here means "the common fields share one
 * name and shape," not "no other field may ever appear."
 *
 * `model`/`provider` keep their original, pre-0.3.0 meaning unchanged
 * (actual model / gateway-or-vendor identity) for backward compatibility.
 * `requestedModel`/`actualModel`/`actualProvider`/`routingMode` are additive:
 * `actualModel` mirrors `model` whenever a real actual-model value is known
 * — it exists as an unambiguously-named field for call sites that want the
 * requested/actual pairing without relying on the less explicit legacy
 * `model` key. `actualProvider` and `routingMode` are only ever populated by
 * a gateway provider (OpenRouterProvider); direct vendor providers (Gemini,
 * OpenAI, Claude) never set them — there is no upstream-resolution concept
 * to report. `routingMode` reflects the *configured* routing mode (always
 * knowable locally), not a claim that the gateway confirmed using it.
 */
export interface ProviderResponseMetadata {
  readonly provider: string;
  readonly model?: string;
  readonly requestedModel?: string;
  readonly actualModel?: string;
  readonly actualProvider?: string;
  readonly routingMode?: RoutingMode;
  readonly finishReason?: string;
  readonly usage?: {
    readonly inputTokens?: number;
    readonly outputTokens?: number;
    readonly totalTokens?: number;
  };
  readonly [key: string]: unknown;
}
