export interface CatalogEvidence {
  readonly status: 'verified' | 'failed' | 'unknown' | 'not-assessed';
  readonly assessedAt?: string;
  readonly reassessAt?: string;
  readonly references: readonly string[];
}

export interface ResourceStack {
  readonly frameworks?: readonly string[];
  readonly languages?: readonly string[];
  readonly platforms?: readonly string[];
  readonly runtimes?: readonly string[];
}

export interface CatalogResource {
  readonly id: string;
  readonly name: string;
  readonly source?: string;
  readonly type: string;
  readonly capabilities: readonly string[];
  readonly version?: string;
  readonly revision?: string;
  readonly artifactSha256?: string;
  readonly compatibility: ResourceStack;
  readonly dependencies: readonly string[];
  readonly requirements: readonly string[];
  readonly license?: string;
  readonly commercialUse: 'allowed' | 'restricted' | 'unknown';
  readonly cost: 'zero-fee' | 'paid' | 'unknown';
  readonly sourceEvidence: CatalogEvidence;
  readonly runtimeEvidence: CatalogEvidence;
  readonly securityFindings: readonly string[];
  /** Reference to host-owned Shield evidence. Never a grant or an approval. */
  readonly shieldRef?: string;
  readonly disposition: 'candidate' | 'reference' | 'quarantined' | 'rejected';
  readonly alternatives: readonly string[];
  readonly overlaps: readonly string[];
  readonly recipes: readonly string[];
}

export interface CatalogSnapshot {
  readonly schemaVersion: 1;
  readonly version: string;
  readonly resources: readonly CatalogResource[];
}

export type IntegrationLevel = 'native' | 'protocol' | 'blueprint-only';

export interface ProjectRequirements {
  readonly description: string;
  readonly stack: ResourceStack;
  readonly detected?: { readonly stack: ResourceStack; readonly evidence: readonly string[] };
  readonly capabilities: readonly { readonly id: string; readonly integration: IntegrationLevel }[];
}

export interface ProjectBlueprint {
  readonly version: string;
  readonly assessedAt: string;
  readonly catalog: { readonly version: string; readonly sha256: string };
  readonly project: ProjectRequirements;
  readonly recommendations: readonly { readonly capability: string; readonly resourceId: string; readonly integration: 'blueprint-only' }[];
  readonly unresolved: readonly string[];
  readonly architecture: readonly string[];
  readonly dependencies: readonly string[];
  readonly security: readonly string[];
  readonly implementation: readonly string[];
  readonly recipes: readonly string[];
}
