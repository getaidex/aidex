import type { Provider } from '@aidex/core';

export interface ModalityInputSupport {
  readonly supported: boolean;
  /** Omitted/empty = supported is authoritative, no further mime constraint known. */
  readonly mimeTypes?: readonly string[];
  readonly maxBytes?: number;
}

/**
 * Granular, per-modality capability declaration — replaces a single coarse
 * MultimodalInput boolean for negotiation purposes. A provider can support
 * images but not PDFs, or images up to a size limit but not video; nothing
 * this fine-grained fit in one flag. The ProviderCapability enum's
 * MultimodalInput entry stays for coarse filtering; routing/guardrails key
 * off this instead.
 */
export interface ModalityCapabilities {
  readonly text: { readonly supported: true };
  readonly image?: ModalityInputSupport;
  readonly file?: ModalityInputSupport;
  readonly audio?: ModalityInputSupport;
  readonly video?: ModalityInputSupport;
  readonly imageOutput?: { readonly supported: boolean };
}

/**
 * A Provider that can describe its modality support. Lives only in
 * @aidex/providers, mirroring CapableProvider — the frozen Provider
 * contract in @aidex/core is untouched.
 */
export interface ModalityAwareProvider extends Provider {
  getModalityCapabilities(): ModalityCapabilities;
}
