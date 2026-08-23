import { describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { detectFramework, detectFrameworkFromManifest } from './detectFramework.js';

describe('detectFrameworkFromManifest', () => {
  it('detects React when react and react-dom are both in dependencies', () => {
    const result = detectFrameworkFromManifest({
      dependencies: { react: '^19.1.0', 'react-dom': '^19.1.0' },
    });

    expect(result.kind).toBe('react');
    if (result.kind === 'react') {
      expect(result.signals).toEqual([
        { package: 'react', version: '^19.1.0', source: 'dependencies' },
        { package: 'react-dom', version: '^19.1.0', source: 'dependencies' },
      ]);
    }
  });

  it('detects React when react is only in devDependencies', () => {
    const result = detectFrameworkFromManifest({ devDependencies: { react: '^18.2.0' } });

    expect(result.kind).toBe('react');
    if (result.kind === 'react') {
      expect(result.signals).toEqual([{ package: 'react', version: '^18.2.0', source: 'devDependencies' }]);
    }
  });

  it('detects React when react is only in peerDependencies, without requiring react-dom', () => {
    const result = detectFrameworkFromManifest({ peerDependencies: { react: '^18.0.0 || ^19.0.0' } });

    expect(result.kind).toBe('react');
    if (result.kind === 'react') {
      expect(result.signals).toEqual([{ package: 'react', version: '^18.0.0 || ^19.0.0', source: 'peerDependencies' }]);
    }
  });

  it('detects Angular from @angular/core', () => {
    const result = detectFrameworkFromManifest({ dependencies: { '@angular/core': '^21.0.0' } });

    expect(result.kind).toBe('angular');
    if (result.kind === 'angular') {
      expect(result.signals).toEqual([{ package: '@angular/core', version: '^21.0.0', source: 'dependencies' }]);
    }
  });

  it('detects Vue from vue', () => {
    const result = detectFrameworkFromManifest({ dependencies: { vue: '^3.5.0' } });

    expect(result.kind).toBe('vue');
    if (result.kind === 'vue') {
      expect(result.signals).toEqual([{ package: 'vue', version: '^3.5.0', source: 'dependencies' }]);
    }
  });

  it('detects Web Components from lit', () => {
    const result = detectFrameworkFromManifest({ dependencies: { lit: '^3.0.0' } });

    expect(result.kind).toBe('web-components');
    if (result.kind === 'web-components') {
      expect(result.signals).toEqual([{ package: 'lit', version: '^3.0.0', source: 'dependencies' }]);
    }
  });

  it('returns unknown for a plain JS project with unrelated dependencies', () => {
    const result = detectFrameworkFromManifest({ dependencies: { lodash: '^4.17.21', chalk: '^5.0.0' } });

    expect(result).toEqual({ kind: 'unknown' });
  });

  it('returns unknown for an empty or minimal package.json, never web-components by default', () => {
    expect(detectFrameworkFromManifest({})).toEqual({ kind: 'unknown' });
    expect(detectFrameworkFromManifest({ name: 'x', version: '1.0.0' })).toEqual({ kind: 'unknown' });
  });

  it('prioritizes React over Angular, Vue, and Web Components when multiple signals are present', () => {
    const result = detectFrameworkFromManifest({
      dependencies: { react: '^19.0.0', '@angular/core': '^21.0.0', vue: '^3.5.0', lit: '^3.0.0' },
    });

    expect(result.kind).toBe('react');
  });

  it('prioritizes Angular over Vue and Web Components when React is absent', () => {
    const result = detectFrameworkFromManifest({
      dependencies: { '@angular/core': '^21.0.0', vue: '^3.5.0', lit: '^3.0.0' },
    });

    expect(result.kind).toBe('angular');
  });

  it('prioritizes Vue over Web Components when React and Angular are absent', () => {
    const result = detectFrameworkFromManifest({
      dependencies: { vue: '^3.5.0', lit: '^3.0.0' },
    });

    expect(result.kind).toBe('vue');
  });

  it('preserves the exact version string from the manifest', () => {
    const result = detectFrameworkFromManifest({ dependencies: { react: '19.1.0-canary.123' } });

    expect(result.kind).toBe('react');
    if (result.kind === 'react') {
      expect(result.signals[0]?.version).toBe('19.1.0-canary.123');
    }
  });

  it('does not mutate the supplied manifest', () => {
    const manifest = Object.freeze({
      dependencies: Object.freeze({ react: '^19.0.0', 'react-dom': '^19.0.0' }),
    });

    expect(() => detectFrameworkFromManifest(manifest)).not.toThrow();
    expect(manifest.dependencies).toEqual({ react: '^19.0.0', 'react-dom': '^19.0.0' });
  });
});

describe('detectFramework', () => {
  it('detects a framework by reading package.json from a real directory', () => {
    const dir = mkdtempSync(join(tmpdir(), 'getaidex-test-'));
    try {
      writeFileSync(join(dir, 'package.json'), JSON.stringify({ dependencies: { vue: '^3.5.0' } }));

      const result = detectFramework(dir);

      expect(result.kind).toBe('vue');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('returns "missing-package-json" for a directory with no package.json, without throwing', () => {
    const dir = mkdtempSync(join(tmpdir(), 'getaidex-test-'));
    try {
      expect(() => detectFramework(dir)).not.toThrow();
      expect(detectFramework(dir).kind).toBe('missing-package-json');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('returns "invalid-package-json" for malformed JSON, without throwing', () => {
    const dir = mkdtempSync(join(tmpdir(), 'getaidex-test-'));
    try {
      writeFileSync(join(dir, 'package.json'), '{ not valid json');

      expect(() => detectFramework(dir)).not.toThrow();
      expect(detectFramework(dir).kind).toBe('invalid-package-json');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
