import type { ModelLifecycleStatus } from './ModelLifecycle.js';

/**
 * Every field is an AND-combined constraint, not a ranking — this answers
 * "which registered models satisfy all of these?", never "which is best?"
 * (that's a routing decision, deliberately out of scope for the catalog;
 * see Milestone 4). `modalities` lists ModalityCapabilities' own input-
 * modality keys directly (PDF is the `file` modality, matching how
 * @aidex/core's ContentPart/normalizeContent already model it) — every
 * listed kind must have `.supported === true` on a matching entry.
 */
export interface ModelCatalogFilter {
  readonly providerType?: string;
  readonly modalities?: readonly ('text' | 'image' | 'file' | 'audio' | 'video')[];
  readonly structuredOutput?: boolean;
  /** See ModelCatalogEntry.toolCalling — caller-supplied function calling, not a provider's own built-in/agentic tools. */
  readonly toolCalling?: boolean;
  readonly streaming?: boolean;
  readonly status?: ModelLifecycleStatus;
}
