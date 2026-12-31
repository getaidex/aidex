import { spawn } from 'node:child_process';
import { realpath, open, stat } from 'node:fs/promises';
import { extname, isAbsolute, relative, sep } from 'node:path';

export interface CapabilityManifest { readonly id: string; readonly version: string; readonly runtime?: 'node'; readonly permissions?: readonly string[]; readonly inputSchema?: Record<string, unknown>; readonly outputSchema?: Record<string, unknown>; }
export interface ProcessPolicy { readonly executable: string; readonly prefixArgs?: readonly string[]; readonly authorizedRoots?: readonly string[]; readonly timeoutMs?: number; readonly maxInputBytes?: number; readonly maxOutputBytes?: number; readonly env?: Readonly<Record<string, string>>; readonly cwd?: string; readonly inheritPath?: boolean; readonly ffprobeFormats?: readonly string[]; }
export interface ProcessResult { readonly code: number | null; readonly signal: NodeJS.Signals | null; readonly stdout: string; readonly stderr: string; readonly durationMs: number; }
export interface MediaInspection { readonly format?: Record<string, unknown>; readonly streams?: readonly Record<string, unknown>[]; readonly findings: readonly string[]; }
export interface GltfValidation { readonly issues: readonly Record<string, unknown>[]; readonly errors: number; readonly warnings: number; readonly infos: number; readonly reportFormat?: 'issues-array' | 'khronos' | 'toolkit'; }
export class CapabilitySecurityError extends Error { constructor(message: string) { super(message); this.name = 'CapabilitySecurityError'; } }
export class CapabilityExecutionError extends Error { constructor(message: string, readonly result?: Partial<ProcessResult>) { super(message); this.name = 'CapabilityExecutionError'; } }

export async function authorizePath(inputPath: string, roots: readonly string[]): Promise<string> {
  if (!isAbsolute(inputPath) || roots.length === 0) throw new CapabilitySecurityError('An absolute path and at least one authorized root are required');
  const candidate = await realpath(inputPath).catch(() => { throw new CapabilitySecurityError('Input path does not resolve'); });
  const allowed = await Promise.all(roots.map(async (root) => {
    const canonicalRoot = await realpath(root).catch(() => undefined);
    if (!canonicalRoot) return false;
    const rel = relative(canonicalRoot, candidate);
    return rel === '' || (rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel));
  }));
  if (!allowed.some(Boolean)) throw new CapabilitySecurityError('Input path is outside authorized roots');
  return candidate;
}

