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
});
