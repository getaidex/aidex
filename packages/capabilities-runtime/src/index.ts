import { spawn } from 'node:child_process';
import { realpath } from 'node:fs/promises';
import { isAbsolute, relative } from 'node:path';

export interface CapabilityManifest { readonly id: string; readonly version: string; readonly runtime?: 'node'; readonly permissions?: readonly string[]; readonly inputSchema?: Record<string, unknown>; readonly outputSchema?: Record<string, unknown>; }
export interface ProcessPolicy { readonly executable: string; readonly prefixArgs?: readonly string[]; readonly authorizedRoots?: readonly string[]; readonly timeoutMs?: number; readonly maxInputBytes?: number; readonly maxOutputBytes?: number; readonly env?: Readonly<Record<string, string>>; }
export interface ProcessResult { readonly code: number | null; readonly signal: NodeJS.Signals | null; readonly stdout: string; readonly stderr: string; readonly durationMs: number; }
export interface MediaInspection { readonly format?: Record<string, unknown>; readonly streams?: readonly Record<string, unknown>[]; readonly findings: readonly string[]; }
export interface GltfValidation { readonly issues: readonly Record<string, unknown>[]; readonly errors: number; readonly warnings: number; readonly infos: number; }
export class CapabilitySecurityError extends Error { constructor(message: string) { super(message); this.name = 'CapabilitySecurityError'; } }
export class CapabilityExecutionError extends Error { constructor(message: string, readonly result?: Partial<ProcessResult>) { super(message); this.name = 'CapabilityExecutionError'; } }

export async function authorizePath(inputPath: string, roots: readonly string[]): Promise<string> {
  if (!isAbsolute(inputPath) || roots.length === 0) throw new CapabilitySecurityError('An absolute path and at least one authorized root are required');
  const candidate = await realpath(inputPath).catch(() => { throw new CapabilitySecurityError('Input path does not resolve'); });
  const allowed = await Promise.all(roots.map(async (root) => {
    const canonicalRoot = await realpath(root).catch(() => undefined);
    if (!canonicalRoot) return false;
    const rel = relative(canonicalRoot, candidate);
    return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
  }));
  if (!allowed.some(Boolean)) throw new CapabilitySecurityError('Input path is outside authorized roots');
  return candidate;
}

export function runTrustedProcess(args: readonly string[], policy: ProcessPolicy, signal?: AbortSignal): Promise<ProcessResult> {
  if (args.length === 0 || args.some((arg) => arg.includes('\0'))) return Promise.reject(new CapabilitySecurityError('Invalid process arguments'));
  const timeoutMs = policy.timeoutMs ?? 30_000;
  const maxOutput = policy.maxOutputBytes ?? 1_048_576;
  return new Promise((resolveResult, reject) => {
    const started = Date.now();
    const child = spawn(policy.executable, [...(policy.prefixArgs ?? []), ...args], { shell: false, env: { PATH: process.env.PATH ?? '', ...(policy.env ?? {}) }, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = ''; let stderr = ''; let settled = false;
    const finish = (fn: () => void) => { if (!settled) { settled = true; clearTimeout(timer); fn(); } };
    const abort = () => { child.kill('SIGTERM'); setTimeout(() => { if (!settled) child.kill('SIGKILL'); }, 1000); finish(() => reject(new CapabilityExecutionError('Capability execution cancelled'))); };
    const timer = setTimeout(() => { child.kill('SIGTERM'); setTimeout(() => { if (!settled) child.kill('SIGKILL'); }, 1000); finish(() => reject(new CapabilityExecutionError(`Capability execution timed out after ${timeoutMs}ms`))); }, timeoutMs);
    signal?.addEventListener('abort', abort, { once: true });
    const collect = (chunk: Buffer, target: 'stdout' | 'stderr') => { const next = (target === 'stdout' ? stdout : stderr) + chunk.toString(); if (Buffer.byteLength(next) > maxOutput) { child.kill('SIGTERM'); finish(() => reject(new CapabilityExecutionError('Capability output exceeded configured limit'))); return; } if (target === 'stdout') stdout = next; else stderr = next; };
    child.stdout.on('data', (c) => collect(c, 'stdout')); child.stderr.on('data', (c) => collect(c, 'stderr'));
    child.on('error', (error) => finish(() => reject(new CapabilityExecutionError(error.message))));
    child.on('close', (code, childSignal) => finish(() => resolveResult({ code, signal: childSignal, stdout, stderr, durationMs: Date.now() - started })));
  });
}

export async function inspectMedia(inputPath: string, policy: ProcessPolicy, roots: readonly string[], signal?: AbortSignal): Promise<MediaInspection> {
  const authorized = await authorizePath(inputPath, roots);
  const result = await runTrustedProcess(['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', authorized], policy, signal);
  if (result.code !== 0) throw new CapabilityExecutionError('FFprobe failed', result);
  const parsed = JSON.parse(result.stdout) as { format?: Record<string, unknown>; streams?: Record<string, unknown>[] };
  return { format: parsed.format, streams: parsed.streams ?? [], findings: [] };
}

export async function validateGltf(inputPath: string, policy: ProcessPolicy, roots: readonly string[], signal?: AbortSignal): Promise<GltfValidation> {
  const authorized = await authorizePath(inputPath, roots);
  const result = await runTrustedProcess([authorized], policy, signal);
  if (result.code !== 0 && !result.stdout) throw new CapabilityExecutionError('glTF validator failed', result);
  const parsed = JSON.parse(result.stdout) as { issues?: { code?: number; severity?: number }[] };
  const issues = parsed.issues ?? [];
  return { issues, errors: issues.filter((i) => i.severity === 0).length, warnings: issues.filter((i) => i.severity === 1).length, infos: issues.filter((i) => i.severity === 2).length };
}
