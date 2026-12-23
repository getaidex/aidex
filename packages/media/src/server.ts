import type { ProcessPolicy, MediaInspection, GltfValidation } from '@aidex/capabilities-runtime';
import { inspectMedia, validateGltf } from '@aidex/capabilities-runtime';
import type { ToolRegistry } from '@aidex/tools';

export const FFPROBE_CAPABILITY = { id: 'media.ffprobe', version: '1.3.0', runtime: 'node', permissions: ['filesystem:read'] as const };
export const GLTF_VALIDATOR_CAPABILITY = { id: 'asset.gltf.validate', version: '1.3.0', runtime: 'node', permissions: ['filesystem:read'] as const };
export const MEDIA_DETERMINISTIC_CAPABILITIES = [FFPROBE_CAPABILITY, GLTF_VALIDATOR_CAPABILITY] as const;

export function registerMediaCapabilities(registry: ToolRegistry): void {
  registry.register({ id: FFPROBE_CAPABILITY.id, name: 'FFprobe media inspection', description: 'Inspect media metadata with a trusted FFprobe executable.', permissions: FFPROBE_CAPABILITY.permissions, execute: (input: FFprobeInspectionOptions) => inspectWithFFprobe(input) });
  registry.register({ id: GLTF_VALIDATOR_CAPABILITY.id, name: 'glTF validation', description: 'Validate glTF or GLB assets with a trusted Khronos validator.', permissions: GLTF_VALIDATOR_CAPABILITY.permissions, execute: (input: GltfValidationOptions) => validateWithKhronos(input) });
}

/** Plugin-compatible provider-independent registration surface. */
export class MediaCapabilitiesPlugin {
  readonly name = 'aidex-media-capabilities';
  registerTools() {
    return [
      { id: FFPROBE_CAPABILITY.id, name: 'FFprobe media inspection', description: 'Inspect media metadata with a trusted FFprobe executable.', permissions: FFPROBE_CAPABILITY.permissions, execute: (input: FFprobeInspectionOptions) => inspectWithFFprobe(input) },
      { id: GLTF_VALIDATOR_CAPABILITY.id, name: 'glTF validation', description: 'Validate glTF or GLB assets with a trusted Khronos validator.', permissions: GLTF_VALIDATOR_CAPABILITY.permissions, execute: (input: GltfValidationOptions) => validateWithKhronos(input) },
    ];
  }
}

export interface FFprobeInspectionOptions { readonly inputPath: string; readonly authorizedRoots: readonly string[]; readonly executable?: string; readonly executablePrefixArgs?: readonly string[]; readonly timeoutMs?: number; readonly maxOutputBytes?: number; readonly signal?: AbortSignal; }

export async function inspectWithFFprobe(options: FFprobeInspectionOptions): Promise<MediaInspection> {
  const policy: ProcessPolicy = { executable: options.executable ?? 'ffprobe', prefixArgs: options.executablePrefixArgs, timeoutMs: options.timeoutMs, maxOutputBytes: options.maxOutputBytes };
  return inspectMedia(options.inputPath, policy, options.authorizedRoots, options.signal);
}

export interface GltfValidationOptions { readonly inputPath: string; readonly authorizedRoots: readonly string[]; readonly validatorExecutable: string; readonly validatorPrefixArgs?: readonly string[]; readonly timeoutMs?: number; readonly maxOutputBytes?: number; readonly signal?: AbortSignal; }

/** Runs an explicitly configured Khronos validator executable. The validator receives one authorized path and no shell is involved. */
export async function validateWithKhronos(options: GltfValidationOptions): Promise<GltfValidation> {
  const policy: ProcessPolicy = { executable: options.validatorExecutable, prefixArgs: options.validatorPrefixArgs, timeoutMs: options.timeoutMs, maxOutputBytes: options.maxOutputBytes };
  return validateGltf(options.inputPath, policy, options.authorizedRoots, options.signal);
}
