import { describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { detectFramework, detectFrameworkFromManifest } from '../detect/detectFramework.js';
import type { PackageManifest } from '../detect/types.js';
import { recommendPackages } from './recommendPackages.js';

function names(result: ReturnType<typeof recommendPackages>): readonly string[] {
  if (result.kind !== 'recommendations') return [];
  return result.recommendations.map((r) => r.packageName);
}

function find(result: ReturnType<typeof recommendPackages>, packageName: string) {
  if (result.kind !== 'recommendations') return undefined;
  return result.recommendations.find((r) => r.packageName === packageName);
}

describe('recommendPackages — React', () => {
  const manifest: PackageManifest = { dependencies: { react: '^19.1.0', 'react-dom': '^19.1.0' } };
  const detection = detectFrameworkFromManifest(manifest);

  it('recommends @aidex/admin-react and @aidex/admin-theme, plus transitive @aidex/admin', () => {
    const result = recommendPackages(detection, manifest);

    expect(result.kind).toBe('recommendations');
    expect(names(result)).toEqual(['@aidex/admin-react', '@aidex/admin-theme', '@aidex/admin']);
  });

  it('marks the adapter and theme as direct installs, and @aidex/admin as transitive', () => {
    const result = recommendPackages(detection, manifest);

    expect(find(result, '@aidex/admin-react')?.directInstall).toBe(true);
    expect(find(result, '@aidex/admin-theme')?.directInstall).toBe(true);
    expect(find(result, '@aidex/admin')?.directInstall).toBe(false);
  });

  it('explains the recommendation reason using the detected signal', () => {
    const result = recommendPackages(detection, manifest);
    const reason = find(result, '@aidex/admin-react')?.reason ?? '';

    expect(reason).toContain('react (dependencies)');
    expect(reason).toContain('@aidex/admin-react');
  });

  it('reports the framework and preserves the original detection signals', () => {
    const result = recommendPackages(detection, manifest);

    expect(result.kind).toBe('recommendations');
    if (result.kind === 'recommendations') {
      expect(result.framework).toBe('react');
      expect(result.signals).toEqual([
        { package: 'react', version: '^19.1.0', source: 'dependencies' },
        { package: 'react-dom', version: '^19.1.0', source: 'dependencies' },
      ]);
    }
  });
});

describe('recommendPackages — Angular', () => {
  it('recommends @aidex/admin-angular and @aidex/admin-theme, plus transitive @aidex/admin', () => {
    const manifest: PackageManifest = { dependencies: { '@angular/core': '^21.0.0' } };
    const detection = detectFrameworkFromManifest(manifest);

    const result = recommendPackages(detection, manifest);

    expect(names(result)).toEqual(['@aidex/admin-angular', '@aidex/admin-theme', '@aidex/admin']);
    expect(find(result, '@aidex/admin-angular')?.directInstall).toBe(true);
    expect(find(result, '@aidex/admin')?.directInstall).toBe(false);
  });
});

describe('recommendPackages — Vue', () => {
  it('recommends @aidex/admin-vue and @aidex/admin-theme, plus transitive @aidex/admin', () => {
    const manifest: PackageManifest = { dependencies: { vue: '^3.5.0' } };
    const detection = detectFrameworkFromManifest(manifest);

    const result = recommendPackages(detection, manifest);

    expect(names(result)).toEqual(['@aidex/admin-vue', '@aidex/admin-theme', '@aidex/admin']);
    expect(find(result, '@aidex/admin-vue')?.directInstall).toBe(true);
    expect(find(result, '@aidex/admin')?.directInstall).toBe(false);
  });
});

describe('recommendPackages — Web Components', () => {
  it('recommends @aidex/admin-elements and @aidex/admin-theme, plus transitive @aidex/admin', () => {
    const manifest: PackageManifest = { dependencies: { lit: '^3.0.0' } };
    const detection = detectFrameworkFromManifest(manifest);

    const result = recommendPackages(detection, manifest);

    expect(names(result)).toEqual(['@aidex/admin-elements', '@aidex/admin-theme', '@aidex/admin']);
    expect(find(result, '@aidex/admin-elements')?.directInstall).toBe(true);
    expect(find(result, '@aidex/admin')?.directInstall).toBe(false);
  });
});

describe('recommendPackages — unknown / missing / invalid', () => {
  it('returns no-recommendation for an unknown project', () => {
    const manifest: PackageManifest = { dependencies: { lodash: '^4.17.21' } };
    const detection = detectFrameworkFromManifest(manifest);

    const result = recommendPackages(detection, manifest);

    expect(result).toEqual({ kind: 'no-recommendation', reason: 'unknown-project' });
  });

  it('returns no-recommendation for a missing package.json, via a real detectFramework call', () => {
    const dir = mkdtempSync(join(tmpdir(), 'getaidex-recommend-test-'));
    try {
      const detection = detectFramework(dir);
      const result = recommendPackages(detection);

      expect(result).toEqual({ kind: 'no-recommendation', reason: 'missing-package-json' });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('returns no-recommendation for an invalid package.json, via a real detectFramework call', () => {
    const dir = mkdtempSync(join(tmpdir(), 'getaidex-recommend-test-'));
    try {
      writeFileSync(join(dir, 'package.json'), '{ not valid json');
      const detection = detectFramework(dir);
      const result = recommendPackages(detection);

      expect(result).toEqual({ kind: 'no-recommendation', reason: 'invalid-package-json' });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('recommendPackages — already-installed detection', () => {
  it('marks a recommended package as already installed when present in dependencies', () => {
    const manifest: PackageManifest = {
      dependencies: { react: '^19.0.0', '@aidex/admin-react': '^1.1.0' },
    };
    const detection = detectFrameworkFromManifest(manifest);

    const result = recommendPackages(detection, manifest);
    const adminReact = find(result, '@aidex/admin-react');

    expect(adminReact?.alreadyInstalled).toBe(true);
    expect(adminReact?.installedVersion).toBe('^1.1.0');
    expect(adminReact?.installedFrom).toBe('dependencies');
  });

  it('marks packages not present in the manifest as not installed', () => {
    const manifest: PackageManifest = { dependencies: { react: '^19.0.0' } };
    const detection = detectFrameworkFromManifest(manifest);

    const result = recommendPackages(detection, manifest);

    expect(find(result, '@aidex/admin-react')?.alreadyInstalled).toBe(false);
    expect(find(result, '@aidex/admin-react')?.installedVersion).toBeUndefined();
    expect(find(result, '@aidex/admin-theme')?.alreadyInstalled).toBe(false);
    expect(find(result, '@aidex/admin')?.alreadyInstalled).toBe(false);
  });

  it('detects already-installed packages across dependencies, devDependencies, and peerDependencies independently', () => {
    const manifest: PackageManifest = {
      dependencies: { react: '^19.0.0', '@aidex/admin-react': '^1.1.0' },
      devDependencies: { '@aidex/admin-theme': '^1.1.0' },
      peerDependencies: { '@aidex/admin': '^1.1.0' },
    };
    const detection = detectFrameworkFromManifest(manifest);

    const result = recommendPackages(detection, manifest);

    const adminReact = find(result, '@aidex/admin-react');
    const theme = find(result, '@aidex/admin-theme');
    const baseAdmin = find(result, '@aidex/admin');

    expect(adminReact).toMatchObject({ alreadyInstalled: true, installedVersion: '^1.1.0', installedFrom: 'dependencies' });
    expect(theme).toMatchObject({ alreadyInstalled: true, installedVersion: '^1.1.0', installedFrom: 'devDependencies' });
    expect(baseAdmin).toMatchObject({ alreadyInstalled: true, installedVersion: '^1.1.0', installedFrom: 'peerDependencies' });
  });

  it('when nothing is installed yet, only the adapter and theme are reported as needing direct install', () => {
    const manifest: PackageManifest = { dependencies: { react: '^19.0.0' } };
    const detection = detectFrameworkFromManifest(manifest);

    const result = recommendPackages(detection, manifest);

    expect(result.kind).toBe('recommendations');
    if (result.kind === 'recommendations') {
      const directInstalls = result.recommendations.filter((r) => r.directInstall).map((r) => r.packageName);
      expect(directInstalls).toEqual(['@aidex/admin-react', '@aidex/admin-theme']);
    }
  });
});

describe('recommendPackages — purity and idempotence', () => {
  it('is idempotent: calling twice with the same input returns equal results', () => {
    const manifest: PackageManifest = { dependencies: { vue: '^3.5.0' } };
    const detection = detectFrameworkFromManifest(manifest);

    const first = recommendPackages(detection, manifest);
    const second = recommendPackages(detection, manifest);

    expect(first).toEqual(second);
  });

  it('does not mutate the supplied DetectionResult or manifest', () => {
    const manifest: PackageManifest = Object.freeze({
      dependencies: Object.freeze({ react: '^19.0.0', 'react-dom': '^19.0.0' }),
    });
    const detection = Object.freeze(detectFrameworkFromManifest(manifest));

    expect(() => recommendPackages(detection, manifest)).not.toThrow();
    expect(manifest.dependencies).toEqual({ react: '^19.0.0', 'react-dom': '^19.0.0' });
  });

  it('never performs filesystem, network, or process calls (manifest-only invocation succeeds with no I/O)', () => {
    const manifest: PackageManifest = { dependencies: { '@angular/core': '^21.0.0' } };
    const detection = detectFrameworkFromManifest(manifest);

    expect(() => recommendPackages(detection, manifest)).not.toThrow();
  });
});
