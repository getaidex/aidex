import { describe, expect, it } from 'vitest';
import { detectFrameworkFromManifest } from '../detect/detectFramework.js';
import type { DetectionResult, PackageManifest } from '../detect/types.js';
import { recommendPackages } from '../recommend/recommendPackages.js';
import type { FrameworkRecommendationResult, NoRecommendationResult } from '../recommend/types.js';
import {
  formatAlreadyConfigured,
  formatApplyFailure,
  formatApplySuccess,
  formatDeclined,
  formatInitReport,
  formatUnknownCommand,
  formatUnsupportedProject,
  formatUsage,
} from './format.js';

function recommendationFor(manifest: PackageManifest): FrameworkRecommendationResult {
  const detection = detectFrameworkFromManifest(manifest);
  const recommendation = recommendPackages(detection, manifest);
  if (recommendation.kind !== 'recommendations') {
    throw new Error('expected a framework recommendation in this fixture');
  }
  return recommendation;
}

describe('formatUsage / formatUnknownCommand', () => {
  it('usage mentions the init command', () => {
    expect(formatUsage()).toContain('init');
    expect(formatUsage()).toContain('getaidex');
  });

  it('unknown command echoes the command and still shows usage', () => {
    const output = formatUnknownCommand('bogus');
    expect(output).toContain('Unknown command: bogus');
    expect(output).toContain('Usage: getaidex <command>');
  });
});

describe('formatInitReport — React', () => {
  const manifest: PackageManifest = { dependencies: { react: '^19.1.0', 'react-dom': '^19.1.0' } };
  const recommendation = recommendationFor(manifest);
  const output = formatInitReport(recommendation, '1.1.0');

  it('shows the header and the detected framework with its signal', () => {
    expect(output).toContain('Aidex Project Setup');
    expect(output).toContain('✓ React detected');
    expect(output).toContain('Found react ^19.1.0 in dependencies');
  });

  it('lists both direct-install recommendations with their real reason text', () => {
    expect(output).toContain('@aidex/admin-react');
    expect(output).toContain('@aidex/admin-theme');
    expect(output).toContain(recommendation.recommendations[0]?.reason);
  });

  it('mentions @aidex/admin as transitive, not as something to install directly', () => {
    expect(output).toContain('already depends on @aidex/admin');
    expect(output).not.toMatch(/\+\s+"@aidex\/admin":/);
  });

  it('proposes both packages as additions when neither is installed', () => {
    expect(output).toContain('Proposed package.json changes:');
    expect(output).toContain('+ "@aidex/admin-react": "^1.1.0"');
    expect(output).toContain('+ "@aidex/admin-theme": "^1.1.0"');
  });

  it('never hardcodes an arbitrary version like "latest"', () => {
    expect(output).not.toContain('"latest"');
  });
});

describe('formatInitReport — Angular / Vue / Web Components', () => {
  it('Angular', () => {
    const recommendation = recommendationFor({ dependencies: { '@angular/core': '^21.0.0' } });
    const output = formatInitReport(recommendation, '1.1.0');
    expect(output).toContain('✓ Angular detected');
    expect(output).toContain('+ "@aidex/admin-angular": "^1.1.0"');
    expect(output).toContain('+ "@aidex/admin-theme": "^1.1.0"');
  });

  it('Vue', () => {
    const recommendation = recommendationFor({ dependencies: { vue: '^3.5.0' } });
    const output = formatInitReport(recommendation, '1.1.0');
    expect(output).toContain('✓ Vue detected');
    expect(output).toContain('+ "@aidex/admin-vue": "^1.1.0"');
    expect(output).toContain('+ "@aidex/admin-theme": "^1.1.0"');
  });

  it('Web Components', () => {
    const recommendation = recommendationFor({ dependencies: { lit: '^3.0.0' } });
    const output = formatInitReport(recommendation, '1.1.0');
    expect(output).toContain('✓ Web Components detected');
    expect(output).toContain('+ "@aidex/admin-elements": "^1.1.0"');
    expect(output).toContain('+ "@aidex/admin-theme": "^1.1.0"');
  });
});

