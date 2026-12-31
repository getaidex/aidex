import type { DetectionResult, Framework, FrameworkSignal } from '../detect/types.js';
import type { FrameworkRecommendationResult, NoRecommendationResult, PackageRecommendation } from '../recommend/types.js';
import type { AppliedResult, PackageManagerDetection, WriteFailedResult } from '../write/types.js';

const HEADER = 'Aidex Project Setup';

const FRAMEWORK_LABELS: Readonly<Record<Framework, string>> = {
  react: 'React',
  angular: 'Angular',
  vue: 'Vue',
  'web-components': 'Web Components',
};

function joinSections(sections: readonly (readonly string[])[]): string {
  return sections
    .filter((section) => section.length > 0)
    .map((section) => section.join('\n'))
    .join('\n\n');
}

export function formatUsage(): string {
  return joinSections([
    ['Usage: getaidex <command>'],
    ['Commands:', '  init [--dry-run] [--skills]    Preview Aidex project changes', '  blueprint --help              Plan or review an engineering blueprint', '  doctor [--json]               Inspect the local environment', '  skills uninstall              Remove unchanged installer-owned skills'],
  ]);
}

export function formatUnknownCommand(command: string): string {
  return joinSections([[`Unknown command: ${command}`], [formatUsage()]]);
}

function detectionBlock(framework: Framework, signals: readonly FrameworkSignal[]): readonly string[] {
  const lines = [`✓ ${FRAMEWORK_LABELS[framework]} detected`];
  for (const signal of signals) {
    const version = typeof signal.version === 'string' && /^[0-9v^~<>=.*xX| -]{1,80}$/.test(signal.version)
      ? signal.version : '(dependency spec hidden)';
    lines.push(`  Found ${signal.package} ${version} in ${signal.source}`);
  }
  return lines;
}

function recommendedIntegrationBlock(direct: readonly PackageRecommendation[]): readonly string[] {
  const lines: string[] = ['Recommended Aidex integration:', ''];
  direct.forEach((rec, index) => {
    lines.push(`  ${rec.packageName}`);
    lines.push(`  ${rec.reason}`);
    if (index < direct.length - 1) lines.push('');
  });
  return lines;
}

function alreadyInstalledBlock(installed: readonly PackageRecommendation[]): readonly string[] {
  return installed.map((rec) => `✓ ${rec.packageName} already installed`);
}

function transitiveBlock(transitive: readonly PackageRecommendation[]): readonly string[] {
  return transitive.map((rec) => rec.reason);
}

function proposedChangesBlock(notInstalled: readonly PackageRecommendation[], version: string): readonly string[] {
  if (notInstalled.length === 0) return [];
  const lines = ['Proposed package.json changes:', ''];
  for (const rec of notInstalled) {
    lines.push(`  + "${rec.packageName}": "^${version}"`);
  }
  return lines;
}

/** The full preview report for a detected framework with at least one package still to install. */
export function formatInitReport(recommendation: FrameworkRecommendationResult, version: string): string {
  const direct = recommendation.recommendations.filter((rec) => rec.directInstall);
  const notInstalled = direct.filter((rec) => !rec.alreadyInstalled);
  const alreadyInstalled = direct.filter((rec) => rec.alreadyInstalled);
  const transitive = recommendation.recommendations.filter((rec) => !rec.directInstall);

  return joinSections([
    [HEADER],
    detectionBlock(recommendation.framework, recommendation.signals),
    recommendedIntegrationBlock(direct),
    alreadyInstalledBlock(alreadyInstalled),
    transitiveBlock(transitive),
    proposedChangesBlock(notInstalled, version),
  ]);
}

/** Everything the framework's adapter recommends is already installed — nothing to propose. */
export function formatAlreadyConfigured(recommendation: FrameworkRecommendationResult): string {
  return joinSections([
    [HEADER],
    detectionBlock(recommendation.framework, recommendation.signals),
    ['✓ Aidex is already configured for this project.', 'No changes required.'],
  ]);
}

function unsupportedBody(detection: DetectionResult, recommendation: NoRecommendationResult): readonly string[] {
  if (recommendation.reason === 'unknown-project') {
    return [
      'No supported frontend framework was detected in this project.',
      'Aidex currently recognizes React, Angular, Vue, and Web Components (via Lit).',
      '',
      'No package recommendation is available.',
    ];
  }

  if (recommendation.reason === 'missing-package-json') {
    const path = detection.kind === 'missing-package-json' ? detection.path : 'package.json';
    return [
      'No package.json was found at:',
      `  ${path}`,
      '',
      'Run npx getaidex init from the root of an npm project.',
    ];
  }

  const path = detection.kind === 'invalid-package-json' ? detection.path : 'package.json';
  const reason = detection.kind === 'invalid-package-json' ? detection.reason : 'Unknown parse error';
  return [
    'package.json exists but could not be parsed:',
    `  ${path}`,
    `  ${reason}`,
    '',
    'Fix the JSON syntax and run npx getaidex init again.',
  ];
}

/** Covers all three no-recommendation cases: unknown framework, missing package.json, invalid package.json. */
export function formatUnsupportedProject(detection: DetectionResult, recommendation: NoRecommendationResult): string {
  return joinSections([[HEADER], unsupportedBody(detection, recommendation)]);
}

export function formatApplySuccess(result: AppliedResult, packageManager: PackageManagerDetection): string {
  const changes = ['Updated package.json:', ''];
  for (const addition of result.additions) {
    changes.push(`  + "${addition.packageName}": "${addition.version}"`);
  }

  const nextStep =
    packageManager.manager === 'unknown'
      ? [packageManager.installCommand]
      : ['Run the following to install:', '', `  ${packageManager.installCommand}`];

  return joinSections([changes, nextStep]);
}

export function formatApplyFailure(result: WriteFailedResult): string {
  return joinSections([
    ['Failed to update package.json:', `  ${result.path}`, `  ${result.error}`],
    ['No changes were made.'],
  ]);
}

export function formatDeclined(): string {
  return 'No changes made.';
}
