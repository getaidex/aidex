import { describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadPackageManifest, mergeDependencies } from './package-json.js';

describe('mergeDependencies', () => {
  it('merges dependencies, devDependencies, and peerDependencies', () => {
    const merged = mergeDependencies({
      dependencies: { a: '1.0.0' },
      devDependencies: { b: '2.0.0' },
      peerDependencies: { c: '3.0.0' },
    });

    expect(merged.get('a')).toEqual({ version: '1.0.0', source: 'dependencies' });
    expect(merged.get('b')).toEqual({ version: '2.0.0', source: 'devDependencies' });
    expect(merged.get('c')).toEqual({ version: '3.0.0', source: 'peerDependencies' });
  });

  it('prefers dependencies over devDependencies over peerDependencies when a package appears in more than one section', () => {
    const merged = mergeDependencies({
      dependencies: { x: '1.0.0' },
      devDependencies: { x: '2.0.0' },
      peerDependencies: { x: '3.0.0' },
    });

    expect(merged.get('x')).toEqual({ version: '1.0.0', source: 'dependencies' });
  });

  it('returns an empty map for a manifest with no dependency sections', () => {
    expect(mergeDependencies({}).size).toBe(0);
  });

  it('does not mutate the supplied manifest', () => {
    const manifest = Object.freeze({
      dependencies: Object.freeze({ react: '^19.0.0' }),
    });

    expect(() => mergeDependencies(manifest)).not.toThrow();
    expect(manifest.dependencies).toEqual({ react: '^19.0.0' });
  });
});

describe('loadPackageManifest', () => {
  it('returns kind "ok" with the parsed manifest when package.json is valid', () => {
    const dir = mkdtempSync(join(tmpdir(), 'getaidex-test-'));
    try {
      writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'x', dependencies: { react: '^19.0.0' } }));

      const result = loadPackageManifest(dir);

      expect(result.kind).toBe('ok');
      if (result.kind === 'ok') {
        expect(result.manifest.dependencies).toEqual({ react: '^19.0.0' });
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('returns kind "missing-package-json" when the directory has no package.json', () => {
    const dir = mkdtempSync(join(tmpdir(), 'getaidex-test-'));
    try {
      const result = loadPackageManifest(dir);

      expect(result.kind).toBe('missing-package-json');
      expect(result.path).toBe(join(dir, 'package.json'));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('returns kind "invalid-package-json" when package.json contains invalid JSON', () => {
    const dir = mkdtempSync(join(tmpdir(), 'getaidex-test-'));
    try {
      writeFileSync(join(dir, 'package.json'), '{ this is not valid JSON');

      const result = loadPackageManifest(dir);

      expect(result.kind).toBe('invalid-package-json');
      if (result.kind === 'invalid-package-json') {
        expect(result.reason.length).toBeGreaterThan(0);
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('returns kind "invalid-package-json" when package.json is valid JSON but not an object', () => {
    const dir = mkdtempSync(join(tmpdir(), 'getaidex-test-'));
    try {
      writeFileSync(join(dir, 'package.json'), '[1, 2, 3]');

      const result = loadPackageManifest(dir);

      expect(result.kind).toBe('invalid-package-json');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
