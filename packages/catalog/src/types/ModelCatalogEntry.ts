import type { Metadata } from '@aidex/core';
import type { ModalityCapabilities } from '@aidex/providers';
import type { ModelLifecycle } from './ModelLifecycle.js';

/**
 * A pure description of one provider/model pairing — no client, no
 * credentials, no `config` field of any kind, mirroring the exact
 * structural guarantee @aidex/connections' `Connection` type already makes
 * ("get()/list() return Connection, which has no config field at all").
 * `providerType` matches @aidex/connections' `RegisterConnectionInput.providerType`
 * so a Gateway can cross-reference a catalog entry against a registered
 * connection without either package depending on the other. `modalities`
 * reuses @aidex/providers' ModalityCapabilities exactly — never a second
 * capability vocabulary — so a query like "image + PDF + tool calling +
 * structured output" can be answered without knowing which vendor a
 * candidate belongs to.
 *
 * `metadata` is the escape hatch for anything provider/model-specific that
 * doesn't belong in the typed core contract (e.g. a vendor's own model
 * family label) — additive, never a place to route around the typed
 * fields above, and (like every other field here) never a place for
 * secrets: this type has no `config`/`apiKey` field, structurally, not by
 * convention.
 */
export interface ModelCatalogEntry {
  readonly providerType: string;
  readonly modelId: string;
  /** Alternate identifiers that resolve to this same entry (e.g. a vendor's
   *  rolling alias like "gpt-4-turbo" resolving to a dated snapshot). */
  readonly aliases?: readonly string[];
  readonly modalities: ModalityCapabilities;
  readonly structuredOutput: boolean;
  /**
   * Caller-supplied function/tool calling — whether this model/provider
   * pairing genuinely implements @aidex/providers' ToolCallingProvider
   * (ProviderCapability.FunctionCalling: the model can be given caller-
   * defined function schemas and requests they be invoked, returning
   * structured tool_use calls for the caller to resolve). This is
   * deliberately not ProviderCapability.ToolCalling, which means a
   * provider's own built-in/agentic tools (e.g. code execution, retrieval)
   * — something Aidex has no visibility into and this field says nothing
   * about.
   */
  readonly toolCalling: boolean;
  readonly streaming: boolean;
  readonly contextWindowTokens: number;
  readonly pricing?: {
    readonly inputPricePerMillion: number;
    readonly outputPricePerMillion: number;
  };
  /** A rough, caller-supplied expectation — never measured by this package. */
  readonly latencyHintMs?: number;
  readonly lifecycle: ModelLifecycle;
  /** ISO timestamp — when this entry's accuracy was last confirmed against the vendor. */
  readonly lastVerifiedAt?: string;
  readonly metadata?: Metadata;
}
