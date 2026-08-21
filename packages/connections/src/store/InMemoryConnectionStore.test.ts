import { describe, expect, it } from 'vitest';
import type { StoredConnectionRecord } from './ConnectionStore.js';
import { InMemoryConnectionStore } from './InMemoryConnectionStore.js';

function makeRecord(overrides: Partial<StoredConnectionRecord> = {}): StoredConnectionRecord {
  return {
    id: 'conn-1',
    providerType: 'gemini',
    config: { apiKey: 'test-key' },
    enabled: true,
    ...overrides,
  };
}

describe('InMemoryConnectionStore', () => {
  it('starts empty', async () => {
    const store = new InMemoryConnectionStore();
    expect(await store.list()).toEqual([]);
    expect(await store.get('conn-1')).toBeUndefined();
  });

  it('save() then get() round-trips the full record, including config', async () => {
    const store = new InMemoryConnectionStore();
    const record = makeRecord();

    await store.save(record);

    expect(await store.get('conn-1')).toEqual(record);
  });

  it('save() upserts — a second save() with the same id overwrites rather than throwing', async () => {
    const store = new InMemoryConnectionStore();
    await store.save(makeRecord({ enabled: true }));

    await store.save(makeRecord({ enabled: false }));

    expect(await store.get('conn-1')).toMatchObject({ enabled: false });
  });

  it('list() returns every saved record', async () => {
    const store = new InMemoryConnectionStore();
    await store.save(makeRecord({ id: 'a' }));
    await store.save(makeRecord({ id: 'b' }));

    const list = await store.list();

    expect(list.map((r) => r.id).sort()).toEqual(['a', 'b']);
  });

  it('remove() deletes a record and returns true', async () => {
    const store = new InMemoryConnectionStore();
    await store.save(makeRecord());

    expect(await store.remove('conn-1')).toBe(true);
    expect(await store.get('conn-1')).toBeUndefined();
  });

  it('remove() returns false for an id that was never saved', async () => {
    const store = new InMemoryConnectionStore();
    expect(await store.remove('missing')).toBe(false);
  });
});
