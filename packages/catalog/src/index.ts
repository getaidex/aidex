export { EngineCatalog } from './catalog/EngineCatalog.js';
export { resolveCatalogEngine } from './registry/resolveCatalogEngine.js';
export type { EngineMetadata } from './types/EngineMetadata.js';
export type { EngineLookup, ResolvedCatalogEngine } from './registry/resolveCatalogEngine.js';

export { ModelCatalog } from './catalog/ModelCatalog.js';
export type { ModelCatalogEntry } from './types/ModelCatalogEntry.js';
export type { ModelCatalogFilter } from './types/ModelCatalogFilter.js';
export type { ModelLifecycle, ModelLifecycleStatus } from './types/ModelLifecycle.js';

// Note: DuplicateRegistrationError (thrown by register()) is not
// re-exported — consumers import it directly from @aidex/core, the same
// convention every other registry package in this repo follows
// (@aidex/tools, @aidex/prompts, @aidex/engines never re-export it either).

export { ResourceCatalog, catalogDigest, serializeCatalogSnapshot } from './resources/ResourceCatalog.js';
export { canonicalResourceSource } from './resources/validation.js';
export { readDiscoveryInbox, reviewCandidate, submitCandidate, validateCandidateSubmission } from './resources/discovery.js';
export { acceptBlueprintProposal, planProject, validateBlueprintProposal } from './resources/blueprints.js';
export type {
  CatalogEvidence, CatalogResource, CatalogSnapshot, ResourceStack, IntegrationLevel, ProjectRequirements, ProjectBlueprint,
} from './resources/contracts.js';
export type { DiscoveryInbox, DiscoveryCandidate, CandidateSubmission, DiscoveryReviewDecision } from './resources/discovery.js';
export type { BlueprintProposal } from './resources/blueprints.js';
