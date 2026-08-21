import { DuplicateRegistrationError } from '@aidex/core';
import { describe, expect, it } from 'vitest';
import type { ModelCatalogEntry } from '../types/ModelCatalogEntry.js';
import { ModelCatalog } from './ModelCatalog.js';

function makeEntry(overrides: Partial<ModelCatalogEntry> = {}): ModelCatalogEntry {
  return {
    providerType: 'gemini',
    modelId: 'gemini-2.0-flash',
    modalities: {
      text: { supported: true },
      image: { supported: true, mimeTypes: ['image/png'] },
      file: { supported: true, mimeTypes: ['application/pdf'] },
    },
    structuredOutput: true,
    toolCalling: false,
    streaming: false,
    contextWindowTokens: 1_000_000,
    lifecycle: { status: 'active' },
    ...overrides,
  };
}

describe('ModelCatalog', () => {
  describe('empty by default', () => {
    it('starts with no registered entries', () => {
      const catalog = new ModelCatalog();
      expect(catalog.list()).toEqual([]);
    });

    it('ships no hardcoded vendor/model data — a fresh instance knows nothing about Gemini/OpenAI/Claude', () => {
      const catalog = new ModelCatalog();
      expect(catalog.has('gemini', 'gemini-2.0-flash')).toBe(false);
      expect(catalog.has('openai', 'gpt-5-nano')).toBe(false);
      expect(catalog.has('claude', 'claude-haiku-4-5-20251001')).toBe(false);
    });
  });

  describe('register() / has() / find()', () => {
    it('makes a registered entry findable by providerType + modelId', () => {
      const catalog = new ModelCatalog();
      const entry = makeEntry();

      catalog.register(entry);

      expect(catalog.has('gemini', 'gemini-2.0-flash')).toBe(true);
      expect(catalog.find('gemini', 'gemini-2.0-flash')).toEqual(entry);
    });

    it('returns false/undefined for an unregistered providerType + modelId pair', () => {
      const catalog = new ModelCatalog();
      expect(catalog.has('gemini', 'nope')).toBe(false);
      expect(catalog.find('gemini', 'nope')).toBeUndefined();
    });

    it('keeps the same modelId distinct across different providerTypes', () => {
      const catalog = new ModelCatalog();
      catalog.register(makeEntry({ providerType: 'gemini', modelId: 'shared-id' }));
      catalog.register(makeEntry({ providerType: 'openai', modelId: 'shared-id' }));

      expect(catalog.find('gemini', 'shared-id')?.providerType).toBe('gemini');
      expect(catalog.find('openai', 'shared-id')?.providerType).toBe('openai');
    });

    it('throws DuplicateRegistrationError when the same providerType + modelId is registered twice', () => {
      const catalog = new ModelCatalog();
      catalog.register(makeEntry());

      expect(() => catalog.register(makeEntry({ contextWindowTokens: 2 }))).toThrow(
        DuplicateRegistrationError
      );
    });

    it('throws DuplicateRegistrationError when a new alias collides with an existing canonical modelId under the same providerType', () => {
      const catalog = new ModelCatalog();
      catalog.register(makeEntry({ modelId: 'gemini-2.0-flash-001' }));

      expect(() =>
        catalog.register(
          makeEntry({ modelId: 'gemini-2.0-flash-latest', aliases: ['gemini-2.0-flash-001'] })
        )
      ).toThrow(DuplicateRegistrationError);
    });

    it('throws DuplicateRegistrationError when a new alias collides with an existing alias under the same providerType', () => {
      const catalog = new ModelCatalog();
      catalog.register(makeEntry({ modelId: 'a', aliases: ['shared-alias'] }));

      expect(() => catalog.register(makeEntry({ modelId: 'b', aliases: ['shared-alias'] }))).toThrow(
        DuplicateRegistrationError
      );
    });

    it('does not throw when the same alias string is reused under a different providerType', () => {
      const catalog = new ModelCatalog();
      catalog.register(makeEntry({ providerType: 'gemini', modelId: 'a', aliases: ['latest'] }));

      expect(() =>
        catalog.register(makeEntry({ providerType: 'openai', modelId: 'b', aliases: ['latest'] }))
      ).not.toThrow();
    });
  });

  describe('aliases', () => {
    it('resolves has()/find() through a registered alias', () => {
      const catalog = new ModelCatalog();
      const entry = makeEntry({ modelId: 'gemini-2.0-flash-001', aliases: ['gemini-2.0-flash'] });
      catalog.register(entry);

      expect(catalog.has('gemini', 'gemini-2.0-flash')).toBe(true);
      expect(catalog.find('gemini', 'gemini-2.0-flash')).toEqual(entry);
    });

    it('leaves aliases undefined-safe when none are registered', () => {
      const catalog = new ModelCatalog();
      catalog.register(makeEntry({ modelId: 'no-aliases' }));

      expect(catalog.find('gemini', 'no-aliases')?.aliases).toBeUndefined();
    });
  });

  describe('list()', () => {
    it('returns every registered entry when called with no filter', () => {
      const catalog = new ModelCatalog();
      catalog.register(makeEntry({ modelId: 'a' }));
      catalog.register(makeEntry({ modelId: 'b' }));

      expect(catalog.list().map((e) => e.modelId).sort()).toEqual(['a', 'b']);
    });

    it('returns a snapshot unaffected by later registrations', () => {
      const catalog = new ModelCatalog();
      catalog.register(makeEntry({ modelId: 'a' }));

      const snapshot = catalog.list();
      catalog.register(makeEntry({ modelId: 'b' }));

      expect(snapshot).toHaveLength(1);
    });
  });

  describe('list() — capability filtering', () => {
    it('filters by providerType', () => {
      const catalog = new ModelCatalog();
      catalog.register(makeEntry({ providerType: 'gemini', modelId: 'a' }));
      catalog.register(makeEntry({ providerType: 'openai', modelId: 'b' }));

      expect(catalog.list({ providerType: 'openai' }).map((e) => e.modelId)).toEqual(['b']);
    });

    it('filters by a single required modality', () => {
      const catalog = new ModelCatalog();
      catalog.register(
        makeEntry({ modelId: 'text-only', modalities: { text: { supported: true } } })
      );
      catalog.register(makeEntry({ modelId: 'vision', modalities: { text: { supported: true }, image: { supported: true } } }));

      expect(catalog.list({ modalities: ['image'] }).map((e) => e.modelId)).toEqual(['vision']);
    });

    it('finds models capable of image + PDF + tool calling + structured output, without the caller naming a vendor', () => {
      const catalog = new ModelCatalog();
      catalog.register(
        makeEntry({
          providerType: 'gemini',
          modelId: 'text-only',
          modalities: { text: { supported: true } },
          toolCalling: false,
          structuredOutput: true,
        })
      );
      catalog.register(
        makeEntry({
          providerType: 'openai',
          modelId: 'full-multimodal',
          modalities: {
            text: { supported: true },
            image: { supported: true },
            file: { supported: true },
          },
          toolCalling: true,
          structuredOutput: true,
        })
      );
      catalog.register(
        makeEntry({
          providerType: 'claude',
          modelId: 'vision-no-tools',
          modalities: { text: { supported: true }, image: { supported: true }, file: { supported: true } },
          toolCalling: false,
          structuredOutput: true,
        })
      );

      const results = catalog.list({
        modalities: ['image', 'file'],
        toolCalling: true,
        structuredOutput: true,
      });

      expect(results).toHaveLength(1);
      expect(results[0]?.providerType).toBe('openai');
      expect(results[0]?.modelId).toBe('full-multimodal');
    });

    it('excludes an entry that declares a modality as unsupported', () => {
      const catalog = new ModelCatalog();
      catalog.register(
        makeEntry({ modelId: 'no-image', modalities: { text: { supported: true }, image: { supported: false } } })
      );

      expect(catalog.list({ modalities: ['image'] })).toEqual([]);
    });

    it('filters by streaming capability', () => {
      const catalog = new ModelCatalog();
      catalog.register(makeEntry({ modelId: 'a', streaming: true }));
      catalog.register(makeEntry({ modelId: 'b', streaming: false }));

      expect(catalog.list({ streaming: true }).map((e) => e.modelId)).toEqual(['a']);
    });
  });

  describe('list() — status filtering', () => {
    it('filters by lifecycle status', () => {
      const catalog = new ModelCatalog();
      catalog.register(makeEntry({ modelId: 'a', lifecycle: { status: 'active' } }));
      catalog.register(makeEntry({ modelId: 'b', lifecycle: { status: 'deprecated' } }));
      catalog.register(makeEntry({ modelId: 'c', lifecycle: { status: 'preview' } }));

      expect(catalog.list({ status: 'active' }).map((e) => e.modelId)).toEqual(['a']);
    });
  });

  describe('remove()', () => {
    it('removes a registered entry and reports success', () => {
      const catalog = new ModelCatalog();
      catalog.register(makeEntry());

      expect(catalog.remove('gemini', 'gemini-2.0-flash')).toBe(true);
      expect(catalog.has('gemini', 'gemini-2.0-flash')).toBe(false);
    });

    it('returns false for an entry that was never registered', () => {
      const catalog = new ModelCatalog();
      expect(catalog.remove('gemini', 'nope')).toBe(false);
    });

    it('also removes the entry aliases resolve to, so they stop resolving', () => {
      const catalog = new ModelCatalog();
      catalog.register(makeEntry({ modelId: 'gemini-2.0-flash-001', aliases: ['latest'] }));

      catalog.remove('gemini', 'gemini-2.0-flash-001');

      expect(catalog.has('gemini', 'latest')).toBe(false);
    });

    it('frees the removed key for re-registration', () => {
      const catalog = new ModelCatalog();
      catalog.register(makeEntry());
      catalog.remove('gemini', 'gemini-2.0-flash');

      expect(() => catalog.register(makeEntry())).not.toThrow();
    });
  });

  describe('secret safety', () => {
    it('has no field on a fully-populated entry whose name suggests a credential', () => {
      const entry = makeEntry({
        pricing: { inputPricePerMillion: 1, outputPricePerMillion: 2 },
        latencyHintMs: 500,
        lastVerifiedAt: '2026-08-21T00:00:00.000Z',
        metadata: { family: 'gemini-2.0' },
        aliases: ['latest'],
      });

      // Deliberately word-boundary-anchored: contextWindowTokens is a
      // legitimate token *count* field, not a credential-shaped name.
      const suspicious = /\b(apikey|secret|password|credential|accesstoken|authtoken|clientsecret)\b/i;
      for (const key of Object.keys(entry)) {
        expect(key.toLowerCase()).not.toMatch(suspicious);
      }
    });
  });
});
