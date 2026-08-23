import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { PackageManagerDetection, PackageManagerName } from './types.js';

// Read-only lockfile presence checks — never a guess, never a spawned
// process. Order matters only in the (rare) case more than one lockfile
// exists in the same directory; pnpm/npm/yarn/bun is a reasonable,
// deterministic tie-break.
const LOCKFILE_SIGNALS: readonly { readonly file: string; readonly manager: PackageManagerName }[] = [
  { file: 'pnpm-lock.yaml', manager: 'pnpm' },
  { file: 'package-lock.json', manager: 'npm' },
  { file: 'yarn.lock', manager: 'yarn' },
  { file: 'bun.lockb', manager: 'bun' },
];

const INSTALL_COMMANDS: Readonly<Record<PackageManagerName, string>> = {
  pnpm: 'pnpm install',
  npm: 'npm install',
  yarn: 'yarn install',
  bun: 'bun install',
};

const GENERIC_INSTRUCTION = 'Install the added dependencies with your package manager.';

export function detectPackageManager(projectRoot: string): PackageManagerDetection {
  for (const { file, manager } of LOCKFILE_SIGNALS) {
    if (existsSync(join(projectRoot, file))) {
      return { manager, installCommand: INSTALL_COMMANDS[manager] };
    }
  }
  return { manager: 'unknown', installCommand: GENERIC_INSTRUCTION };
}
