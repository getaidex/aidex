import { describe, expect, it, vi } from 'vitest';
import { InMemoryAIFeatureControl } from './InMemoryAIFeatureControl.js';
import { InMemoryFeatureControlStore } from './store/InMemoryFeatureControlStore.js';
import type { FeatureControlStore } from './store/FeatureControlStore.js';

describe('InMemoryAIFeatureControl', () => {
  it('defaults to enabled (installing this package must not break an existing app)', () => {
    const control = new InMemoryAIFeatureControl();
    expect(control.isEnabled()).toBe(true);
    expect(control.getState()).toEqual({ enabled: true, features: {} });
  });

  it('accepts an explicit initial enabled state', () => {
    const control = new InMemoryAIFeatureControl({ enabled: false });
    expect(control.isEnabled()).toBe(false);
  });

  it('setEnabled(false) disables globally, with no feature given', () => {
    const control = new InMemoryAIFeatureControl();
    control.setEnabled(false);
    expect(control.isEnabled()).toBe(false);
  });

  it('setEnabled(false) disables every feature, even ones explicitly enabled', () => {
    const control = new InMemoryAIFeatureControl();
    control.setFeatureEnabled('text-generation', true);
    control.setEnabled(false);
    expect(control.isEnabled('text-generation')).toBe(false);
  });

  it('a feature-level override can disable one feature while global stays enabled', () => {
    const control = new InMemoryAIFeatureControl();
    control.setFeatureEnabled('structured-output', false);
    expect(control.isEnabled('structured-output')).toBe(false);
    expect(control.isEnabled('text-generation')).toBe(true);
    expect(control.isEnabled()).toBe(true);
  });

  it('a feature with no override follows the global flag', () => {
    const control = new InMemoryAIFeatureControl();
    expect(control.isEnabled('unregistered-feature')).toBe(true);
  });

  it('clearFeatureOverride() reverts a feature to following the global flag', () => {
    const control = new InMemoryAIFeatureControl();
    control.setFeatureEnabled('text-generation', false);
    control.clearFeatureOverride('text-generation');
    expect(control.isEnabled('text-generation')).toBe(true);
  });

  it('getState() reflects global state and every feature override', () => {
    const control = new InMemoryAIFeatureControl();
    control.setFeatureEnabled('text-generation', false);
    control.setFeatureEnabled('structured-output', true);

    expect(control.getState()).toEqual({
      enabled: true,
      features: { 'text-generation': false, 'structured-output': true },
    });
  });

  it('getState() never carries provider/secret data — this class has no knowledge of either', () => {
    const control = new InMemoryAIFeatureControl();
    control.setFeatureEnabled('text-generation', false);
    const keys = Object.keys(control.getState());
    expect(keys).toEqual(['enabled', 'features']);
  });

  it('re-enabling globally restores prior feature-level overrides rather than clearing them', () => {
    const control = new InMemoryAIFeatureControl();
    control.setFeatureEnabled('text-generation', false);
    control.setEnabled(false);
    control.setEnabled(true);
    expect(control.isEnabled('text-generation')).toBe(false);
  });

  describe('constructor — store injection (backward compatibility)', () => {
    it('still constructs with zero arguments, exactly as before', () => {
      const control = new InMemoryAIFeatureControl();
      expect(control.isEnabled()).toBe(true);
    });

    it('every existing sync method behaves identically whether or not a store is configured', () => {
      const control = new InMemoryAIFeatureControl({ store: new InMemoryFeatureControlStore() });
      control.setFeatureEnabled('text-generation', false);

      expect(control.isEnabled('text-generation')).toBe(false);
      expect(control.isEnabled()).toBe(true);
    });

    it('combines an explicit initial enabled state with a store, independently', () => {
      const control = new InMemoryAIFeatureControl({ enabled: false, store: new InMemoryFeatureControlStore() });
      expect(control.isEnabled()).toBe(false);
    });
  });

  describe('load()', () => {
    it('is a no-op when no store was configured', async () => {
      const control = new InMemoryAIFeatureControl();
      await expect(control.load()).resolves.toBeUndefined();
      expect(control.isEnabled()).toBe(true);
    });

    it('hydrates enabled + feature overrides from the store, overwriting current in-memory state', async () => {
      const store = new InMemoryFeatureControlStore();
      await store.save({ enabled: false, features: { 'text-generation': true } });
      const control = new InMemoryAIFeatureControl({ store });

      await control.load();

      expect(control.getState()).toEqual({ enabled: false, features: { 'text-generation': true } });
    });

    it('clears a feature override that exists locally but not in the loaded state', async () => {
      const store = new InMemoryFeatureControlStore();
      await store.save({ enabled: true, features: {} });
      const control = new InMemoryAIFeatureControl({ store });
      control.setFeatureEnabled('text-generation', false);

      await control.load();

      expect(control.isEnabled('text-generation')).toBe(true);
    });

    it('propagates a rejection from store.load() rather than swallowing it', async () => {
      const failingStore: FeatureControlStore = {
        load: vi.fn().mockRejectedValue(new Error('store unavailable')),
        save: vi.fn(),
      };
      const control = new InMemoryAIFeatureControl({ store: failingStore });

      await expect(control.load()).rejects.toThrow('store unavailable');
    });
  });

  describe('persist()', () => {
    it('is a no-op when no store was configured', async () => {
      const control = new InMemoryAIFeatureControl();
      await expect(control.persist()).resolves.toBeUndefined();
    });

    it('writes the current state to the configured store', async () => {
      const store = new InMemoryFeatureControlStore();
      const control = new InMemoryAIFeatureControl({ store });
      control.setFeatureEnabled('structured-output', false);
      control.setEnabled(false);

      await control.persist();

      expect(await store.load()).toEqual({ enabled: false, features: { 'structured-output': false } });
    });

    it('propagates a rejection from store.save() rather than swallowing it', async () => {
      const failingStore: FeatureControlStore = {
        load: vi.fn(),
        save: vi.fn().mockRejectedValue(new Error('write failed')),
      };
      const control = new InMemoryAIFeatureControl({ store: failingStore });

      await expect(control.persist()).rejects.toThrow('write failed');
    });
  });

  describe('persistence across instances via a shared store', () => {
    it('a second instance sees state persisted by a first, after load()', async () => {
      const store = new InMemoryFeatureControlStore();
      const controlA = new InMemoryAIFeatureControl({ store });
      controlA.setFeatureEnabled('text-generation', false);
      await controlA.persist();

      const controlB = new InMemoryAIFeatureControl({ store });
      await controlB.load();

      expect(controlB.isEnabled('text-generation')).toBe(false);
    });
  });

  describe('secret safety — store integration', () => {
    it('state round-tripped through a store never carries provider/secret data', async () => {
      const store = new InMemoryFeatureControlStore();
      await store.save({ enabled: true, features: { 'text-generation': true } });
      const control = new InMemoryAIFeatureControl({ store });

      await control.load();

      expect(Object.keys(control.getState())).toEqual(['enabled', 'features']);
    });
  });
});
