/**
 * How a gateway provider should pick which model/upstream-provider actually
 * executes a request. Lives in @aidex/providers, not @aidex/strategies —
 * that package already means "AI capability strategy" (TextGenerationStrategy
 * etc), an unrelated concept; reusing its name here would collide.
 */
export type RoutingMode = 'specific' | 'auto' | 'free' | 'fallback';

export type RoutingStrategy =
  | { readonly mode: 'specific' }
  | { readonly mode: 'auto' }
  | { readonly mode: 'free' }
  | { readonly mode: 'fallback'; readonly models: readonly string[] };
