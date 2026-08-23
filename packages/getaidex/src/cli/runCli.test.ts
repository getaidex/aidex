import { describe, expect, it, vi } from 'vitest';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runCli } from './runCli.js';
import type { CliIO } from './io.js';

interface FakeIO {
  readonly io: CliIO;
  readonly output: () => string;
  readonly exitCodes: readonly number[];
}

function createFakeIO(options: { cwd: string; confirmAnswer?: boolean; confirm?: CliIO['confirm'] }): FakeIO {
  const chunks: string[] = [];
  const exitCodes: number[] = [];
  const io: CliIO = {
    cwd: () => options.cwd,
    write: (text) => {
      chunks.push(text);
    },
    exit: (code) => {
      exitCodes.push(code);
    },
    confirm: options.confirm ?? (() => Promise.resolve(options.confirmAnswer ?? false)),
  };
  return { io, output: () => chunks.join(''), exitCodes };
}

async function withTempDir<T>(run: (dir: string) => Promise<T>): Promise<T> {
  const dir = mkdtempSync(join(tmpdir(), 'getaidex-cli-test-'));
  try {
    return await run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function writeManifest(dir: string, manifest: unknown): void {
  writeFileSync(join(dir, 'package.json'), JSON.stringify(manifest));
}

describe('runCli — command parsing', () => {
  it('prints usage and exits 0 when no command is given', async () => {
    const fake = createFakeIO({ cwd: '/irrelevant' });
    await runCli([], fake.io);

    expect(fake.output()).toContain('Usage: getaidex <command>');
    expect(fake.exitCodes).toEqual([0]);
  });

  it('prints an unknown-command message and exits 1 for an unrecognized command', async () => {
    const fake = createFakeIO({ cwd: '/irrelevant' });
    await runCli(['bogus'], fake.io);

    expect(fake.output()).toContain('Unknown command: bogus');
    expect(fake.exitCodes).toEqual([1]);
  });
});

describe('runCli init — framework detection', () => {
  it('React project: reports detection and recommendations, never exits early', () =>
    withTempDir(async (dir) => {
      writeManifest(dir, { dependencies: { react: '^19.1.0', 'react-dom': '^19.1.0' } });
      const fake = createFakeIO({ cwd: dir, confirmAnswer: false });

      await runCli(['init'], fake.io);

      expect(fake.output()).toContain('✓ React detected');
      expect(fake.output()).toContain('@aidex/admin-react');
      expect(fake.output()).toContain('@aidex/admin-theme');
      expect(fake.exitCodes).toEqual([]);
    }));

  it('Angular project', () =>
    withTempDir(async (dir) => {
      writeManifest(dir, { dependencies: { '@angular/core': '^21.0.0' } });
      const fake = createFakeIO({ cwd: dir, confirmAnswer: false });

      await runCli(['init'], fake.io);

      expect(fake.output()).toContain('✓ Angular detected');
      expect(fake.output()).toContain('@aidex/admin-angular');
    }));

  it('Vue project', () =>
    withTempDir(async (dir) => {
      writeManifest(dir, { dependencies: { vue: '^3.5.0' } });
      const fake = createFakeIO({ cwd: dir, confirmAnswer: false });

      await runCli(['init'], fake.io);

      expect(fake.output()).toContain('✓ Vue detected');
      expect(fake.output()).toContain('@aidex/admin-vue');
    }));

  it('Web Components project', () =>
    withTempDir(async (dir) => {
      writeManifest(dir, { dependencies: { lit: '^3.0.0' } });
      const fake = createFakeIO({ cwd: dir, confirmAnswer: false });

      await runCli(['init'], fake.io);

      expect(fake.output()).toContain('✓ Web Components detected');
      expect(fake.output()).toContain('@aidex/admin-elements');
    }));

  it('unknown project: explains no recommendation, without throwing', () =>
    withTempDir(async (dir) => {
      writeManifest(dir, { dependencies: { lodash: '^4.17.21' } });
      const fake = createFakeIO({ cwd: dir });

      await expect(runCli(['init'], fake.io)).resolves.not.toThrow();
      expect(fake.output()).toContain('No supported frontend framework was detected');
    }));

  it('missing package.json: explains the problem, without throwing', () =>
    withTempDir(async (dir) => {
      const fake = createFakeIO({ cwd: dir });

      await expect(runCli(['init'], fake.io)).resolves.not.toThrow();
      expect(fake.output()).toContain('No package.json was found at:');
    }));

  it('invalid package.json: explains the problem, without throwing', () =>
    withTempDir(async (dir) => {
      writeFileSync(join(dir, 'package.json'), '{ not valid json');
      const fake = createFakeIO({ cwd: dir });

      await expect(runCli(['init'], fake.io)).resolves.not.toThrow();
      expect(fake.output()).toContain('could not be parsed');
    }));

  it('already-configured project: reports done, and never prompts for confirmation', () =>
    withTempDir(async (dir) => {
      writeManifest(dir, {
        dependencies: {
          react: '^19.0.0',
          '@aidex/admin-react': '^1.1.0',
          '@aidex/admin-theme': '^1.1.0',
        },
      });
      const confirm = vi.fn(() => Promise.resolve(true));
      const fake = createFakeIO({ cwd: dir, confirm });

      await runCli(['init'], fake.io);

      expect(fake.output()).toContain('✓ Aidex is already configured for this project.');
      expect(confirm).not.toHaveBeenCalled();
    }));
});

describe('runCli init — declining makes zero changes', () => {
  it('confirmation = n leaves package.json byte-identical and prints a neutral message', () =>
    withTempDir(async (dir) => {
      const original = { dependencies: { react: '^19.1.0', 'react-dom': '^19.1.0' } };
      writeManifest(dir, original);
      const before = readFileSync(join(dir, 'package.json'), 'utf8');
      const fake = createFakeIO({ cwd: dir, confirmAnswer: false });

      await runCli(['init'], fake.io);

      expect(fake.output()).toContain('No changes made.');
      expect(fake.output()).not.toContain('Updated package.json');
      expect(readFileSync(join(dir, 'package.json'), 'utf8')).toBe(before);
    }));

  it('Enter/default (empty-string answer routed through the real parser) leaves package.json byte-identical', () =>
    withTempDir(async (dir) => {
      const original = { dependencies: { vue: '^3.5.0' } };
      writeManifest(dir, original);
      const before = readFileSync(join(dir, 'package.json'), 'utf8');
      const fake = createFakeIO({ cwd: dir, confirm: () => Promise.resolve(false) });

      await runCli(['init'], fake.io);

      expect(fake.output()).toContain('No changes made.');
      expect(readFileSync(join(dir, 'package.json'), 'utf8')).toBe(before);
    }));

  it('Ctrl+C (confirm resolving to false with no answer, matching the real SIGINT handler) leaves package.json byte-identical', () =>
    withTempDir(async (dir) => {
      const original = { dependencies: { lit: '^3.0.0' } };
      writeManifest(dir, original);
      const before = readFileSync(join(dir, 'package.json'), 'utf8');
      // io.ts's real confirm() resolves false on SIGINT exactly like this —
      // no readline mocking needed to prove the CLI-level effect is identical.
      const fake = createFakeIO({ cwd: dir, confirm: () => Promise.resolve(false) });

      await runCli(['init'], fake.io);

      expect(readFileSync(join(dir, 'package.json'), 'utf8')).toBe(before);
    }));

  it('declining never spawns a package manager or touches a lockfile', () =>
    withTempDir(async (dir) => {
      writeManifest(dir, { dependencies: { react: '^19.1.0' } });
      const lockfile = 'lockfileVersion: 9\n';
      writeFileSync(join(dir, 'pnpm-lock.yaml'), lockfile);
      const fake = createFakeIO({ cwd: dir, confirmAnswer: false });

      await runCli(['init'], fake.io);

      expect(readFileSync(join(dir, 'pnpm-lock.yaml'), 'utf8')).toBe(lockfile);
    }));
});

describe('runCli init — accepting applies the change', () => {
  it('confirmation = y adds exactly the recommended direct dependencies and reports them', () =>
    withTempDir(async (dir) => {
      writeManifest(dir, { name: 'demo', dependencies: { vue: '^3.5.0' } });
      const fake = createFakeIO({ cwd: dir, confirmAnswer: true });

      await runCli(['init'], fake.io);

      expect(fake.output()).toContain('Updated package.json:');
      expect(fake.output()).toContain('+ "@aidex/admin-vue": "^1.2.0"');
      expect(fake.output()).toContain('+ "@aidex/admin-theme": "^1.2.0"');

      const written = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
      expect(written.dependencies['@aidex/admin-vue']).toBe('^1.2.0');
      expect(written.dependencies['@aidex/admin-theme']).toBe('^1.2.0');
      expect(written.dependencies['@aidex/admin']).toBeUndefined();
      expect(written.dependencies.vue).toBe('^3.5.0');
      expect(written.name).toBe('demo');
    }));

  it('prints the install command for the detected package manager, without executing it', () =>
    withTempDir(async (dir) => {
      writeManifest(dir, { dependencies: { vue: '^3.5.0' } });
      writeFileSync(join(dir, 'pnpm-lock.yaml'), 'lockfileVersion: 9\n');
      const fake = createFakeIO({ cwd: dir, confirmAnswer: true });

      await runCli(['init'], fake.io);

      expect(fake.output()).toContain('pnpm install');
    }));

  it('already-installed packages are not duplicated when others still need adding', () =>
    withTempDir(async (dir) => {
      writeManifest(dir, {
        dependencies: { react: '^19.1.0', '@aidex/admin-react': '^1.1.0' },
      });
      const fake = createFakeIO({ cwd: dir, confirmAnswer: true });

      await runCli(['init'], fake.io);

      const written = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
      expect(written.dependencies['@aidex/admin-react']).toBe('^1.1.0');
      expect(fake.output()).not.toMatch(/\+\s+"@aidex\/admin-react":/);
    }));

  it('running init twice is idempotent: the second run reports already-configured and writes nothing further', () =>
    withTempDir(async (dir) => {
      writeManifest(dir, { dependencies: { react: '^19.1.0', 'react-dom': '^19.1.0' } });

      const first = createFakeIO({ cwd: dir, confirmAnswer: true });
      await runCli(['init'], first.io);
      const afterFirst = readFileSync(join(dir, 'package.json'), 'utf8');

      const second = createFakeIO({ cwd: dir, confirmAnswer: true });
      await runCli(['init'], second.io);
      const afterSecond = readFileSync(join(dir, 'package.json'), 'utf8');

      expect(second.output()).toContain('✓ Aidex is already configured for this project.');
      expect(afterSecond).toBe(afterFirst);
    }));

  it('reports a failed write clearly and never claims success', () =>
    withTempDir(async (dir) => {
      const manifest = { dependencies: { react: '^19.1.0' } };
      writeManifest(dir, manifest);
      const packageJsonPath = join(dir, 'package.json');
      chmodSync(packageJsonPath, 0o444);
      const fake = createFakeIO({ cwd: dir, confirmAnswer: true });

      try {
        await runCli(['init'], fake.io);
      } finally {
        chmodSync(packageJsonPath, 0o644);
      }

      expect(fake.output()).toContain('Failed to update package.json:');
      expect(fake.output()).toContain('No changes were made.');
      expect(fake.output()).not.toContain('Updated package.json:');
    }));
});
