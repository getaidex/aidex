import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { detectPackageManager } from '../write/packageManager.js';

export interface InstallationFinding {
  readonly id: string;
  readonly domain: 'installation-integrity' | 'runtime-compatibility';
  readonly severity: 'info' | 'warning' | 'error';
  readonly evidence: string;
  readonly status: 'confirmed' | 'unknown' | 'not-assessed';
  readonly remediation: string;
  readonly assessedAt: string;
}

const nativePackages = [
  ['rollup', '@rollup/rollup'],
  ['rolldown', '@rolldown/binding'],
  ['lightningcss', 'lightningcss'],
  ['esbuild', '@esbuild'],
] as const;

export function inspectInstallation(
  root: string,
  runtime: { platform: NodeJS.Platform; arch: string; node: string; translated?: boolean; agent?: string }
): InstallationFinding[] {
  const findings: InstallationFinding[] = [];
  const assessedAt = new Date().toISOString();
  const add = (id: string, severity: InstallationFinding['severity'], evidence: string, remediation: string,
    status: InstallationFinding['status'] = 'confirmed', domain: InstallationFinding['domain'] = 'installation-integrity') => {
    findings.push({ id, domain, severity, evidence, remediation, status, assessedAt });
  };
  const [major, minor] = runtime.node.split('.').map(Number);
  const supported = major > 20 || (major === 20 && minor >= 19);
  add('node-runtime', supported ? 'info' : 'error', `Node ${runtime.node}, ${runtime.platform}/${runtime.arch}`,
    supported ? 'Use the same runtime architecture for installation and execution.' : 'Use Node 20.19 or newer.', 'confirmed', 'runtime-compatibility');
  if (runtime.platform === 'darwin') {
    add('macos-translation', runtime.translated ? 'warning' : 'info',
      runtime.translated === undefined ? 'Rosetta status unavailable.' : `Rosetta translation: ${runtime.translated ? 'active' : 'inactive'}.`,
      'Use a native terminal and match the architecture used to install dependencies.', runtime.translated === undefined ? 'unknown' : 'confirmed');
  }

  const manager = detectPackageManager(root).manager;
  const agent = /^(pnpm|npm|yarn|bun)\/(\d+)(?:\.\d+)*/.exec(runtime.agent ?? '');
  if (!agent) {
    add('package-manager', 'info', `Lockfile manager: ${manager}. Running manager version unavailable.`, 'Check your package manager version locally.', 'unknown');
  } else if (manager !== 'unknown' && agent[1] !== manager) {
    add('package-manager', 'warning', `Running ${agent[1]} with a ${manager} lockfile.`, 'Use the package manager that owns the existing lockfile.');
  } else if (agent[1] === 'pnpm' && Number(agent[2]) < 9) {
    add('package-manager', 'warning', 'pnpm is below the Aidex workspace minimum of 9.', 'Use the project-approved pnpm version.');
  }

  const modules = join(root, 'node_modules');
  if (!existsSync(modules)) {
    add('dependencies-missing', 'warning', 'No local node_modules directory.', 'If this project uses node_modules, restore from its existing lockfile.');
  } else if (runtime.platform === 'darwin') {
    let entries: string[] = [];
    try { entries = readdirSync(join(modules, '.pnpm')); } catch { /* Flat layouts are checked below. */ }
    const installed = (name: string) => entries.some((entry) => entry.startsWith(`${name.replace('/', '+')}@`))
      || existsSync(join(modules, name, 'package.json'));
    for (const [name, prefix] of nativePackages) {
      if (!installed(name)) continue;
      const base = prefix === '@esbuild' ? `${prefix}/darwin` : `${prefix}-darwin`;
      if (installed(`${base}-${runtime.arch}`)) continue;
      const other = runtime.arch === 'arm64' ? 'x64' : 'arm64';
      if (installed(`${base}-${other}`)) {
        add(`native-${name}`, 'error', `${name} has a ${other} package but no ${runtime.arch} package in the inspected layout.`,
          'Preserve the existing tree and restore the locked native packages using the intended runtime architecture.');
      } else {
        add(`native-${name}`, 'warning', `No matching native package for ${name} was found in the inspected layout.`,
          'Check optional dependency selection and restore the locked platform package if needed.', 'unknown');
      }
    }
  }
  add('browser-entry-points', 'info', 'Bundle compatibility was not assessed.',
    'Use server entry points for local execution and file persistence. Verify browser imports with your bundler.', 'not-assessed', 'runtime-compatibility');
  return findings;
}

export function runDoctor(root: string): InstallationFinding[] {
  let translated: boolean | undefined;
  if (process.platform === 'darwin') {
    try {
      const value = execFileSync('/usr/sbin/sysctl', ['-in', 'sysctl.proc_translated'], {
        timeout: 1000, encoding: 'utf8', env: {}, stdio: ['ignore', 'pipe', 'ignore'],
      }).trim();
      if (value === '0' || value === '1') translated = value === '1';
    } catch { /* Some native macOS environments do not expose this setting. */ }
  }
  return inspectInstallation(root, { platform: process.platform, arch: process.arch, node: process.versions.node,
    translated, agent: process.env.npm_config_user_agent });
}
