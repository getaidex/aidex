export type ResourceTrustStage = 'discovered' | 'quarantined' | 'inspected' | 'security-reviewed' | 'sandbox-tested' | 'approved' | 'revoked';

export interface ResourceIdentity {
  readonly id: string;
  readonly source: string;
  readonly revision: string;
  readonly sha256: string;
}

export interface ResourceApproval extends ResourceIdentity {
  readonly authority: string;
  readonly permissions: readonly string[];
}

export interface ResourceTrustRecord extends ResourceIdentity {
  readonly stage: ResourceTrustStage;
  readonly license: 'verified' | 'unknown' | 'rejected';
  readonly requestedPermissions: readonly string[];
  readonly evidence: readonly string[];
  readonly assessedAt: string;
  readonly approval?: ResourceApproval;
  readonly revokedAt?: string;
}

/** Approval binds to the reviewed identity, bytes and exact permission set. */
export function isResourceApproved(record: ResourceTrustRecord, resource: ResourceIdentity, permissions: readonly string[]): boolean {
  const approval = record.approval;
  const sameIdentity = (candidate: ResourceIdentity) => candidate.id === resource.id && candidate.source === resource.source
    && candidate.revision === resource.revision && candidate.sha256 === resource.sha256;
  const samePermissions = (actual: readonly string[]) => actual.length === permissions.length
    && new Set(actual).size === actual.length && actual.every((permission) => permissions.includes(permission));
  return record.stage === 'approved' && record.revokedAt === undefined && record.license === 'verified'
    && /^[a-f0-9]{64}$/.test(resource.sha256) && !!resource.id && !!resource.source && !!resource.revision
    && record.evidence.some((reference) => reference.trim()) && Number.isFinite(Date.parse(record.assessedAt))
    && !!approval?.authority.trim() && sameIdentity(record) && sameIdentity(approval)
    && samePermissions(record.requestedPermissions) && samePermissions(approval.permissions);
}
