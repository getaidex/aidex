import { mkdtemp, readFile, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { installOfficialSkills, uninstallOfficialSkills } from './installSkills.js';

describe('official skill installation', () => {
  it('installs only after confirmation and preserves conflicts', async () => {
    const root = await mkdtemp(join(tmpdir(), 'getaidex-skills-'));
    expect((await installOfficialSkills(root, false)).installed).toEqual([]);
    await mkdir(join(root, '.agents', 'skills', 'aidex-integration'), { recursive: true });
    await writeFile(join(root, '.agents', 'skills', 'aidex-integration', 'SKILL.md'), 'user-authored');
    const result = await installOfficialSkills(root, true);
    expect(result.conflicts).toContain('aidex-integration');
    expect(await readFile(join(root, '.agents', 'skills', 'aidex-integration', 'SKILL.md'), 'utf8')).toBe('user-authored');
    expect(result.installed).toContain('aidex-capability-development');
  });
});

describe('creative studio skill', () => {
  it('installs with a matching digest and uninstalls again', async () => {
    const root = await mkdtemp(join(tmpdir(), 'getaidex-skills-'));
    expect((await installOfficialSkills(root, true)).installed).toContain('aidex-creative-studio');
    const text = await readFile(join(root, '.agents', 'skills', 'aidex-creative-studio', 'SKILL.md'), 'utf8');
    expect(text).toContain('runCreativePlan');
    expect((await uninstallOfficialSkills(root, true)).removed).toContain('aidex-creative-studio');
  });
});
