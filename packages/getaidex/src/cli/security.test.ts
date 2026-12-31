import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createNodeIO } from './io.js';
import { runCli } from './runCli.js';
import { inspectInstallation } from './doctor.js';
import { installOfficialSkills, uninstallOfficialSkills } from '../skills/installSkills.js';
import { projectDirectory } from '../write/projectFiles.js';

describe('consumer installation boundaries', () => {
  let root: string;
  let manifest: string;
  const original = '{"dependencies":{"react":"^19"}}';
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'aidex-consumer-'));
    manifest = join(root, 'package.json');
    writeFileSync(manifest, original);
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it('previews without prompting and hides credential-bearing dependency specs', async () => {
    const contents = JSON.stringify({ dependencies: { react: 'https://user:fixture-secret@example.invalid/react' } });
    writeFileSync(manifest, contents);
    const write = vi.fn();
    const confirm = vi.fn();
    await runCli(['init', '--dry-run', '--skills'], { cwd: () => root, write, confirm, exit: vi.fn() });
    expect(confirm).not.toHaveBeenCalled();
    expect(write.mock.calls.flat().join('')).toContain('Proposed package.json changes');
    expect(write.mock.calls.flat().join('')).not.toContain('fixture-secret');
    expect(readFileSync(manifest, 'utf8')).toBe(contents);
  });

  it('declines writes in non-interactive mode', async () => {
    const output = process.stdout;
    const descriptor = Object.getOwnPropertyDescriptor(output, 'isTTY');
    Object.defineProperty(output, 'isTTY', { configurable: true, value: false });
    try {
      await expect(createNodeIO().confirm('Confirm?')).resolves.toBe(false);
    } finally {
      if (descriptor) Object.defineProperty(output, 'isTTY', descriptor);
      else Reflect.deleteProperty(output, 'isTTY');
    }
  });

  it('preserves an edit made between preview and confirmation', async () => {
    const changed = '{"dependencies":{"react":"^19"},"name":"concurrent"}';
    await runCli(['init'], { cwd: () => root, write: vi.fn(), exit: vi.fn(),
      confirm: async () => { writeFileSync(manifest, changed); return true; } });
    expect(readFileSync(manifest, 'utf8')).toBe(changed);
  });

  it('rejects a linked manifest, linked skill directory and traversal', async () => {
    const project = join(root, 'project');
    mkdirSync(project);
    symlinkSync(manifest, join(project, 'package.json'));
    symlinkSync(root, join(project, '.agents'), 'dir');
    const confirm = vi.fn(async () => true);
    await runCli(['init'], { cwd: () => project, write: vi.fn(), exit: vi.fn(), confirm });
    expect(confirm).not.toHaveBeenCalled();
    expect((await installOfficialSkills(project, true)).installed).toEqual([]);
    expect(() => projectDirectory(project, ['..'], true)).toThrow('Unsafe project path');
    expect(readFileSync(manifest, 'utf8')).toBe(original);
  });

  it('rolls back owned unchanged skills and retains edited skills', async () => {
    const { installed } = await installOfficialSkills(root, true);
    expect(installed).toHaveLength(4);
    const edited = join(root, '.agents', 'skills', installed[0], 'SKILL.md');
    writeFileSync(edited, 'user edits');
    const { removed, skipped } = await uninstallOfficialSkills(root, true);
    expect(removed).toEqual(installed.slice(1));
    expect(skipped).toEqual([installed[0]]);
    expect(readFileSync(edited, 'utf8')).toBe('user edits');
  });

  it('reports x64 packages under an ARM64 runtime and incomplete native layouts', () => {
    for (const pkg of ['rollup@4.0.0', '@rollup+rollup-darwin-x64@4.0.0', 'lightningcss@1.0.0']) {
      mkdirSync(join(root, 'node_modules', '.pnpm', pkg), { recursive: true });
    }
    const findings = inspectInstallation(root, { node: '24.13.0', platform: 'darwin', arch: 'arm64', translated: false });
    expect(findings).toContainEqual(expect.objectContaining({ id: 'native-rollup', status: 'confirmed', severity: 'error' }));
    expect(findings).toContainEqual(expect.objectContaining({ id: 'native-lightningcss', status: 'unknown' }));
  });
});
