import { DuplicateRegistrationError } from '@aidex/core';
import type { ModelCatalogEntry } from '../types/ModelCatalogEntry.js';
import type { ModelCatalogFilter } from '../types/ModelCatalogFilter.js';

function key(providerType: string, id: string): string {
  return `${providerType}::${id}`;
}

/**
 * A registry of provider/model metadata — never a client, never a
 * connection, nothing that could dispatch a request. Ships empty; no
 * Gemini/OpenAI/Claude data is hardcoded here — applications/providers
 * register their own entries, mirroring EngineCatalog's own "no singleton,
 * register externally" pattern exactly (EngineCatalog itself is untouched
 * by this addition). Answers capability *queries* only ("which registered
 * models satisfy X?") — ranking/selecting among the results is a Gateway
 * routing decision, deliberately not this package's job (see Milestone 4).
 *
 * Keyed by providerType+modelId so the same modelId string can be reused
 * safely across different providerTypes without colliding. Aliases are
 * indexed separately so has()/find()/remove() resolve through them
 * transparently, but register() rejects an alias that would collide with
 * another entry's canonical id or alias under the same providerType —
 * an ambiguous lookup is a registration bug, not something to silently
 * allow.
 */
export class ModelCatalog {
  private readonly entries = new Map<string, ModelCatalogEntry>();
  private readonly aliasIndex = new Map<string, string>();

  register(entry: ModelCatalogEntry): void {
    const canonicalKey = key(entry.providerType, entry.modelId);
    if (this.entries.has(canonicalKey) || this.aliasIndex.has(canonicalKey)) {
      throw new DuplicateRegistrationError('Model catalog entry', canonicalKey);
    }

    for (const alias of entry.aliases ?? []) {
      const aliasKey = key(entry.providerType, alias);
      if (this.entries.has(aliasKey) || this.aliasIndex.has(aliasKey)) {
        throw new DuplicateRegistrationError('Model catalog entry', aliasKey);
      }
    }

    this.entries.set(canonicalKey, entry);
    for (const alias of entry.aliases ?? []) {
      this.aliasIndex.set(key(entry.providerType, alias), canonicalKey);
    }
  }

  has(providerType: string, modelId: string): boolean {
    return this.find(providerType, modelId) !== undefined;
  }

  find(providerType: string, modelId: string): ModelCatalogEntry | undefined {
    const requestedKey = key(providerType, modelId);
    return this.entries.get(requestedKey) ?? this.entries.get(this.aliasIndex.get(requestedKey) ?? '');
  }

  /** Resolves through aliases like find()/has() — removes the entry and every alias pointing to it. */
  remove(providerType: string, modelId: string): boolean {
    const entry = this.find(providerType, modelId);
    if (!entry) {
      return false;
    }

    this.entries.delete(key(entry.providerType, entry.modelId));
    for (const alias of entry.aliases ?? []) {
      this.aliasIndex.delete(key(entry.providerType, alias));
    }
    return true;
  }

  list(filter?: ModelCatalogFilter): ModelCatalogEntry[] {
    const all = Array.from(this.entries.values());
    if (!filter) {
      return all;
    }
    return all.filter((entry) => matchesFilter(entry, filter));
  }
}

function matchesFilter(entry: ModelCatalogEntry, filter: ModelCatalogFilter): boolean {
  if (filter.providerType !== undefined && entry.providerType !== filter.providerType) {
    return false;
  }
  if (filter.structuredOutput !== undefined && entry.structuredOutput !== filter.structuredOutput) {
    return false;
  }
  if (filter.toolCalling !== undefined && entry.toolCalling !== filter.toolCalling) {
    return false;
  }
  if (filter.streaming !== undefined && entry.streaming !== filter.streaming) {
    return false;
  }
  if (filter.status !== undefined && entry.lifecycle.status !== filter.status) {
    return false;
  }
  if (filter.modalities) {
    for (const kind of filter.modalities) {
      if (!entry.modalities[kind]?.supported) {
        return false;
      }
    }
  }
  return true;
}
