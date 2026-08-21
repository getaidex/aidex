import type { ModelCatalog, ModelCatalogFilter, ModelLifecycleStatus } from '@aidex/catalog';

/**
 * The capability-shape subset of ModelCatalogFilter relevant to selection —
 * a type-level Omit, not a redeclared vocabulary, so this can never drift
 * from what ModelCatalog itself understands. `providerType`/`status` are
 * deliberately excluded here: they're routing-request concerns
 * (`RoutingRequest.allowedProviderTypes`, `RoutingOptions.acceptableStatuses`
 * below) with different semantics (a list of acceptable values, not a
 * single exact match), not catalog capability facts.
 */
export type RoutingCapabilityRequirements = Omit<ModelCatalogFilter, 'providerType' | 'status'>;

/**
 * A selected candidate references catalog identity only — providerType +
 * modelId — never a connection, never a live Provider, never anything
 * that could carry credentials. Resolving a chosen candidate to an actual
 * connection/Provider is explicitly not this layer's job (see the
 * package-level architecture note in src/index.ts).
 */
export interface RoutingCandidate {
  readonly providerType: string;
  readonly modelId: string;
}

export interface RoutingRequest {
  readonly capabilities?: RoutingCapabilityRequirements;
  /** Restrict selection to these providerTypes only, if given. */
  readonly allowedProviderTypes?: readonly string[];
}

export interface RoutingOptions {
  /** Lower number = more preferred. Keyed by "providerType::modelId"; unlisted candidates rank after every listed one. */
  readonly priority?: Readonly<Record<string, number>>;
  /** Lifecycle statuses eligible for selection. Defaults to ['active', 'preview'] when omitted. */
  readonly acceptableStatuses?: readonly ModelLifecycleStatus[];
}

/**
 * Answers "given a request and the available candidates, which
 * model/provider should be selected?" — purely by ranking ModelCatalog
 * entries. No execution, no retry, no connection resolution: this
 * interface's only output is an ordered list of catalog identities.
 */
export interface RoutingPolicy {
  selectCandidates(
    request: RoutingRequest,
    catalog: ModelCatalog,
    options?: RoutingOptions
  ): readonly RoutingCandidate[];
}
