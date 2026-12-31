import { ConnectionManager } from '@aidex/connections';
import { InMemoryAIFeatureControl } from '@aidex/ai-control';
import { describe, expect, it, vi } from 'vitest';
import { AdminController, SECURITY_DOMAINS, type SecurityCenterRecord, type SecurityCenterSource } from '../browser.js';
import { AdminController as RootAdminController, FileAdminSnapshotStore } from '../index.js';

const scope = { tenantId: 'tenant-a', principalId: 'principal-a' };
const assessedAt = '2026-12-30T00:00:00.000Z';

function record(overrides: Partial<SecurityCenterRecord> = {}): SecurityCenterRecord {
  return { tenantId: scope.tenantId, section: 'overview', domain: 'package-and-supply-chain',
    card: 'releaseReadiness', status: 'passed', assessedAt, evidenceKind: 'local', ...overrides };
}

function controller(source?: SecurityCenterSource) {
  return new AdminController({ connectionManager: new ConnectionManager(), aiControl: new InMemoryAIFeatureControl(), securityCenter: source });
}

describe('headless Security Center', () => {
  it('uses the existing controller and keeps Node persistence at the root', () => {
    expect(AdminController).toBe(RootAdminController);
    expect(FileAdminSnapshotStore).toBeTypeOf('function');
  });

  it('aggregates findings across the approved sections and preserves a release blocker', async () => {
    const read = vi.fn(async () => [
      record(), record({ status: 'failed', section: 'resources', domain: 'resource-trust' }),
      record({ section: 'policies', domain: 'ai-execution', card: 'runtimePolicy', evidenceKind: 'simulated' }),
      record({ section: 'auditLogs', domain: 'security-audit', status: 'not-applicable' }),
    ]);
    const admin = controller({ authorizeRead: async () => scope, read });
    const before = admin.getSnapshot();
    const snapshot = await admin.getSecurityCenterSnapshot();
    expect(read).toHaveBeenCalledWith(scope, 100);
    expect(snapshot.overview.releaseReadiness.status).toBe('failed');
    expect(snapshot.overview.runtimePolicy.status).toBe('partial');
    expect(snapshot.overview.runtimePolicy.limitations[0]).toMatch(/Simulated/);
    expect(snapshot.overview.resourceIntegrity.status).toBe('unknown');
    expect(Object.keys(snapshot.domains)).toEqual([...SECURITY_DOMAINS]);
    expect(snapshot.resources).toHaveLength(1);
    expect(snapshot.policies[0].assessedAt).toBe(assessedAt);
    expect(snapshot.auditLogs[0].status).toBe('not-applicable');
    expect(admin.getSnapshot()).toEqual(before);
  });

  it('keeps missing evidence unknown and preserves not-assessed findings', async () => {
    const admin = controller({ authorizeRead: async () => scope, read: async () => [
      record({ assessedAt: undefined, evidenceKind: 'production' }),
      record({ status: 'not-assessed', evidenceKind: undefined, card: 'runtimePolicy' }),
      record({ section: 'resources', card: 'resourceIntegrity' }),
    ] });
    const view = await admin.getSecurityCenterSnapshot();
    expect(view.overview.releaseReadiness.status).toBe('unknown');
    expect(view.overview.runtimePolicy.status).toBe('not-assessed');
    expect(view.overview.resourceIntegrity.status).toBe('partial');
  });

  it('drops foreign tenants and projects only whitelisted fields', async () => {
    const foreign = { ...record({ tenantId: 'tenant-secret', section: 'auditLogs' }), evidence: 'foreign-secret' };
    const local = { ...record({ section: 'auditLogs' }), evidence: 'credential-secret', remediation: 'path-secret' };
    const view = await controller({ authorizeRead: async () => scope, read: async () => [foreign, local] }).getSecurityCenterSnapshot();
    expect(view.auditLogs).toHaveLength(1);
    expect(view.auditLogs[0].id).toBe('finding-1');
    expect(JSON.stringify(view)).not.toContain('secret');
    expect(JSON.stringify(view)).not.toContain(scope.principalId);
  });

  it('requires host authorization and redacts source failures', async () => {
    const read = vi.fn(async () => []);
    await expect(controller({ authorizeRead: async () => undefined, read }).getSecurityCenterSnapshot())
      .rejects.toThrow('Security Center read unavailable');
    expect(read).not.toHaveBeenCalled();
    read.mockRejectedValue(new Error('credential-secret'));
    await expect(controller({ authorizeRead: async () => scope, read }).getSecurityCenterSnapshot())
      .rejects.toThrow(/^Security Center read unavailable$/);
  });
});
