import { detectFramework } from '../detect/detectFramework.js';
import { loadPackageManifest } from '../detect/package-json.js';
import { recommendPackages } from '../recommend/recommendPackages.js';
import { applyRecommendations } from '../write/applyRecommendations.js';
import { detectPackageManager } from '../write/packageManager.js';
import { VERSION } from '../index.js';
import { installOfficialSkills, uninstallOfficialSkills } from '../skills/installSkills.js';
import type { CliIO } from './io.js';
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

export async function runCli(argv: readonly string[], io: CliIO): Promise<void> {
  const command = argv[0];

  if (command === undefined) {
    io.write(`${formatUsage()}\n`);
    io.exit(0);
    return;
  }

  if (command === 'skills' && argv[1] === 'uninstall') {
    const confirmed = await io.confirm('Remove unchanged official Aidex skills from this project? [y/N] ');
    const result = await uninstallOfficialSkills(io.cwd(), confirmed);
    io.write(`\nSkills removed: ${result.removed.join(', ') || 'none'}${result.skipped.length ? `; skipped: ${result.skipped.join(', ')}` : ''}\n`);
    return;
  }

  if (command !== 'init') {
    io.write(`${formatUnknownCommand(command)}\n`);
    io.exit(1);
    return;
  }

  const projectRoot = io.cwd();
  const installSkills = argv.includes('--skills');
  const detection = detectFramework(projectRoot);

  // detectFramework() already returns a structured, never-throwing result;
  // recommendPackages() additionally needs the raw manifest (not just the
  // detection result) to check which recommended packages are already
  // installed. Both reads target the same package.json — that's expected,
  // not a duplication of detection logic: detectFramework is still the one
  // and only place framework detection happens.
  const manifestResult = loadPackageManifest(projectRoot);
  const manifest = manifestResult.kind === 'ok' ? manifestResult.manifest : undefined;
  const recommendation = recommendPackages(detection, manifest);

  if (recommendation.kind === 'no-recommendation') {
    io.write(`${formatUnsupportedProject(detection, recommendation)}\n`);
    if (installSkills) {
      const confirmed = await io.confirm('\nInstall official Aidex skills locally? [y/N] ');
      const result = await installOfficialSkills(projectRoot, confirmed);
      io.write(`\nSkills installed: ${result.installed.join(', ') || 'none'}${result.conflicts.length ? `; conflicts: ${result.conflicts.join(', ')}` : ''}\n`);
    }
    return;
  }

  const notInstalled = recommendation.recommendations.filter((rec) => rec.directInstall && !rec.alreadyInstalled);

  if (notInstalled.length === 0) {
    io.write(`${formatAlreadyConfigured(recommendation)}\n`);
    if (installSkills) {
      const confirmed = await io.confirm('\nInstall official Aidex skills locally? [y/N] ');
      const result = await installOfficialSkills(projectRoot, confirmed);
      io.write(`\nSkills installed: ${result.installed.join(', ') || 'none'}${result.conflicts.length ? `; conflicts: ${result.conflicts.join(', ')}` : ''}\n`);
    }
    return;
  }

  io.write(`${formatInitReport(recommendation, VERSION)}\n`);

  const confirmed = await io.confirm('\nApply these changes? [y/N] ');
  io.write('\n');

  if (!confirmed) {
    io.write(formatDeclined());
    io.write('\n');
    return;
  }

  const result = applyRecommendations(projectRoot, recommendation.recommendations, VERSION);

  if (result.kind === 'write-failed') {
    io.write(formatApplyFailure(result));
    io.write('\n');
    return;
  }

  if (result.kind === 'no-changes') {
    // Unreachable given the notInstalled.length > 0 guard above — kept so
    // ApplyResult stays exhaustively handled here rather than assumed away.
    io.write(formatDeclined());
    io.write('\n');
    return;
  }

  io.write(formatApplySuccess(result, detectPackageManager(projectRoot)));
  io.write('\n');
}
