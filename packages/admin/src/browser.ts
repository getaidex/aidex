export { AdminController } from './AdminController.js';
export type { AdminControllerConfig } from './AdminController.js';
export type {
  AdminSnapshot,
  AdminHealthStatus,
  ObservabilitySummary,
  ProviderSummary,
  ExecutionRecord,
  AdminRoutingRecord,
  AdminAttemptRecord,
  AdminGuardrailDenial,
  CapabilitySummary,
} from './types/AdminSnapshot.js';
export { AdminConfigurationError } from './errors/AdminConfigurationError.js';

// Re-exported because they're direct parameter/return types of
// AdminController's own public methods — an application calling
// registerConnection()/updateConnection() would otherwise need to import
// @aidex/connections directly just to type its own call sites. Mirrors
// @aidex/sdk's Provider/Plugin re-export for the identical reason.
export type { Connection, RegisterConnectionInput, UpdateConnectionInput } from '@aidex/connections';
export type { AIControlState } from '@aidex/ai-control';
// Re-exported for the same reason: ProviderSummary.capabilities is typed
// with these, and ExecutionRecord.routingMode with RoutingMode.
export type { ProviderCapabilities, RoutingMode } from '@aidex/providers';
// Re-exported for the same reason: AdminRoutingRecord.candidatesConsidered/
// .selected and AdminAttemptRecord.candidate are typed with
// RoutingCandidateInfo; AdminAttemptRecord.outcome with AttemptOutcome;
// AdminGuardrailDenial.stage with GuardrailDenialStage.
export type { RoutingCandidateInfo, AttemptOutcome, GuardrailDenialStage } from '@aidex/observability';

export type { AdminSnapshotStore } from './persistence/AdminSnapshotStore.js';
export { MemoryAdminSnapshotStore } from './persistence/MemoryAdminSnapshotStore.js';
export { SECURITY_DOMAINS } from './security/SecurityCenter.js';
export type {
  SecurityCenterSource, SecurityCenterRecord, SecurityCenterSnapshot, SecurityScope, SecurityDomain,
  SecurityStatus, SecurityCard, SecuritySection, SecurityEvidenceKind, SecurityFinding, SecurityOverviewCard,
} from './security/SecurityCenter.js';
