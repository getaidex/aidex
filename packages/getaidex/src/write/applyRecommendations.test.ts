import { describe, expect, it } from 'vitest';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { detectFrameworkFromManifest } from '../detect/detectFramework.js';
import type { PackageManifest } from '../detect/types.js';
import { recommendPackages } from '../recommend/recommendPackages.js';
import type { PackageRecommendation } from '../recommend/types.js';
import { applyRecommendations } from './applyRecommendations.js';

function withTempDir<T>(run: (dir: string) => T): T {
  const dir = mkdtempSync(join(tmpdir(), 'getaidex-apply-test-'));
  try {
    return run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function recommendationsFor(manifest: PackageManifest): readonly PackageRecommendation[] {
  const detection = detectFrameworkFromManifest(manifest);
  const recommendation = recommendPackages(detection, manifest);
  if (recommendation.kind !== 'recommendations') {
    throw new Error('expected a framework recommendation in this fixture');
  }
  return recommendation.recommendations;
}

describe('applyRecommendations — writing', () => {
  it('adds exactly the recommended direct dependencies, never @aidex/admin', () =>
    withTempDir((dir) => {
      const manifest = { name: 'demo', dependencies: { react: '^19.1.0', 'react-dom': '^19.1.0' } };
      writeFileSync(join(dir, 'package.json'), JSON.stringify(manifest, null, 2) + '\n');

      const result = applyRecommendations(dir, recommendationsFor(manifest), '1.1.0');

      expect(result.kind).toBe('applied');
      if (result.kind === 'applied') {
        expect(result.additions).toEqual([
          { packageName: '@aidex/admin-react', version: '^1.1.0' },
          { packageName: '@aidex/admin-theme', version: '^1.1.0' },
        ]);
      }

      const written = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
      expect(written.dependencies['@aidex/admin-react']).toBe('^1.1.0');
      expect(written.dependencies['@aidex/admin-theme']).toBe('^1.1.0');
      expect(written.dependencies['@aidex/admin']).toBeUndefined();
    }));

  it('preserves every existing dependency and every unrelated top-level field', () =>
    withTempDir((dir) => {
      const manifest = {
        name: 'demo',
        version: '2.3.4',
        description: 'a demo app',
        scripts: { build: 'vite build' },
        dependencies: { react: '^19.1.0', 'react-dom': '^19.1.0', lodash: '^4.17.21' },
        devDependencies: { vitest: '^2.0.0' },
      };
      writeFileSync(join(dir, 'package.json'), JSON.stringify(manifest, null, 2) + '\n');

      applyRecommendations(dir, recommendationsFor(manifest), '1.1.0');

      const written = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
      expect(written.name).toBe('demo');
      expect(written.version).toBe('2.3.4');
      expect(written.description).toBe('a demo app');
      expect(written.scripts).toEqual({ build: 'vite build' });
      expect(written.dependencies.react).toBe('^19.1.0');
      expect(written.dependencies['react-dom']).toBe('^19.1.0');
      expect(written.dependencies.lodash).toBe('^4.17.21');
      expect(written.devDependencies).toEqual({ vitest: '^2.0.0' });
    }));

  it('creates a dependencies section when the manifest has none', () =>
    withTempDir((dir) => {
      const manifest = { name: 'demo', dependencies: { react: '^19.1.0' } };
      writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'demo' }, null, 2) + '\n');

      const result = applyRecommendations(dir, recommendationsFor(manifest), '1.1.0');

      expect(result.kind).toBe('applied');
      const written = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
      expect(written.dependencies['@aidex/admin-react']).toBe('^1.1.0');
    }));

  it('preserves the original indentation style', () =>
    withTempDir((dir) => {
      const manifest = { name: 'demo', dependencies: { react: '^19.1.0' } };
      writeFileSync(join(dir, 'package.json'), JSON.stringify(manifest, null, 4) + '\n');

      applyRecommendations(dir, recommendationsFor(manifest), '1.1.0');

      const raw = readFileSync(join(dir, 'package.json'), 'utf8');
      expect(raw).toContain('    "name": "demo"');
    }));
});