export function runTrustedProcess(args: readonly string[], policy: ProcessPolicy, signal?: AbortSignal): Promise<ProcessResult> {
  if (signal?.aborted) return Promise.reject(new CapabilityExecutionError('Capability execution cancelled'));
  if (args.length === 0 || args.some((arg) => arg.includes('\0'))) return Promise.reject(new CapabilitySecurityError('Invalid process arguments'));
  const timeoutMs = policy.timeoutMs ?? 30_000;
  const maxOutput = policy.maxOutputBytes ?? 1_048_576;
  if (![timeoutMs, maxOutput].every((value) => Number.isSafeInteger(value) && value > 0) || timeoutMs > 2_147_483_647) {
    return Promise.reject(new CapabilitySecurityError('Invalid process budgets'));
  }

  return new Promise((resolveResult, reject) => {
    const started = Date.now();
    const child = spawn(policy.executable, [...(policy.prefixArgs ?? []), ...args], {
      shell: false,
      cwd: policy.cwd,
      env: { ...(policy.inheritPath === false ? {} : { PATH: process.env.PATH ?? '' }), ...policy.env },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const stdout: Buffer[] = [];
    const stderr: Buffer[] = [];
    let bytes = 0;
    let failure: CapabilityExecutionError | undefined;
    let escalation: ReturnType<typeof setTimeout> | undefined;

    const terminate = (message: string) => {
      if (failure) return;
      failure = new CapabilityExecutionError(message);
      child.kill('SIGTERM');
      escalation = setTimeout(() => {
        child.kill('SIGKILL');
        child.stdout.destroy();
        child.stderr.destroy();
      }, 1000);
    };
    const abort = () => terminate('Capability execution cancelled');
    const timer = setTimeout(() => terminate('Capability execution timed out'), timeoutMs);
    signal?.addEventListener('abort', abort, { once: true });
    if (signal?.aborted) abort();

    const collect = (chunk: Buffer, target: Buffer[]) => {
      if (failure) return;
      bytes += chunk.length;
      if (bytes > maxOutput) {
        terminate('Capability output exceeded configured limit');
        return;
      }
      target.push(chunk);
    };
    child.stdout.on('data', (chunk: Buffer) => collect(chunk, stdout));
    child.stderr.on('data', (chunk: Buffer) => collect(chunk, stderr));
    child.on('error', () => { failure ??= new CapabilityExecutionError('Capability process failed'); });
    child.once('close', (code, childSignal) => {
      clearTimeout(timer);
      clearTimeout(escalation);
      signal?.removeEventListener('abort', abort);
      if (failure) {
        reject(failure);
        return;
      }
      resolveResult({
        code, signal: childSignal, stdout: Buffer.concat(stdout).toString(),
        stderr: Buffer.concat(stderr).toString(), durationMs: Date.now() - started,
      });
    });
  });
}

async function authorizeFile(inputPath: string, roots: readonly string[], maxBytes = Number.MAX_SAFE_INTEGER): Promise<string> {
  const authorized = await authorizePath(inputPath, roots);
  const info = await stat(authorized).catch(() => undefined);
  if (!info?.isFile() || info.size > maxBytes) throw new CapabilitySecurityError('Input is not an authorized regular file within the size limit');
  return authorized;
}

export async function inspectMedia(inputPath: string, policy: ProcessPolicy, roots: readonly string[], signal?: AbortSignal): Promise<MediaInspection> {
  const authorized = await authorizeFile(inputPath, roots, policy.maxInputBytes);
  const restrictions = policy.ffprobeFormats ? ['-protocol_whitelist', 'file', '-format_whitelist', policy.ffprobeFormats.join(',')] : [];
  const result = await runTrustedProcess([...restrictions, '-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', authorized], policy, signal);
  if (result.code !== 0) throw new CapabilityExecutionError('FFprobe failed');
  const parsed = parseOutput(result.stdout) as { format?: Record<string, unknown>; streams?: Record<string, unknown>[] };
  return { format: parsed.format, streams: parsed.streams ?? [], findings: [] };
}

function parseOutput(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new CapabilityExecutionError('Capability returned malformed JSON');
  }
}

function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

/** Inspect the JSON document before handing an asset to an external validator. */
async function authorizeGltfResources(path: string, maxBytes: number): Promise<void> {
  const file = await open(path, 'r').catch(() => { throw new CapabilitySecurityError('Unable to open glTF input'); });
  try {
    const header = Buffer.alloc(20);
    const { bytesRead } = await file.read(header, 0, header.length, 0);
    const binary = bytesRead >= 4 && header.toString('ascii', 0, 4) === 'glTF';
    const extension = extname(path).toLowerCase();
    if (extension !== (binary ? '.glb' : '.gltf')) throw new CapabilitySecurityError('glTF asset type does not match its file extension');
    const offset = binary ? 20 : 0;
    const size = binary ? header.readUInt32LE(12) : (await file.stat()).size;
    if ((binary && (bytesRead < 20 || header.toString('ascii', 16, 20) !== 'JSON')) || size > maxBytes) {
      throw new CapabilitySecurityError('Invalid or oversized glTF JSON chunk');
    }
    const json = Buffer.alloc(size);
    const read = await file.read(json, 0, size, offset);
    if (read.bytesRead !== size) throw new CapabilitySecurityError('Truncated glTF JSON');
    const document = record(parseOutput(json.toString('utf8')));
    if (!document) throw new CapabilitySecurityError('Invalid glTF document');
    // Block references anywhere in the document, including extension data.
    const pending: unknown[] = [document];
    while (pending.length) {
      const value = pending.pop();
      if (Array.isArray(value)) {
        for (const item of value) pending.push(item);
      } else {
        const object = record(value);
        if (!object) continue;
        if ('uri' in object && (typeof object.uri !== 'string' || !object.uri.startsWith('data:'))) {
          throw new CapabilitySecurityError('External glTF resources are disabled; use a self-contained asset');
        }
        for (const child of Object.values(object)) pending.push(child);
      }
    }
  } finally {
    await file.close();
  }
}

/** Normalize supported reports. A failed process may only return a confirmed invalid asset. */
function normalizeGltfReport(output: unknown, code: number | null, signal: NodeJS.Signals | null): GltfValidation {
  const report = record(output);
  const invalid = () => new CapabilityExecutionError('Unrecognized or inconsistent glTF validator report');
  if (!report) throw invalid();
  const khronos = record(report.issues);
  let format: NonNullable<GltfValidation['reportFormat']>;
  let messages: unknown[];
  if ('pass' in report) {
    if ('issues' in report || typeof report.pass !== 'boolean' || !Array.isArray(report.errors)
      || !Array.isArray(report.warnings) || !Array.isArray(report.info)) throw invalid();
    const group = (items: unknown[], minimum: number, maximum = minimum) => items.map((item) => {
      const issue = record(item);
      if (!issue || typeof issue.severity !== 'number' || issue.severity < minimum || issue.severity > maximum) throw invalid();
      return issue;
    });
    format = 'toolkit';
    messages = [...group(report.errors, 0), ...group(report.warnings, 1), ...group(report.info, 2, 3)];
  } else if (Array.isArray(report.issues)) {
    format = 'issues-array';
    messages = report.issues;
  } else if (khronos && Array.isArray(khronos.messages)) {
    format = 'khronos';
    messages = khronos.messages;
  } else {
    throw invalid();
  }

  const issues = messages.map((message) => {
    const issue = record(message);
    if (!issue || typeof issue.severity !== 'number' || ![0, 1, 2, 3].includes(issue.severity)
      || (typeof issue.message !== 'string' && typeof issue.code !== 'string' && typeof issue.code !== 'number')) throw invalid();
    return issue;
  });
  const errors = issues.filter((issue) => issue.severity === 0).length;
  const warnings = issues.filter((issue) => issue.severity === 1).length;
  const infos = issues.filter((issue) => issue.severity === 2).length;
  const hints = issues.filter((issue) => issue.severity === 3).length;
  if ((format === 'khronos' && (khronos?.numErrors !== errors || khronos.numWarnings !== warnings
    || khronos.numInfos !== infos || khronos.numHints !== hints || khronos.truncated === true))
    || (format === 'toolkit' && report.pass !== (errors === 0))
    || signal !== null || (code !== 0 && (code !== 1 || errors === 0))) throw invalid();

  return { issues, errors, warnings, infos, reportFormat: format };
}

export async function validateGltf(inputPath: string, policy: ProcessPolicy, roots: readonly string[], signal?: AbortSignal): Promise<GltfValidation> {
  const authorized = await authorizeFile(inputPath, roots, policy.maxInputBytes);
  await authorizeGltfResources(authorized, 16 * 1024 * 1024);
  const result = await runTrustedProcess([authorized], policy, signal);
  return normalizeGltfReport(parseOutput(result.stdout), result.code, result.signal);
}

export { bindProtectedExecution, ProtectedExecutionError } from './protectedExecution.js';
export type {
  AuthenticatedPrincipal, CapabilityGrant, ProtectedCapability, IsolatedResult, IsolatedJob,
  IsolationBackend, ProtectedExecutionHost, RuntimeSecurityEvent,
} from './protectedExecution.js';
export type { StagingPolicy } from './assetStaging.js';
export { isResourceApproved } from './resourceTrust.js';
export type { ResourceIdentity, ResourceApproval, ResourceTrustRecord, ResourceTrustStage } from './resourceTrust.js';
