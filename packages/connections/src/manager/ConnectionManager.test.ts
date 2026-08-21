import { describe, expect, it, vi } from 'vitest';
import { DuplicateRegistrationError } from '@aidex/core';
import type { Provider } from '@aidex/core';
import { InvalidConnectionConfigError } from '../errors/InvalidConnectionConfigError.js';
import { ConnectionNotFoundError } from '../errors/ConnectionNotFoundError.js';
import { DisabledConnectionError } from '../errors/DisabledConnectionError.js';
import { ProviderFactoryNotFoundError } from '../errors/ProviderFactoryNotFoundError.js';
import type { ConnectionStore } from '../store/ConnectionStore.js';
import { InMemoryConnectionStore } from '../store/InMemoryConnectionStore.js';
import { ConnectionManager } from './ConnectionManager.js';
import type { RegisterConnectionInput } from '../types/RegisterConnectionInput.js';
import type { HealthCheckableProvider, ProviderHealth } from '@aidex/providers';

function makeHealthCheckableProvider(
  name: string,
  checkHealth: HealthCheckableProvider['checkHealth']
): HealthCheckableProvider {
  return { name, async generate(prompt) { return { content: prompt.content }; }, checkHealth };
}

function makeInput(overrides: Partial<RegisterConnectionInput> = {}): RegisterConnectionInput {
  return {
    id: 'conn-1',
    providerType: 'gemini',
    config: { apiKey: 'test-key' },
    ...overrides,
  };
}

function makeStubProvider(name = 'stub'): Provider {
  return {
    name,
    async generate(prompt) {
      return { content: prompt.content };
    },
  };
}