describe('applyRecommendations — never duplicates or downgrades', () => {
  it('does not add a package that is already installed', () =>
    withTempDir((dir) => {
      const manifest = {
        name: 'demo',
        dependencies: { react: '^19.1.0', '@aidex/admin-react': '^1.1.0' },
      };
      writeFileSync(join(dir, 'package.json'), JSON.stringify(manifest, null, 2) + '\n');

      const result = applyRecommendations(dir, recommendationsFor(manifest), '1.1.0');

      expect(result.kind).toBe('applied');
      if (result.kind === 'applied') {
        expect(result.additions).toEqual([{ packageName: '@aidex/admin-theme', version: '^1.1.0' }]);
      }
      const written = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
      expect(written.dependencies['@aidex/admin-react']).toBe('^1.1.0');
    }));

  it('never adds @aidex/admin as a direct dependency, even when given the unfiltered recommendation list', () =>
    withTempDir((dir) => {
      const manifest = { name: 'demo', dependencies: { react: '^19.1.0' } };
      writeFileSync(join(dir, 'package.json'), JSON.stringify(manifest, null, 2) + '\n');

      const all = recommendationsFor(manifest);
      expect(all.some((r) => r.packageName === '@aidex/admin')).toBe(true); // sanity: it IS in the input

      applyRecommendations(dir, all, '1.1.0');

      const written = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
      expect(written.dependencies['@aidex/admin']).toBeUndefined();
    }));

  it('returns no-changes and writes nothing when every direct package is already installed', () =>
    withTempDir((dir) => {
      const manifest = {
        name: 'demo',
        dependencies: {
          react: '^19.1.0',
          '@aidex/admin-react': '^1.1.0',
          '@aidex/admin-theme': '^1.1.0',
        },
      };
      const before = JSON.stringify(manifest, null, 2) + '\n';
      writeFileSync(join(dir, 'package.json'), before);

      const result = applyRecommendations(dir, recommendationsFor(manifest), '1.1.0');

      expect(result).toEqual({ kind: 'no-changes' });
      expect(readFileSync(join(dir, 'package.json'), 'utf8')).toBe(before);
    }));

  it('returns no-changes and writes nothing for an empty recommendation list', () =>
    withTempDir((dir) => {
      const before = JSON.stringify({ name: 'demo' }, null, 2) + '\n';
      writeFileSync(join(dir, 'package.json'), before);

      const result = applyRecommendations(dir, [], '1.1.0');

      expect(result).toEqual({ kind: 'no-changes' });
      expect(readFileSync(join(dir, 'package.json'), 'utf8')).toBe(before);
    }));

  it('running twice is idempotent: the second call adds nothing further', () =>
    withTempDir((dir) => {
      const manifest = { name: 'demo', dependencies: { react: '^19.1.0' } };
      writeFileSync(join(dir, 'package.json'), JSON.stringify(manifest, null, 2) + '\n');

      const first = applyRecommendations(dir, recommendationsFor(manifest), '1.1.0');
      expect(first.kind).toBe('applied');

      const updatedManifest = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
      const second = applyRecommendations(dir, recommendationsFor(updatedManifest), '1.1.0');

      expect(second).toEqual({ kind: 'no-changes' });
    }));
});

describe('applyRecommendations — failure handling', () => {
  it('reports write-failed without throwing when package.json does not exist', () =>
    withTempDir((dir) => {
      const manifest = { name: 'demo', dependencies: { react: '^19.1.0' } };

      const result = applyRecommendations(dir, recommendationsFor(manifest), '1.1.0');

      expect(result.kind).toBe('write-failed');
      if (result.kind === 'write-failed') {
        expect(result.error.length).toBeGreaterThan(0);
      }
    }));

  it('reports write-failed without throwing when package.json is not writable', () =>
    withTempDir((dir) => {
      const manifest = { name: 'demo', dependencies: { react: '^19.1.0' } };
      const path = join(dir, 'package.json');
      writeFileSync(path, JSON.stringify(manifest, null, 2) + '\n');
      chmodSync(path, 0o444);

      try {
        const result = applyRecommendations(dir, recommendationsFor(manifest), '1.1.0');
        expect(result.kind).toBe('write-failed');
      } finally {
        chmodSync(path, 0o644);
      }
    }));
});

describe('applyRecommendations — lockfiles', () => {
  it('never touches a lockfile in the project', () =>
    withTempDir((dir) => {
      const manifest = { name: 'demo', dependencies: { react: '^19.1.0' } };
      writeFileSync(join(dir, 'package.json'), JSON.stringify(manifest, null, 2) + '\n');
      const lockfileContent = 'lockfileVersion: 9\n';
      writeFileSync(join(dir, 'pnpm-lock.yaml'), lockfileContent);

      applyRecommendations(dir, recommendationsFor(manifest), '1.1.0');

      expect(readFileSync(join(dir, 'pnpm-lock.yaml'), 'utf8')).toBe(lockfileContent);
    }));
});
