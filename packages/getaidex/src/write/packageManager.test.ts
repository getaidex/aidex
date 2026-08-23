import { describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { detectPackageManager } from './packageManager.js';

function withTempDir<T>(run: (dir: string) => T): T {
  const dir = mkdtempSync(join(tmpdir(), 'getaidex-pm-test-'));
  try {
    return run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe('detectPackageManager', () => {
  it('detects pnpm from pnpm-lock.yaml', () =>
    withTempDir((dir) => {
      writeFileSync(join(dir, 'pnpm-lock.yaml'), 'lockfileVersion: 9\n');
      expect(detectPackageManager(dir)).toEqual({ manager: 'pnpm', installCommand: 'pnpm install' });
    }));

  it('detects npm from package-lock.json', () =>
    withTempDir((dir) => {
      writeFileSync(join(dir, 'package-lock.json'), '{}');
      expect(detectPackageManager(dir)).toEqual({ manager: 'npm', installCommand: 'npm install' });
    }));

  it('detects yarn from yarn.lock', () =>
    withTempDir((dir) => {
      writeFileSync(join(dir, 'yarn.lock'), '# yarn lockfile v1\n');
      expect(detectPackageManager(dir)).toEqual({ manager: 'yarn', installCommand: 'yarn install' });
    }));

  it('detects bun from bun.lockb', () =>
    withTempDir((dir) => {
      writeFileSync(join(dir, 'bun.lockb'), '');
      expect(detectPackageManager(dir)).toEqual({ manager: 'bun', installCommand: 'bun install' });
    }));

  it('returns unknown with a generic instruction when no lockfile is present', () =>
    withTempDir((dir) => {
      const result = detectPackageManager(dir);
      expect(result.manager).toBe('unknown');
      expect(result.installCommand).toBe('Install the added dependencies with your package manager.');
    }));

  it('never modifies any lockfile it detects', () =>
    withTempDir((dir) => {
      const content = 'lockfileVersion: 9\n';
      writeFileSync(join(dir, 'pnpm-lock.yaml'), content);
      detectPackageManager(dir);
      expect(readFileSync(join(dir, 'pnpm-lock.yaml'), 'utf8')).toBe(content);
    }));
});
