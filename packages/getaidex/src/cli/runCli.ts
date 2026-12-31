import { join } from 'node:path';
import { readProjectFile } from '../write/projectFiles.js';
import { runDoctor } from './doctor.js';
import { runBlueprint } from '../blueprint/runBlueprint.js';
import { detectFramework } from '../detect/detectFramework.js';
import { loadPackageManifest } from '../detect/package-json.js';
import { recommendPackages } from '../recommend/recommendPackages.js';
import { applyRecommendations } from '../write/applyRecommendations.js';
import { detectPackageManager } from '../write/packageManager.js';
import { VERSION } from '../index.js';
import { OFFICIAL_SKILLS } from '../skills/manifest.js';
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

  if (command === 'doctor') {
    const findings = runDoctor(io.cwd());
    io.write(argv.includes('--json') ? `${JSON.stringify(findings, null, 2)}\n` :
      findings.map((finding) => `[${finding.severity}/${finding.status}] ${finding.evidence} ${finding.remediation}\n`).join(''));
    return;
  }

  if (command === 'blueprint') {
    await runBlueprint(argv.slice(1), io);
    return;
  }

  if (command === 'skills' && argv[1] === 'uninstall') {
    const confirmed = await io.confirm('Remove unchanged official Aidex skills from this project? [y/N] ');
    const result = await uninstallOfficialSkills(io.cwd(), confirmed);
    io.write(`\nSkills removed: ${result.removed.join(', ') || 'none'}${result.skipped.length ? `; skipped: ${result.skipped.join(', ')}` : ''}\n`);
    return;
  }

  if (command !== 'init') {
    io.write(`${formatUnknownCommand(/^[a-z-]{1,30}$/.test(command) ? command : '(hidden)')}\n`);
    io.exit(1);
    return;
  }

  const projectRoot = io.cwd();
  const installSkills = argv.includes('--skills');
  const dryRun = argv.includes('--dry-run');
  let expected: string | undefined;
  try { expected = readProjectFile(join(projectRoot, 'package.json')).text; } catch { /* Detection reports unavailable manifests. */ }
  const detection = detectFramework(projectRoot);
  const applySkills = async () => {
    if (!installSkills) return;
    io.write(`Official skill targets:\n${OFFICIAL_SKILLS.map((skill) => `  .agents/skills/${skill.name}/SKILL.md`).join('\n')}\n`);
    if (dryRun) return;
    const confirmed = await io.confirm('Install official Aidex skills locally? [y/N] ');
    const result = await installOfficialSkills(projectRoot, confirmed);
    io.write(`Skills installed: ${result.installed.join(', ') || 'none'}${result.conflicts.length ? `; conflicts: ${result.conflicts.join(', ')}` : ''}\n`);
  };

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
    await applySkills();
    return;
  }

  const notInstalled = recommendation.recommendations.filter((rec) => rec.directInstall && !rec.alreadyInstalled);

  if (notInstalled.length === 0) {
    io.write(`${formatAlreadyConfigured(recommendation)}\n`);
    await applySkills();
    return;
  }

  io.write(`${formatInitReport(recommendation, VERSION)}\n`);

  if (dryRun) { await applySkills(); return; }
  if (expected === undefined) { io.write('Cannot safely read package.json.\n'); return; }
  const confirmed = await io.confirm('\nApply these changes? [y/N] ');
  io.write('\n');

  if (!confirmed) {
    io.write(formatDeclined());
    io.write('\n');
    return;
  }

  const result = applyRecommendations(projectRoot, recommendation.recommendations, VERSION, expected);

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
  await applySkills();
}
