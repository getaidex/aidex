import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, unlink, rmdir } from 'node:fs/promises';
import { join } from 'node:path';
import { OFFICIAL_SKILLS } from './manifest.js';

export interface SkillInstallResult { readonly installed: readonly string[]; readonly conflicts: readonly string[]; }
export interface SkillUninstallResult { readonly removed: readonly string[]; readonly skipped: readonly string[]; }

export async function installOfficialSkills(projectRoot: string, confirm: boolean): Promise<SkillInstallResult> {
  if (!confirm) return { installed: [], conflicts: [] };
  const root = join(projectRoot, '.agents', 'skills');
  const installed: string[] = []; const conflicts: string[] = []; const lock: Record<string, { version: string; sha256: string }> = {};
  for (const skill of OFFICIAL_SKILLS) {
    const dir = join(root, skill.name); const file = join(dir, 'SKILL.md');
    const content = `---\nname: ${skill.name}\nversion: ${skill.version}\n---\n\n${skill.content}`;
    const digest = createHash('sha256').update(content).digest('hex');
    if (skill.sha256 !== digest) throw new Error(`Bundled skill integrity mismatch: ${skill.name}`);
    await mkdir(dir, { recursive: true });
    try {
      const existing = await readFile(file, 'utf8');
      if (createHash('sha256').update(existing).digest('hex') !== digest) { conflicts.push(skill.name); continue; }
    } catch { /* new file */ }
    await writeFile(file, content, 'utf8'); lock[skill.name] = { version: skill.version, sha256: digest }; installed.push(skill.name);
  }
  if (installed.length) await writeFile(join(root, 'aidex-skills.lock.json'), `${JSON.stringify(lock, null, 2)}\n`, 'utf8');
  return { installed, conflicts };
}

export async function uninstallOfficialSkills(projectRoot: string, confirm: boolean): Promise<SkillUninstallResult> {
  if (!confirm) return { removed: [], skipped: [] };
  const root = join(projectRoot, '.agents', 'skills'); const removed: string[] = []; const skipped: string[] = [];
  for (const skill of OFFICIAL_SKILLS) {
    const file = join(root, skill.name, 'SKILL.md');
    try {
      const existing = await readFile(file, 'utf8');
      if (createHash('sha256').update(existing).digest('hex') !== createHash('sha256').update(`---\nname: ${skill.name}\nversion: ${skill.version}\n---\n\n${skill.content}`).digest('hex')) { skipped.push(skill.name); continue; }
      await unlink(file); await rmdir(join(root, skill.name)); removed.push(skill.name);
    } catch { skipped.push(skill.name); }
  }
  return { removed, skipped };
}
