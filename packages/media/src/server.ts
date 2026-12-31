import { isAbsolute } from 'node:path';
import type { ProcessPolicy, MediaInspection, GltfValidation } from '@aidex/capabilities-runtime';
import { CapabilitySecurityError, inspectMedia, validateGltf } from '@aidex/capabilities-runtime';
import type { Tool, ToolRegistry } from '@aidex/tools';

export const FFPROBE_CAPABILITY = { id: 'media.ffprobe', version: '2.0.0', runtime: 'node', permissions: ['filesystem:read'] as const };
export const GLTF_VALIDATOR_CAPABILITY = { id: 'asset.gltf.validate', version: '2.0.0', runtime: 'node', permissions: ['filesystem:read'] as const };
export const MEDIA_DETERMINISTIC_CAPABILITIES = [FFPROBE_CAPABILITY, GLTF_VALIDATOR_CAPABILITY] as const;

const MEDIA_INPUT_SCHEMA = {
  type: 'object',
  properties: { inputPath: { type: 'string' } },
  required: ['inputPath'],
  additionalProperties: false,
};

export type MediaExecutablePolicy = Pick<ProcessPolicy,
  'executable' | 'prefixArgs' | 'timeoutMs' | 'maxInputBytes' | 'maxOutputBytes' | 'env'>;

export interface MediaCapabilityHostPolicy {
  readonly authorizedRoots: readonly string[];
  readonly cwd: string;
  readonly ffprobe: MediaExecutablePolicy;
  readonly gltfValidator: MediaExecutablePolicy;
}

export function registerMediaCapabilities(registry: ToolRegistry, policy?: MediaCapabilityHostPolicy): void {
  for (const tool of new MediaCapabilitiesPlugin(policy).registerTools()) registry.register(tool);
}

/** Trusted host-only tools. The direct subprocess runner does not isolate untrusted inputs. */
export class MediaCapabilitiesPlugin {
  readonly name = 'aidex-media-capabilities';
  private readonly tools: readonly Tool[];

  constructor(policy?: MediaCapabilityHostPolicy) {
    if (!policy || policy.authorizedRoots.length === 0 || !isAbsolute(policy.cwd)
      || !policy.authorizedRoots.every(isAbsolute)) {
      throw new CapabilitySecurityError('Media registration requires host-owned executable policies, absolute roots and cwd');
    }
    const roots = [...policy.authorizedRoots];
    const ffprobe = bindProcess(policy.ffprobe, policy.cwd);
    const validator = bindProcess(policy.gltfValidator, policy.cwd);
    this.tools = [
      {
        ...FFPROBE_CAPABILITY,
        exposure: 'trusted-host-only',
        inputSchema: MEDIA_INPUT_SCHEMA,
        name: 'FFprobe media inspection',
        description: 'Inspect media metadata within host-authorized roots.',
        execute: (input) => inspectMedia(readInputPath(input), ffprobe, roots),
      },
      {
        ...GLTF_VALIDATOR_CAPABILITY,
        exposure: 'trusted-host-only',
        inputSchema: MEDIA_INPUT_SCHEMA,
        name: 'glTF validation',
        description: 'Validate a self-contained glTF or GLB within host-authorized roots.',
        execute: (input) => validateGltf(readInputPath(input), validator, roots),
      },
    ];
  }

  registerTools(): Tool[] {
    return [...this.tools];
  }
}

function bindProcess(policy: MediaExecutablePolicy, cwd: string): ProcessPolicy {
  if (!isAbsolute(policy.executable)) throw new CapabilitySecurityError('Media executables must use absolute paths');
  return {
    executable: policy.executable,
    prefixArgs: [...(policy.prefixArgs ?? [])],
    timeoutMs: policy.timeoutMs,
    maxInputBytes: policy.maxInputBytes ?? 256 * 1024 * 1024,
    maxOutputBytes: policy.maxOutputBytes,
    cwd,
    inheritPath: false,
    env: { ...policy.env },
    // Exclude playlist, concat and other demuxers that open referenced sources.
    ffprobeFormats: ['mov', 'mp4', 'm4a', '3gp', '3g2', 'mj2', 'matroska', 'webm', 'wav', 'mp3', 'flac', 'ogg'],
  };
}

function readInputPath(input: unknown): string {
  if (!input || typeof input !== 'object' || !Object.hasOwn(input, 'inputPath')
    || Object.keys(input).length !== 1 || !('inputPath' in input) || typeof input.inputPath !== 'string') {
    throw new CapabilitySecurityError('Media capability input must contain only inputPath');
  }
  return input.inputPath;
}

export interface FFprobeInspectionOptions { readonly inputPath: string; readonly authorizedRoots: readonly string[]; readonly executable?: string; readonly executablePrefixArgs?: readonly string[]; readonly timeoutMs?: number; readonly maxOutputBytes?: number; readonly signal?: AbortSignal; }

/** Trusted host API. Never populate options directly from agent input. */
export async function inspectWithFFprobe(options: FFprobeInspectionOptions): Promise<MediaInspection> {
  const policy: ProcessPolicy = { executable: options.executable ?? 'ffprobe', prefixArgs: options.executablePrefixArgs, timeoutMs: options.timeoutMs, maxOutputBytes: options.maxOutputBytes };
  return inspectMedia(options.inputPath, policy, options.authorizedRoots, options.signal);
}

export interface GltfValidationOptions { readonly inputPath: string; readonly authorizedRoots: readonly string[]; readonly validatorExecutable: string; readonly validatorPrefixArgs?: readonly string[]; readonly timeoutMs?: number; readonly maxOutputBytes?: number; readonly signal?: AbortSignal; }

/** Trusted host API. Never populate options directly from agent input. */
export async function validateWithKhronos(options: GltfValidationOptions): Promise<GltfValidation> {
  const policy: ProcessPolicy = { executable: options.validatorExecutable, prefixArgs: options.validatorPrefixArgs, timeoutMs: options.timeoutMs, maxOutputBytes: options.maxOutputBytes };
  return validateGltf(options.inputPath, policy, options.authorizedRoots, options.signal);
}

export { CreativeEngine } from './creative/CreativeEngine.js';
export type { CreativeArtifactResult, CreativeExecutionOptions, CreativeStepBinding } from './creative/CreativeEngine.js';