describe('formatInitReport — already-installed packages', () => {
  it('marks an already-installed direct dependency instead of proposing it again', () => {
    const manifest: PackageManifest = {
      dependencies: { react: '^19.0.0', '@aidex/admin-react': '^1.1.0' },
    };
    const recommendation = recommendationFor(manifest);
    const output = formatInitReport(recommendation, '1.1.0');

    expect(output).toContain('✓ @aidex/admin-react already installed');
    expect(output).not.toMatch(/\+\s+"@aidex\/admin-react":/);
    expect(output).toContain('+ "@aidex/admin-theme": "^1.1.0"');
  });
});

describe('formatAlreadyConfigured', () => {
  it('reports that Aidex is already fully configured', () => {
    const manifest: PackageManifest = {
      dependencies: {
        react: '^19.0.0',
        '@aidex/admin-react': '^1.1.0',
        '@aidex/admin-theme': '^1.1.0',
      },
    };
    const recommendation = recommendationFor(manifest);
    const output = formatAlreadyConfigured(recommendation);

    expect(output).toContain('✓ React detected');
    expect(output).toContain('✓ Aidex is already configured for this project.');
    expect(output).toContain('No changes required.');
  });
});

describe('formatUnsupportedProject', () => {
  it('unknown framework explains no recommendation is available', () => {
    const detection: DetectionResult = { kind: 'unknown' };
    const recommendation: NoRecommendationResult = { kind: 'no-recommendation', reason: 'unknown-project' };
    const output = formatUnsupportedProject(detection, recommendation);

    expect(output).toContain('No supported frontend framework was detected');
    expect(output).toContain('No package recommendation is available.');
  });

  it('missing package.json includes the path that was checked', () => {
    const detection: DetectionResult = { kind: 'missing-package-json', path: '/tmp/example/package.json' };
    const recommendation: NoRecommendationResult = { kind: 'no-recommendation', reason: 'missing-package-json' };
    const output = formatUnsupportedProject(detection, recommendation);

    expect(output).toContain('No package.json was found at:');
    expect(output).toContain('/tmp/example/package.json');
  });

  it('invalid package.json includes the path and the parse reason', () => {
    const detection: DetectionResult = {
      kind: 'invalid-package-json',
      path: '/tmp/example/package.json',
      reason: 'Unexpected token in JSON',
    };
    const recommendation: NoRecommendationResult = { kind: 'no-recommendation', reason: 'invalid-package-json' };
    const output = formatUnsupportedProject(detection, recommendation);

    expect(output).toContain('could not be parsed');
    expect(output).toContain('/tmp/example/package.json');
    expect(output).toContain('Unexpected token in JSON');
  });
});

describe('formatApplySuccess', () => {
  it('lists each addition and the install command for a known package manager', () => {
    const output = formatApplySuccess(
      {
        kind: 'applied',
        path: '/tmp/project/package.json',
        additions: [{ packageName: '@aidex/admin-react', version: '^1.1.0' }],
      },
      { manager: 'pnpm', installCommand: 'pnpm install' }
    );

    expect(output).toContain('Updated package.json:');
    expect(output).toContain('+ "@aidex/admin-react": "^1.1.0"');
    expect(output).toContain('pnpm install');
  });

  it('falls back to a generic instruction when the package manager is unknown', () => {
    const output = formatApplySuccess(
      { kind: 'applied', path: '/tmp/project/package.json', additions: [] },
      { manager: 'unknown', installCommand: 'Install the added dependencies with your package manager.' }
    );

    expect(output).toContain('Install the added dependencies with your package manager.');
  });
});

describe('formatApplyFailure', () => {
  it('reports the path and the error, and never claims success', () => {
    const output = formatApplyFailure({
      kind: 'write-failed',
      path: '/tmp/project/package.json',
      error: 'EACCES: permission denied',
    });

    expect(output).toContain('Failed to update package.json:');
    expect(output).toContain('/tmp/project/package.json');
    expect(output).toContain('EACCES: permission denied');
    expect(output).toContain('No changes were made.');
  });
});

describe('formatDeclined', () => {
  it('is a short, neutral message', () => {
    expect(formatDeclined()).toBe('No changes made.');
  });
});