describe('ConnectionManager', () => {
  describe('register()', () => {
    it('registers a connection and returns it without the config field', () => {
      const manager = new ConnectionManager();

      const connection = manager.register(makeInput());

      expect(connection).toEqual({
        id: 'conn-1',
        providerType: 'gemini',
        enabled: true,
        metadata: undefined,
      });
      expect(connection).not.toHaveProperty('config');
    });

    it('defaults enabled to true when not specified', () => {
      const manager = new ConnectionManager();
      const connection = manager.register(makeInput());
      expect(connection.enabled).toBe(true);
    });

    it('respects an explicit enabled: false', () => {
      const manager = new ConnectionManager();
      const connection = manager.register(makeInput({ enabled: false }));
      expect(connection.enabled).toBe(false);
    });

    it('carries metadata through unchanged', () => {
      const manager = new ConnectionManager();
      const connection = manager.register(makeInput({ metadata: { tenant: 'acme' } }));
      expect(connection.metadata).toEqual({ tenant: 'acme' });
    });

    it('throws DuplicateRegistrationError on a second registration under the same id', () => {
      const manager = new ConnectionManager();
      manager.register(makeInput());

      expect(() => manager.register(makeInput())).toThrow(DuplicateRegistrationError);
    });

    it('reuses @aidex/core\'s DuplicateRegistrationError with a descriptive message', () => {
      const manager = new ConnectionManager();
      manager.register(makeInput());

      expect(() => manager.register(makeInput())).toThrow('Connection already registered: "conn-1"');
    });

    it('allows connections with different ids to coexist', () => {
      const manager = new ConnectionManager();
      manager.register(makeInput({ id: 'conn-1' }));
      manager.register(makeInput({ id: 'conn-2' }));

      expect(manager.has('conn-1')).toBe(true);
      expect(manager.has('conn-2')).toBe(true);
    });

    it('throws InvalidConnectionConfigError for an empty string id', () => {
      const manager = new ConnectionManager();
      expect(() => manager.register(makeInput({ id: '' }))).toThrow(InvalidConnectionConfigError);
    });

    it('throws InvalidConnectionConfigError for an empty string providerType', () => {
      const manager = new ConnectionManager();
      expect(() => manager.register(makeInput({ providerType: '' }))).toThrow(InvalidConnectionConfigError);
    });

    it('throws InvalidConnectionConfigError when config is not a plain object (array)', () => {
      const manager = new ConnectionManager();
      expect(() =>
        manager.register(makeInput({ config: [] as unknown as Record<string, unknown> }))
      ).toThrow(InvalidConnectionConfigError);
    });

    it('throws InvalidConnectionConfigError when config is not a plain object (null)', () => {
      const manager = new ConnectionManager();
      expect(() =>
        manager.register(makeInput({ config: null as unknown as Record<string, unknown> }))
      ).toThrow(InvalidConnectionConfigError);
    });

    it('throws InvalidConnectionConfigError when config is a primitive string', () => {
      const manager = new ConnectionManager();
      expect(() =>
        manager.register(makeInput({ config: 'sk-not-an-object' as unknown as Record<string, unknown> }))
      ).toThrow(InvalidConnectionConfigError);
    });

    it('does not register anything when validation fails', () => {
      const manager = new ConnectionManager();
      try {
        manager.register(makeInput({ id: '' }));
      } catch {
        // expected
      }
      expect(manager.list()).toEqual([]);
    });
  });

  describe('get()', () => {
    it('returns the registered connection', () => {
      const manager = new ConnectionManager();
      const registered = manager.register(makeInput());

      expect(manager.get('conn-1')).toEqual(registered);
    });

    it('returns undefined for a missing connection rather than throwing', () => {
      expect(new ConnectionManager().get('missing')).toBeUndefined();
    });
  });

  describe('has()', () => {
    it('returns false for an id that was never registered', () => {
      expect(new ConnectionManager().has('missing')).toBe(false);
    });

    it('returns true for a registered id', () => {
      const manager = new ConnectionManager();
      manager.register(makeInput());
      expect(manager.has('conn-1')).toBe(true);
    });
  });

  describe('list()', () => {
    it('returns an empty list when nothing is registered', () => {
      expect(new ConnectionManager().list()).toEqual([]);
    });

    it('returns every registered connection', () => {
      const manager = new ConnectionManager();
      const a = manager.register(makeInput({ id: 'conn-a' }));
      const b = manager.register(makeInput({ id: 'conn-b' }));

      expect(manager.list()).toEqual([a, b]);
    });
  });

  describe('update()', () => {
    it('updates config and returns the connection unchanged otherwise', () => {
      const manager = new ConnectionManager();
      manager.register(makeInput());

      const updated = manager.update('conn-1', { config: { apiKey: 'new-key' } });

      expect(updated).toEqual({ id: 'conn-1', providerType: 'gemini', enabled: true, metadata: undefined });
    });

    it('updates enabled', () => {
      const manager = new ConnectionManager();
      manager.register(makeInput());

      const updated = manager.update('conn-1', { enabled: false });

      expect(updated.enabled).toBe(false);
    });

    it('updates metadata', () => {
      const manager = new ConnectionManager();
      manager.register(makeInput());

      const updated = manager.update('conn-1', { metadata: { tenant: 'acme' } });

      expect(updated.metadata).toEqual({ tenant: 'acme' });
    });

    it('updates multiple fields at once', () => {
      const manager = new ConnectionManager();
      manager.register(makeInput());

      const updated = manager.update('conn-1', { enabled: false, metadata: { tenant: 'acme' } });

      expect(updated).toMatchObject({ enabled: false, metadata: { tenant: 'acme' } });
    });

    it('leaves unspecified fields unchanged', () => {
      const manager = new ConnectionManager();
      manager.register(makeInput({ metadata: { tenant: 'acme' } }));

      const updated = manager.update('conn-1', { enabled: false });

      expect(updated.metadata).toEqual({ tenant: 'acme' });
    });

    it('does not change id or providerType (not part of the update shape)', () => {
      const manager = new ConnectionManager();
      manager.register(makeInput());

      const updated = manager.update('conn-1', { enabled: false });

      expect(updated.id).toBe('conn-1');
      expect(updated.providerType).toBe('gemini');
    });

    it('throws ConnectionNotFoundError for a missing connection', () => {
      const manager = new ConnectionManager();
      expect(() => manager.update('missing', { enabled: false })).toThrow(ConnectionNotFoundError);
    });

    it('throws InvalidConnectionConfigError when the new config is not a plain object', () => {
      const manager = new ConnectionManager();
      manager.register(makeInput());

      expect(() =>
        manager.update('conn-1', { config: 'not-an-object' as unknown as Record<string, unknown> })
      ).toThrow(InvalidConnectionConfigError);
    });
  });

  describe('remove()', () => {
    it('removes a registered connection and returns true', () => {
      const manager = new ConnectionManager();
      manager.register(makeInput());

      expect(manager.remove('conn-1')).toBe(true);
      expect(manager.has('conn-1')).toBe(false);
    });

    it('returns false for an id that was never registered', () => {
      expect(new ConnectionManager().remove('missing')).toBe(false);
    });

    it('allows re-registering the same id after removing it', () => {
      const manager = new ConnectionManager();
      manager.register(makeInput({ config: { apiKey: 'first' } }));
      manager.remove('conn-1');
      const second = manager.register(makeInput({ config: { apiKey: 'second' } }));

      expect(manager.get('conn-1')).toEqual(second);
    });
  });

  describe('enable() / disable()', () => {
    it('disable() sets enabled to false', () => {
      const manager = new ConnectionManager();
      manager.register(makeInput());

      const disabled = manager.disable('conn-1');

      expect(disabled.enabled).toBe(false);
      expect(manager.get('conn-1')?.enabled).toBe(false);
    });

    it('enable() sets enabled to true', () => {
      const manager = new ConnectionManager();
      manager.register(makeInput({ enabled: false }));

      const enabled = manager.enable('conn-1');

      expect(enabled.enabled).toBe(true);
    });

    it('disable() throws ConnectionNotFoundError for a missing connection', () => {
      const manager = new ConnectionManager();
      expect(() => manager.disable('missing')).toThrow(ConnectionNotFoundError);
    });

    it('enable() throws ConnectionNotFoundError for a missing connection', () => {
      const manager = new ConnectionManager();
      expect(() => manager.enable('missing')).toThrow(ConnectionNotFoundError);
    });
  });

  describe('resolve()', () => {
    it('calls the registered factory for the connection\'s providerType with its stored config', () => {
      const manager = new ConnectionManager();
      manager.register(makeInput({ config: { apiKey: 'secret-value', model: 'x' } }));
      let seenConfig: unknown;
      manager.registerProviderFactory('gemini', (config) => {
        seenConfig = config;
        return makeStubProvider('resolved');
      });

      const provider = manager.resolve('conn-1');

      expect(seenConfig).toEqual({ apiKey: 'secret-value', model: 'x' });
      expect(provider.name).toBe('resolved');
    });

    it('throws ConnectionNotFoundError for a missing connection', () => {
      const manager = new ConnectionManager();
      expect(() => manager.resolve('missing')).toThrow(ConnectionNotFoundError);
    });

    it('throws DisabledConnectionError for a disabled connection, even with a factory registered', () => {
      const manager = new ConnectionManager();
      manager.register(makeInput({ enabled: false }));
      manager.registerProviderFactory('gemini', () => makeStubProvider());

      expect(() => manager.resolve('conn-1')).toThrow(DisabledConnectionError);
    });

    it('throws ProviderFactoryNotFoundError when no factory is registered for the providerType', () => {
      const manager = new ConnectionManager();
      manager.register(makeInput());

      expect(() => manager.resolve('conn-1')).toThrow(ProviderFactoryNotFoundError);
    });

    it('throws DisabledConnectionError (not ProviderFactoryNotFoundError) for a disabled connection with no factory registered', () => {
      const manager = new ConnectionManager();
      manager.register(makeInput({ enabled: false }));
      // Deliberately no registerProviderFactory() call — this is the combined
      // case that actually pins resolve()'s check order: disabled must be
      // reported before factory-not-found, even when both conditions apply.

      expect(() => manager.resolve('conn-1')).toThrow(DisabledConnectionError);
    });

    it('uses the correct factory when multiple providerTypes are registered', () => {
      const manager = new ConnectionManager();
      manager.register(makeInput({ id: 'conn-gemini', providerType: 'gemini' }));
      manager.register(makeInput({ id: 'conn-stub', providerType: 'stub' }));
      manager.registerProviderFactory('gemini', () => makeStubProvider('gemini-instance'));
      manager.registerProviderFactory('stub', () => makeStubProvider('stub-instance'));

      expect(manager.resolve('conn-gemini').name).toBe('gemini-instance');
      expect(manager.resolve('conn-stub').name).toBe('stub-instance');
    });
  });

  describe('resolve() — executionId propagation', () => {
    it('attaches options.executionId to ConnectionNotFoundError', () => {
      const manager = new ConnectionManager();
      let thrown: unknown;
      try {
        manager.resolve('missing', { executionId: 'exec-1' });
      } catch (error) {
        thrown = error;
      }
      expect(thrown).toBeInstanceOf(ConnectionNotFoundError);
      expect(thrown).toMatchObject({ executionId: 'exec-1' });
    });

    it('attaches options.executionId to DisabledConnectionError', () => {
      const manager = new ConnectionManager();
      manager.register(makeInput({ enabled: false }));
      let thrown: unknown;
      try {
        manager.resolve('conn-1', { executionId: 'exec-2' });
      } catch (error) {
        thrown = error;
      }
      expect(thrown).toBeInstanceOf(DisabledConnectionError);
      expect(thrown).toMatchObject({ executionId: 'exec-2' });
    });

    it('attaches options.executionId to ProviderFactoryNotFoundError', () => {
      const manager = new ConnectionManager();
      manager.register(makeInput());
      let thrown: unknown;
      try {
        manager.resolve('conn-1', { executionId: 'exec-3' });
      } catch (error) {
        thrown = error;
      }
      expect(thrown).toBeInstanceOf(ProviderFactoryNotFoundError);
      expect(thrown).toMatchObject({ executionId: 'exec-3' });
    });

    it('does not require executionId — resolve() works with no options at all', () => {
      const manager = new ConnectionManager();
      manager.register(makeInput());
      manager.registerProviderFactory('gemini', () => makeStubProvider());

      expect(() => manager.resolve('conn-1')).not.toThrow();
    });
  });

  describe('registerProviderFactory()', () => {
    it('replaces a previously registered factory for the same providerType', () => {
      const manager = new ConnectionManager();
      manager.register(makeInput());
      manager.registerProviderFactory('gemini', () => makeStubProvider('first'));
      manager.registerProviderFactory('gemini', () => makeStubProvider('second'));

      expect(manager.resolve('conn-1').name).toBe('second');
    });
  });

  describe('secret safety', () => {
    const SECRET = 'sk-super-secret-do-not-leak-1234567890';

    it('get() never includes config, and its serialized form never contains the secret', () => {
      const manager = new ConnectionManager();
      manager.register(makeInput({ config: { apiKey: SECRET } }));

      const connection = manager.get('conn-1')!;

      expect(connection).not.toHaveProperty('config');
      expect(Object.keys(connection)).not.toContain('config');
      expect(JSON.stringify(connection)).not.toContain(SECRET);
    });

    it('list() never includes config, and its serialized form never contains the secret', () => {
      const manager = new ConnectionManager();
      manager.register(makeInput({ config: { apiKey: SECRET } }));

      const list = manager.list();

      expect(list[0]).not.toHaveProperty('config');
      expect(JSON.stringify(list)).not.toContain(SECRET);
    });

    it('register()\'s return value never contains the secret', () => {
      const manager = new ConnectionManager();
      const connection = manager.register(makeInput({ config: { apiKey: SECRET } }));

      expect(JSON.stringify(connection)).not.toContain(SECRET);
    });

    it('update()\'s return value never contains the secret, even when updating config', () => {
      const manager = new ConnectionManager();
      manager.register(makeInput());
      const updated = manager.update('conn-1', { config: { apiKey: SECRET } });

      expect(JSON.stringify(updated)).not.toContain(SECRET);
    });

    it('DuplicateRegistrationError thrown by register() never contains the secret', () => {
      const manager = new ConnectionManager();
      manager.register(makeInput({ config: { apiKey: SECRET } }));

      let thrown: unknown;
      try {
        manager.register(makeInput({ config: { apiKey: SECRET } }));
      } catch (error) {
        thrown = error;
      }

      expect(JSON.stringify(thrown)).not.toContain(SECRET);
      expect((thrown as Error).message).not.toContain(SECRET);
    });

    it('InvalidConnectionConfigError thrown by register() never contains the secret value', () => {
      const manager = new ConnectionManager();

      let thrown: unknown;
      try {
        manager.register(
          makeInput({ config: SECRET as unknown as Record<string, unknown> })
        );
      } catch (error) {
        thrown = error;
      }

      expect(JSON.stringify(thrown)).not.toContain(SECRET);
      expect((thrown as Error).message).not.toContain(SECRET);
    });

    it('DisabledConnectionError thrown by resolve() never contains the secret', () => {
      const manager = new ConnectionManager();
      manager.register(makeInput({ config: { apiKey: SECRET }, enabled: false }));

      let thrown: unknown;
      try {
        manager.resolve('conn-1');
      } catch (error) {
        thrown = error;
      }

      expect(JSON.stringify(thrown)).not.toContain(SECRET);
    });

    it('ProviderFactoryNotFoundError thrown by resolve() never contains the secret', () => {
      const manager = new ConnectionManager();
      manager.register(makeInput({ config: { apiKey: SECRET } }));

      let thrown: unknown;
      try {
        manager.resolve('conn-1');
      } catch (error) {
        thrown = error;
      }

      expect(JSON.stringify(thrown)).not.toContain(SECRET);
    });

    it('never exposes the secret through console.log/util.inspect on the manager itself', async () => {
      const { inspect } = await import('node:util');
      const manager = new ConnectionManager();
      manager.register(makeInput({ config: { apiKey: SECRET } }));

      expect(inspect(manager)).not.toContain(SECRET);
    });

    it('the secret only ever reaches the registered ProviderFactory, nothing else', () => {
      const manager = new ConnectionManager();
      manager.register(makeInput({ config: { apiKey: SECRET } }));
      let factorySawSecret = false;
      manager.registerProviderFactory('gemini', (config) => {
        factorySawSecret = config.apiKey === SECRET;
        return makeStubProvider();
      });

      manager.resolve('conn-1');

      expect(factorySawSecret).toBe(true);
    });
  });

  describe('constructor — store injection (backward compatibility)', () => {
    it('still constructs with zero arguments, exactly as before', () => {
      const manager = new ConnectionManager();
      expect(manager.list()).toEqual([]);
    });

    it('constructs with an empty config object', () => {
      const manager = new ConnectionManager({});
      expect(manager.list()).toEqual([]);
    });

    it('every existing sync method behaves identically whether or not a store is configured', () => {
      const manager = new ConnectionManager({ store: new InMemoryConnectionStore() });
      const connection = manager.register(makeInput());

      expect(connection).toEqual({ id: 'conn-1', providerType: 'gemini', enabled: true, metadata: undefined });
      expect(manager.get('conn-1')).toEqual(connection);
      expect(manager.has('conn-1')).toBe(true);
    });
  });

  describe('load()', () => {
    it('is a no-op when no store was configured', async () => {
      const manager = new ConnectionManager();
      await expect(manager.load()).resolves.toBeUndefined();
      expect(manager.list()).toEqual([]);
    });

    it('hydrates in-memory state from every record the store has', async () => {
      const store = new InMemoryConnectionStore();
      await store.save({ id: 'conn-1', providerType: 'gemini', config: { apiKey: 'k' }, enabled: true });
      const manager = new ConnectionManager({ store });

      await manager.load();

      expect(manager.get('conn-1')).toEqual({
        id: 'conn-1',
        providerType: 'gemini',
        enabled: true,
        metadata: undefined,
      });
    });

    it('resolve() works against a connection that only came from load(), never register()', async () => {
      const store = new InMemoryConnectionStore();
      await store.save({ id: 'conn-1', providerType: 'gemini', config: { apiKey: 'k' }, enabled: true });
      const manager = new ConnectionManager({ store });
      manager.registerProviderFactory('gemini', () => makeStubProvider('from-store'));

      await manager.load();

      expect(manager.resolve('conn-1').name).toBe('from-store');
    });

    it('overwrites an existing in-memory entry with the same id rather than throwing', async () => {
      const store = new InMemoryConnectionStore();
      await store.save({ id: 'conn-1', providerType: 'openai', config: {}, enabled: false });
      const manager = new ConnectionManager({ store });
      manager.register(makeInput({ providerType: 'gemini', enabled: true }));

      await manager.load();

      expect(manager.get('conn-1')).toMatchObject({ providerType: 'openai', enabled: false });
    });

    it('carries metadata through from the store', async () => {
      const store = new InMemoryConnectionStore();
      await store.save({
        id: 'conn-1',
        providerType: 'gemini',
        config: {},
        enabled: true,
        metadata: { tenant: 'acme' },
      });
      const manager = new ConnectionManager({ store });

      await manager.load();

      expect(manager.get('conn-1')?.metadata).toEqual({ tenant: 'acme' });
    });

    it('propagates a rejection from store.list() rather than swallowing it', async () => {
      const failingStore: ConnectionStore = {
        get: vi.fn(),
        list: vi.fn().mockRejectedValue(new Error('store unavailable')),
        save: vi.fn(),
        remove: vi.fn(),
      };
      const manager = new ConnectionManager({ store: failingStore });

      await expect(manager.load()).rejects.toThrow('store unavailable');
    });
  });

  describe('persist()', () => {
    it('is a no-op when no store was configured, but still validates the id exists', async () => {
      const manager = new ConnectionManager();
      manager.register(makeInput());

      await expect(manager.persist('conn-1')).resolves.toBeUndefined();
    });

    it('throws ConnectionNotFoundError for an unregistered id, regardless of whether a store is configured', async () => {
      const manager = new ConnectionManager();
      await expect(manager.persist('missing')).rejects.toBeInstanceOf(ConnectionNotFoundError);

      const withStore = new ConnectionManager({ store: new InMemoryConnectionStore() });
      await expect(withStore.persist('missing')).rejects.toBeInstanceOf(ConnectionNotFoundError);
    });

    it('writes the current in-memory record (including config) to the configured store', async () => {
      const store = new InMemoryConnectionStore();
      const manager = new ConnectionManager({ store });
      manager.register(makeInput({ config: { apiKey: 'k' } }));

      await manager.persist('conn-1');

      expect(await store.get('conn-1')).toEqual({
        id: 'conn-1',
        providerType: 'gemini',
        config: { apiKey: 'k' },
        enabled: true,
        metadata: undefined,
      });
    });

    it('persists the latest state after an update(), not the original registration', async () => {
      const store = new InMemoryConnectionStore();
      const manager = new ConnectionManager({ store });
      manager.register(makeInput());
      manager.update('conn-1', { enabled: false, config: { apiKey: 'rotated' } });

      await manager.persist('conn-1');

      expect(await store.get('conn-1')).toMatchObject({ enabled: false, config: { apiKey: 'rotated' } });
    });

    it('propagates a rejection from store.save() rather than swallowing it', async () => {
      const failingStore: ConnectionStore = {
        get: vi.fn(),
        list: vi.fn(),
        save: vi.fn().mockRejectedValue(new Error('write failed')),
        remove: vi.fn(),
      };
      const manager = new ConnectionManager({ store: failingStore });
      manager.register(makeInput());

      await expect(manager.persist('conn-1')).rejects.toThrow('write failed');
    });
  });

  describe('persistRemoval()', () => {
    it('resolves to false when no store was configured', async () => {
      const manager = new ConnectionManager();
      expect(await manager.persistRemoval('conn-1')).toBe(false);
    });

    it('forwards to store.remove() and returns its result', async () => {
      const store = new InMemoryConnectionStore();
      await store.save({ id: 'conn-1', providerType: 'gemini', config: {}, enabled: true });
      const manager = new ConnectionManager({ store });

      expect(await manager.persistRemoval('conn-1')).toBe(true);
      expect(await store.get('conn-1')).toBeUndefined();
    });

    it('returns false when the store never had the record', async () => {
      const manager = new ConnectionManager({ store: new InMemoryConnectionStore() });
      expect(await manager.persistRemoval('missing')).toBe(false);
    });

    it('does not require the id to still be registered in memory (pairs with the sync remove())', async () => {
      const store = new InMemoryConnectionStore();
      await store.save({ id: 'conn-1', providerType: 'gemini', config: {}, enabled: true });
      const manager = new ConnectionManager({ store });
      manager.register(makeInput());
      manager.remove('conn-1');

      expect(await manager.persistRemoval('conn-1')).toBe(true);
    });

    it('propagates a rejection from store.remove() rather than swallowing it', async () => {
      const failingStore: ConnectionStore = {
        get: vi.fn(),
        list: vi.fn(),
        save: vi.fn(),
        remove: vi.fn().mockRejectedValue(new Error('delete failed')),
      };
      const manager = new ConnectionManager({ store: failingStore });

      await expect(manager.persistRemoval('conn-1')).rejects.toThrow('delete failed');
    });
  });

  describe('persistence across manager instances via a shared store', () => {
    it('a second manager instance sees connections registered+persisted by a first, after load()', async () => {
      const store = new InMemoryConnectionStore();
      const managerA = new ConnectionManager({ store });
      managerA.register(makeInput({ config: { apiKey: 'k' } }));
      await managerA.persist('conn-1');

      const managerB = new ConnectionManager({ store });
      await managerB.load();

      expect(managerB.get('conn-1')).toEqual({
        id: 'conn-1',
        providerType: 'gemini',
        enabled: true,
        metadata: undefined,
      });
      managerB.registerProviderFactory('gemini', () => makeStubProvider('via-b'));
      expect(managerB.resolve('conn-1').name).toBe('via-b');
    });

    it('a removal persisted by one manager is reflected when another loads afterward', async () => {
      const store = new InMemoryConnectionStore();
      const managerA = new ConnectionManager({ store });
      managerA.register(makeInput());
      await managerA.persist('conn-1');
      await managerA.persistRemoval('conn-1');

      const managerB = new ConnectionManager({ store });
      await managerB.load();

      expect(managerB.has('conn-1')).toBe(false);
    });
  });

  describe('secret safety — store integration', () => {
    it('a record round-tripped through save()/get() on the store never surfaces through Connection-returning methods', async () => {
      const SECRET = 'sk-store-secret-1234567890';
      const store = new InMemoryConnectionStore();
      await store.save({ id: 'conn-1', providerType: 'gemini', config: { apiKey: SECRET }, enabled: true });
      const manager = new ConnectionManager({ store });

      await manager.load();

      expect(manager.get('conn-1')).not.toHaveProperty('config');
      expect(JSON.stringify(manager.list())).not.toContain(SECRET);
    });
  });

  describe('checkHealth()', () => {
    const HEALTHY: ProviderHealth = { state: 'healthy', checkedAt: '2026-08-21T00:00:00.000Z' };

    it('throws ConnectionNotFoundError for an unregistered id', async () => {
      const manager = new ConnectionManager();
      await expect(manager.checkHealth('missing')).rejects.toBeInstanceOf(ConnectionNotFoundError);
    });

    it('attaches options.executionId to ConnectionNotFoundError, matching resolve()\'s convention', async () => {
      const manager = new ConnectionManager();
      await expect(manager.checkHealth('missing', { executionId: 'exec-1' })).rejects.toMatchObject({
        executionId: 'exec-1',
      });
    });

    it('throws ProviderFactoryNotFoundError when no factory is registered for the providerType', async () => {
      const manager = new ConnectionManager();
      manager.register(makeInput());
      await expect(manager.checkHealth('conn-1')).rejects.toBeInstanceOf(ProviderFactoryNotFoundError);
    });

    it('reports supported: false for a provider that does not implement HealthCheckableProvider', async () => {
      const manager = new ConnectionManager();
      manager.register(makeInput());
      manager.registerProviderFactory('gemini', () => makeStubProvider());

      const result = await manager.checkHealth('conn-1');

      expect(result).toMatchObject({ supported: false });
      if (!result.supported) {
        expect(result.reason).toContain('does not implement HealthCheckableProvider');
      }
    });

    it('reports supported: true with the provider\'s healthy result for a health-capable provider', async () => {
      const manager = new ConnectionManager();
      manager.register(makeInput());
      manager.registerProviderFactory('gemini', () =>
        makeHealthCheckableProvider('gemini', async () => HEALTHY)
      );

      const result = await manager.checkHealth('conn-1');

      expect(result).toEqual({ supported: true, health: HEALTHY });
    });

    it('reports supported: true with an unhealthy/error state exactly as the provider returned it', async () => {
      const unavailable: ProviderHealth = {
        state: 'unavailable',
        detail: 'vendor 503',
        checkedAt: '2026-08-21T00:00:01.000Z',
      };
      const manager = new ConnectionManager();
      manager.register(makeInput());
      manager.registerProviderFactory('gemini', () =>
        makeHealthCheckableProvider('gemini', async () => unavailable)
      );

      const result = await manager.checkHealth('conn-1');

      expect(result).toEqual({ supported: true, health: unavailable });
    });

    it('works for a disabled connection — testing a connection is independent of its enabled flag', async () => {
      const manager = new ConnectionManager();
      manager.register(makeInput({ enabled: false }));
      manager.registerProviderFactory('gemini', () =>
        makeHealthCheckableProvider('gemini', async () => HEALTHY)
      );

      await expect(manager.checkHealth('conn-1')).resolves.toEqual({ supported: true, health: HEALTHY });
    });

    it('propagates a rejection from checkHealth() (e.g. cancellation) rather than converting it to a result', async () => {
      const boom = new Error('cancelled');
      const manager = new ConnectionManager();
      manager.register(makeInput());
      manager.registerProviderFactory('gemini', () =>
        makeHealthCheckableProvider('gemini', async () => {
          throw boom;
        })
      );

      await expect(manager.checkHealth('conn-1')).rejects.toBe(boom);
    });

    it('forwards an AbortSignal through to the provider\'s checkHealth()', async () => {
      const controller = new AbortController();
      let seenSignal: AbortSignal | undefined;
      const manager = new ConnectionManager();
      manager.register(makeInput());
      manager.registerProviderFactory('gemini', () =>
        makeHealthCheckableProvider('gemini', async (options) => {
          seenSignal = options?.signal;
          return HEALTHY;
        })
      );

      await manager.checkHealth('conn-1', { signal: controller.signal });

      expect(seenSignal).toBe(controller.signal);
    });

    it('never exposes the connection config/secret in the returned result', async () => {
      const SECRET = 'sk-health-check-secret-1234567890';
      const manager = new ConnectionManager();
      manager.register(makeInput({ config: { apiKey: SECRET } }));
      manager.registerProviderFactory('gemini', () =>
        makeHealthCheckableProvider('gemini', async () => HEALTHY)
      );

      const result = await manager.checkHealth('conn-1');

      expect(JSON.stringify(result)).not.toContain(SECRET);
    });

    it('does not mutate the connection\'s enabled state', async () => {
      const manager = new ConnectionManager();
      manager.register(makeInput({ enabled: true }));
      manager.registerProviderFactory('gemini', () =>
        makeHealthCheckableProvider('gemini', async () => ({
          state: 'unavailable' as const,
          checkedAt: '2026-08-21T00:00:00.000Z',
        }))
      );

      await manager.checkHealth('conn-1');

      expect(manager.get('conn-1')?.enabled).toBe(true);
    });

    it('does not persist anything, even when a store is configured', async () => {
      const store = new InMemoryConnectionStore();
      const manager = new ConnectionManager({ store });
      manager.register(makeInput());
      manager.registerProviderFactory('gemini', () =>
        makeHealthCheckableProvider('gemini', async () => HEALTHY)
      );

      await manager.checkHealth('conn-1');

      expect(await store.list()).toEqual([]);
    });

    it('coexists with every existing sync method, which remain unaffected by health-check support', () => {
      const manager = new ConnectionManager();
      const connection = manager.register(makeInput());
      expect(connection).toEqual({ id: 'conn-1', providerType: 'gemini', enabled: true, metadata: undefined });
      expect(manager.list()).toEqual([connection]);
    });
  });
});
