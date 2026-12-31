import type { ResourceStack } from './contracts.js';

export function requireCondition(value: unknown, message: string): asserts value {
  if (!value) throw new Error(message);
}

export function fields(value: unknown, allowed: readonly string[]): Record<string, unknown> {
  requireCondition(value && typeof value === 'object' && !Array.isArray(value)
    && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null), 'Expected catalog object');
  requireCondition(Reflect.ownKeys(value).every((key) => typeof key === 'string' && allowed.includes(key)), 'Unknown catalog field');
  return value as Record<string, unknown>;
}

export function validText(value: unknown): value is string {
  return typeof value === 'string' && value.trim() === value && value.length > 0 && value.length <= 2048 && !/[\x00-\x1f\x7f]/.test(value);
}

export function validId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-z0-9][a-z0-9.:_/-]{0,127}$/.test(value)
    && !value.includes('..') && !value.includes('//');
}

export function portableReference(value: unknown): value is string {
  if (!validText(value)) return false;
  if (value.startsWith('https://')) {
    try { canonicalResourceSource(value); return true; } catch { return false; }
  }
  return /^(?![./])(?:[a-zA-Z0-9_.-]+:)?[a-zA-Z0-9_./#-]+$/.test(value) && !value.includes('..');
}

export function arrayOf(value: unknown, check: (item: unknown) => boolean, max = 256): boolean {
  return Array.isArray(value) && value.length <= max && Array.from(value).every(check);
}

export function timestamp(value: unknown): boolean {
  return typeof value === 'string' && /^\d{4}-\d\d-\d\dT/.test(value)
    && Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;
}

/** Canonicalize identity only. No fetching or network authorization is performed. */
export function canonicalResourceSource(input: string): string {
  requireCondition(validText(input) && !/[\\\s]/.test(input), 'Invalid resource URL');
  let url: URL;
  try { url = new URL(input); } catch { throw new Error('Invalid resource URL'); }
  requireCondition(url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash, 'Expected a credential-free HTTPS resource URL');
  let path = url.pathname.replace(/\/+$/, '');
  if (url.hostname === 'github.com' && /^\/[^/]+\/[^/]+$/.test(path)) path = path.replace(/\.git$/i, '').toLowerCase();
  return url.origin + path;
}

export function validateStack(value: unknown): asserts value is ResourceStack {
  const stack = fields(value, ['frameworks', 'languages', 'platforms', 'runtimes']);
  requireCondition(Object.values(stack).every((items) => arrayOf(items, validText)), 'Invalid compatibility stack');
}
