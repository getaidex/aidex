import type { RoutingStrategy } from '../routing/index.js';
import { ProviderError } from '../shared/errors.js';

/** Thrown synchronously at generate()-time when a RoutingStrategy is structurally invalid for OpenRouter (e.g. "free" mode with no :free model configured) — fail fast, never guess a substitute. */
export class InvalidRoutingConfigError extends ProviderError {
  constructor(providerName: string, reason: string) {
    super(`${providerName}: invalid routing configuration — ${reason}`, providerName);
    this.name = 'InvalidRoutingConfigError';
    Object.setPrototypeOf(this, InvalidRoutingConfigError.prototype);
  }
}

export interface OpenRouterProviderPreferences {
  readonly order?: readonly string[];
  readonly allowFallbacks?: boolean;
}

export interface OpenRouterRoutingFields {
  readonly model: string;
  readonly models?: readonly string[];
  readonly provider?: {
    readonly order?: readonly string[];
    readonly allow_fallbacks?: boolean;
  };
}

/**
 * Maps a resolved RoutingStrategy (see ../routing/resolveRouting.ts) plus
 * orthogonal provider preferences onto OpenRouter's actual request fields,
 * per API_CONTRACT.md. `providerPreferences` (upstream-vendor ordering for
 * whichever model routing already picked) is independent of RoutingStrategy
 * (model selection) — never a second routing authority.
 */
export function toOpenRouterRoutingFields(
  routing: RoutingStrategy,
  configuredModel: string | undefined,
  providerPreferences: OpenRouterProviderPreferences | undefined,
  providerName: string
): OpenRouterRoutingFields {
  const provider =
    providerPreferences?.order !== undefined || providerPreferences?.allowFallbacks !== undefined
      ? {
          ...(providerPreferences.order !== undefined ? { order: providerPreferences.order } : {}),
          ...(providerPreferences.allowFallbacks !== undefined
            ? { allow_fallbacks: providerPreferences.allowFallbacks }
            : {}),
        }
      : undefined;

  switch (routing.mode) {
    case 'auto':
      return { model: 'openrouter/auto', ...(provider ? { provider } : {}) };

    case 'free':
      if (!configuredModel || !configuredModel.endsWith(':free')) {
        throw new InvalidRoutingConfigError(
          providerName,
          'routing.mode "free" requires a specific ":free"-suffixed model in config.model — OpenRouter has no single universal "free" router to fall back to.'
        );
      }
      return { model: configuredModel, ...(provider ? { provider } : {}) };

    case 'specific':
      if (!configuredModel) {
        throw new InvalidRoutingConfigError(providerName, 'routing.mode "specific" requires config.model to be set.');
      }
      return { model: configuredModel, ...(provider ? { provider } : {}) };

    case 'fallback':
      if (routing.models.length === 0) {
        throw new InvalidRoutingConfigError(
          providerName,
          'routing.mode "fallback" requires a non-empty models array.'
        );
      }
      return {
        model: routing.models[0],
        models: routing.models,
        ...(provider ? { provider } : {}),
      };
  }
}
