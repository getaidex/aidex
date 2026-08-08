import type { RoutingStrategy } from './RoutingStrategy.js';

export interface RoutingConfig {
  readonly model?: string;
  readonly routing?: RoutingStrategy;
}

/**
 * The single canonical routing decision. `routing` always wins when present
 * — no independent second authority in `model`. When `routing` is omitted,
 * `model` is inspected only as a convenience (OpenRouter's own conventions:
 * the literal string "openrouter/auto", or a ":free"-suffixed model slug);
 * anything else is treated as a specific-model request. This is the only
 * place routing precedence is decided — providers must not re-derive it
 * elsewhere.
 */
export function resolveRouting(config: RoutingConfig): RoutingStrategy {
  if (config.routing) {
    return config.routing;
  }
  if (config.model === 'openrouter/auto') {
    return { mode: 'auto' };
  }
  if (config.model?.endsWith(':free')) {
    return { mode: 'free' };
  }
  if (config.model !== undefined) {
    return { mode: 'specific' };
  }
  return { mode: 'auto' };
}
