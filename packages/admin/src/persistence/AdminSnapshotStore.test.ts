import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, afterEach } from 'vitest';
import type { AdminSnapshot } from '../types/AdminSnapshot.js';
import { MemoryAdminSnapshotStore } from './MemoryAdminSnapshotStore.js';
import { FileAdminSnapshotStore } from './FileAdminSnapshotStore.js';

const sampleSnapshot: AdminSnapshot = {
  connections: [{ id: 'c1', providerType: 'stub', enabled: true }],
  aiControl: { enabled: true, features: {} },
  observability: { errorCount: 0 },
  health: 'ok',
  providers: [],
  executions: [],
};

describe('MemoryAdminSnapshotStore', () => {
  it('load() returns undefined before any save()', () => {
    const store = new MemoryAdminSnapshotStore();
    expect(store.load()).toBeUndefined();
  });

  it('load() returns exactly the last saved snapshot', () => {
    const store = new MemoryAdminSnapshotStore();
    store.save(sampleSnapshot);
    expect(store.load()).toEqual(sampleSnapshot);
  });
});

const sampleSnapshotWithRouting: AdminSnapshot = {
  ...sampleSnapshot,
  executions: [
    {
      executionId: 'exec-1',
      routing: {
        candidatesConsidered: [{ providerType: 'gemini', modelId: 'a' }],
        selected: { providerType: 'gemini', modelId: 'a' },
        attempts: [
          {
            candidate: { providerType: 'gemini', modelId: 'a' },
            outcome: 'success',
            durationMs: 12,
            startedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
      },
    },
  ],
};

const sampleSnapshotWithGuardrailDenial: AdminSnapshot = {
  ...sampleSnapshot,
  executions: [
    {
      executionId: 'exec-1',
      guardrailDenial: { stage: 'input', code: 'content_too_large' },
    },
  ],
};

describe('FileAdminSnapshotStore', () => {
  let dir: string;

  afterEach(() => {
    if (dir) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('load() returns undefined when the file does not exist yet', async () => {
    dir = mkdtempSync(join(tmpdir(), 'aidex-admin-snapshot-'));
    const store = new FileAdminSnapshotStore(join(dir, 'nested', 'snapshot.json'));

    expect(await store.load()).toBeUndefined();
  });

  it('save() then load() round-trips the snapshot exactly, creating parent directories as needed', async () => {
    dir = mkdtempSync(join(tmpdir(), 'aidex-admin-snapshot-'));
    const filePath = join(dir, 'nested', 'deeper', 'snapshot.json');
    const store = new FileAdminSnapshotStore(filePath);

    await store.save(sampleSnapshot);
    const loaded = await store.load();

    expect(loaded).toEqual(sampleSnapshot);
  });

  it('save() then load() round-trips an execution carrying routing/attempt data (Row 14A)', async () => {
    dir = mkdtempSync(join(tmpdir(), 'aidex-admin-snapshot-'));
    const store = new FileAdminSnapshotStore(join(dir, 'snapshot.json'));

    await store.save(sampleSnapshotWithRouting);
    const loaded = await store.load();

    expect(loaded).toEqual(sampleSnapshotWithRouting);
  });

  it('loads a pre-Row-14A snapshot file (executions with no routing field) without throwing', async () => {
    dir = mkdtempSync(join(tmpdir(), 'aidex-admin-snapshot-'));
    const filePath = join(dir, 'snapshot.json');
    // Hand-written, not produced via save() — simulates a file written by a
    // version of this package that predates the routing/attempt fields.
    const preRow14ASnapshot = {
      ...sampleSnapshot,
      executions: [{ executionId: 'exec-old', provider: 'gemini', success: true }],
    };
    await import('node:fs/promises').then((fs) => fs.writeFile(filePath, JSON.stringify(preRow14ASnapshot), 'utf8'));
    const store = new FileAdminSnapshotStore(filePath);

    const loaded = await store.load();

    expect(loaded?.executions[0]).toEqual({ executionId: 'exec-old', provider: 'gemini', success: true });
    expect(loaded?.executions[0].routing).toBeUndefined();
  });

  it('save() then load() round-trips an execution carrying a guardrailDenial (Row 14B)', async () => {
    dir = mkdtempSync(join(tmpdir(), 'aidex-admin-snapshot-'));
    const store = new FileAdminSnapshotStore(join(dir, 'snapshot.json'));

    await store.save(sampleSnapshotWithGuardrailDenial);
    const loaded = await store.load();

    expect(loaded).toEqual(sampleSnapshotWithGuardrailDenial);
  });

  it('loads a pre-Row-14B snapshot file (executions with no guardrailDenial field) without throwing', async () => {
    dir = mkdtempSync(join(tmpdir(), 'aidex-admin-snapshot-'));
    const filePath = join(dir, 'snapshot.json');
    const preRow14BSnapshot = {
      ...sampleSnapshot,
      executions: [{ executionId: 'exec-old', provider: 'gemini', success: true }],
    };
    await import('node:fs/promises').then((fs) => fs.writeFile(filePath, JSON.stringify(preRow14BSnapshot), 'utf8'));
    const store = new FileAdminSnapshotStore(filePath);

    const loaded = await store.load();

    expect(loaded?.executions[0].guardrailDenial).toBeUndefined();
  });
});
