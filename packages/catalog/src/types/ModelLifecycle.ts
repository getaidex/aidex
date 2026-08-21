export type ModelLifecycleStatus = 'active' | 'preview' | 'deprecated' | 'retired';

/**
 * A bare status string doesn't tell a routing policy *when* to stop
 * selecting a deprecated model or what to migrate to — this carries the
 * provenance a Gateway routing policy needs to make that call itself
 * (ModelCatalog never makes the call; see Milestone 4).
 */
export interface ModelLifecycle {
  readonly status: ModelLifecycleStatus;
  readonly deprecatedAt?: string;
  readonly retiresAt?: string;
  readonly replacedBy?: string;
}
