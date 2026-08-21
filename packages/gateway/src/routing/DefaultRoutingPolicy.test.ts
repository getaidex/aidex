import { ModelCatalog } from '@aidex/catalog';
import type { ModelCatalogEntry } from '@aidex/catalog';
import { describe, expect, it } from 'vitest';
import { DefaultRoutingPolicy } from './DefaultRoutingPolicy.js';

function makeEntry(overrides: Partial<ModelCatalogEntry> = {}): ModelCatalogEntry {
  return {
    providerType: 'gemini',
    modelId: 'gemini-2.0-flash',
    modalities: { text: { supported: true } },
    structuredOutput: false,
    toolCalling: false,
    streaming: false,
    contextWindowTokens: 128_000,
    lifecycle: { status: 'active' },
    ...overrides,
  };
}

describe('DefaultRoutingPolicy', () => {
  describe('selectCandidates() — empty inputs', () => {
    it('returns an empty array against an empty catalog', () => {
      const policy = new DefaultRoutingPolicy();
      const catalog = new ModelCatalog();

      expect(policy.selectCandidates({}, catalog)).toEqual([]);
    });

    it('returns an empty array when nothing satisfies the requested capabilities', () => {
      const policy = new DefaultRoutingPolicy();
      const catalog = new ModelCatalog();
      catalog.register(makeEntry({ modalities: { text: { supported: true } } }));

      expect(policy.selectCandidates({ capabilities: { modalities: ['image'] } }, catalog)).toEqual([]);
    });
  });

  describe('selectCandidates() — capability filtering (delegated to ModelCatalog.list, not reimplemented)', () => {
    it('only returns candidates satisfying every requested capability', () => {
      const policy = new DefaultRoutingPolicy();
      const catalog = new ModelCatalog();
      catalog.register(
        makeEntry({
          providerType: 'openai',
          modelId: 'full',
          modalities: { text: { supported: true }, image: { supported: true }, file: { supported: true } },
          toolCalling: true,
          structuredOutput: true,
        })
      );
      catalog.register(makeEntry({ providerType: 'gemini', modelId: 'text-only' }));

      const result = policy.selectCandidates(
        { capabilities: { modalities: ['image', 'file'], toolCalling: true, structuredOutput: true } },
        catalog
      );

      expect(result).toEqual([{ providerType: 'openai', modelId: 'full' }]);
    });

    it('candidates carry only providerType + modelId — no pricing/metadata/other catalog fields leak through', () => {
      const policy = new DefaultRoutingPolicy();
      const catalog = new ModelCatalog();
      catalog.register(makeEntry({ pricing: { inputPricePerMillion: 1, outputPricePerMillion: 2 } }));

      const [candidate] = policy.selectCandidates({}, catalog);

      expect(Object.keys(candidate ?? {}).sort()).toEqual(['modelId', 'providerType']);
    });
  });

  describe('selectCandidates() — allowedProviderTypes', () => {
    it('restricts selection to the listed providerTypes', () => {
      const policy = new DefaultRoutingPolicy();
      const catalog = new ModelCatalog();
      catalog.register(makeEntry({ providerType: 'gemini', modelId: 'a' }));
      catalog.register(makeEntry({ providerType: 'openai', modelId: 'b' }));
      catalog.register(makeEntry({ providerType: 'claude', modelId: 'c' }));

      const result = policy.selectCandidates({ allowedProviderTypes: ['openai', 'claude'] }, catalog);

      expect(result.map((c) => c.providerType).sort()).toEqual(['claude', 'openai']);
    });
  });

  describe('selectCandidates() — lifecycle status', () => {
    it('excludes deprecated and retired entries by default', () => {
      const policy = new DefaultRoutingPolicy();
      const catalog = new ModelCatalog();
      catalog.register(makeEntry({ modelId: 'active', lifecycle: { status: 'active' } }));
      catalog.register(makeEntry({ modelId: 'preview', lifecycle: { status: 'preview' } }));
      catalog.register(makeEntry({ modelId: 'deprecated', lifecycle: { status: 'deprecated' } }));
      catalog.register(makeEntry({ modelId: 'retired', lifecycle: { status: 'retired' } }));

      const result = policy.selectCandidates({}, catalog);

      expect(result.map((c) => c.modelId).sort()).toEqual(['active', 'preview']);
    });

    it('honors an explicit acceptableStatuses override', () => {
      const policy = new DefaultRoutingPolicy();
      const catalog = new ModelCatalog();
      catalog.register(makeEntry({ modelId: 'active', lifecycle: { status: 'active' } }));
      catalog.register(makeEntry({ modelId: 'deprecated', lifecycle: { status: 'deprecated' } }));

      const result = policy.selectCandidates({}, catalog, { acceptableStatuses: ['deprecated'] });

      expect(result.map((c) => c.modelId)).toEqual(['deprecated']);
    });
  });

  describe('selectCandidates() — ranking', () => {
    it('ranks by explicit priority, lower number first', () => {
      const policy = new DefaultRoutingPolicy();
      const catalog = new ModelCatalog();
      catalog.register(makeEntry({ providerType: 'gemini', modelId: 'a' }));
      catalog.register(makeEntry({ providerType: 'openai', modelId: 'b' }));

      const result = policy.selectCandidates(
        {},
        catalog,
        { priority: { 'openai::b': 0, 'gemini::a': 1 } }
      );

      expect(result.map((c) => c.modelId)).toEqual(['b', 'a']);
    });

    it('ranks entries with an explicit priority ahead of entries without one', () => {
      const policy = new DefaultRoutingPolicy();
      const catalog = new ModelCatalog();
      catalog.register(makeEntry({ providerType: 'gemini', modelId: 'no-priority' }));
      catalog.register(makeEntry({ providerType: 'openai', modelId: 'has-priority' }));

      const result = policy.selectCandidates({}, catalog, { priority: { 'openai::has-priority': 5 } });

      expect(result.map((c) => c.modelId)).toEqual(['has-priority', 'no-priority']);
    });

    it('falls back to ascending cost when priority does not distinguish two candidates', () => {
      const policy = new DefaultRoutingPolicy();
      const catalog = new ModelCatalog();
      catalog.register(
        makeEntry({ modelId: 'expensive', pricing: { inputPricePerMillion: 10, outputPricePerMillion: 20 } })
      );
      catalog.register(
        makeEntry({ modelId: 'cheap', pricing: { inputPricePerMillion: 1, outputPricePerMillion: 2 } })
      );

      const result = policy.selectCandidates({}, catalog);

      expect(result.map((c) => c.modelId)).toEqual(['cheap', 'expensive']);
    });

    it('ranks a priced candidate ahead of one with no pricing declared', () => {
      const policy = new DefaultRoutingPolicy();
      const catalog = new ModelCatalog();
      catalog.register(makeEntry({ modelId: 'unpriced' }));
      catalog.register(
        makeEntry({ modelId: 'priced', pricing: { inputPricePerMillion: 5, outputPricePerMillion: 5 } })
      );

      const result = policy.selectCandidates({}, catalog);

      expect(result.map((c) => c.modelId)).toEqual(['priced', 'unpriced']);
    });

    it('falls back to ascending latency hint when priority and cost tie', () => {
      const policy = new DefaultRoutingPolicy();
      const catalog = new ModelCatalog();
      catalog.register(makeEntry({ modelId: 'slow', latencyHintMs: 900 }));
      catalog.register(makeEntry({ modelId: 'fast', latencyHintMs: 100 }));

      const result = policy.selectCandidates({}, catalog);

      expect(result.map((c) => c.modelId)).toEqual(['fast', 'slow']);
    });

    it('preserves registration order for candidates with no distinguishing ranking data', () => {
      const policy = new DefaultRoutingPolicy();
      const catalog = new ModelCatalog();
      catalog.register(makeEntry({ modelId: 'first' }));
      catalog.register(makeEntry({ modelId: 'second' }));
      catalog.register(makeEntry({ modelId: 'third' }));

      const result = policy.selectCandidates({}, catalog);

      expect(result.map((c) => c.modelId)).toEqual(['first', 'second', 'third']);
    });
  });
});
