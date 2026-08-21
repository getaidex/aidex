import { describe, expect, it } from 'vitest';
import { InMemoryFeatureControlStore } from './InMemoryFeatureControlStore.js';

describe('InMemoryFeatureControlStore', () => {
  it('defaults to enabled with no feature overrides before anything is saved', async () => {
    const store = new InMemoryFeatureControlStore();
    expect(await store.load()).toEqual({ enabled: true, features: {} });
  });

  it('save() then load() round-trips the full state', async () => {
    const store = new InMemoryFeatureControlStore();
    const state = { enabled: false, features: { 'text-generation': true } };

    await store.save(state);

    expect(await store.load()).toEqual(state);
  });

  it('a second save() overwrites the previous state rather than merging it', async () => {
    const store = new InMemoryFeatureControlStore();
    await store.save({ enabled: true, features: { a: true, b: false } });

    await store.save({ enabled: false, features: { c: true } });

    expect(await store.load()).toEqual({ enabled: false, features: { c: true } });
  });
});
