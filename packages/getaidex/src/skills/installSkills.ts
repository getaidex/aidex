import { createHash } from 'node:crypto';
import { unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { isMissing, projectDirectory, publishProjectFile, readProjectFile } from '../write/projectFiles.js';
import { OFFICIAL_SKILLS } from './manifest.js';

export interface SkillInstallResult { readonly installed: readonly string[]; readonly conflicts: readonly string[]; }
export interface SkillUninstallResult { readonly removed: readonly string[]; readonly skipped: readonly string[]; }

const directories = ['.agents', 'skills'];
const lockName = 'aidex-skills.lock.json';

function readOptional(path: string): ReturnType<typeof readProjectFile> | undefined {
  try { return readProjectFile(path); } catch (error) { if (!isMissing(error)) throw error; return undefined; }
}

function parseLock(file: ReturnType<typeof readOptional>): Record<string, { version: string; sha256: string }> {
  if (!file) return {};
  const parsed: unknown = JSON.parse(file.text);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Invalid skill lock');
  const lock: Record<string, { version: string; sha256: string }> = {};
  for (const [name, value] of Object.entries(parsed)) {
    if (!OFFICIAL_SKILLS.some((skill) => skill.name === name) || !value || typeof value.version !== 'string'
      || typeof value.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(value.sha256)
      || Object.keys(value).length !== 2) throw new Error('Invalid skill lock');
    lock[name] = value;
  }
  return lock;
}

function digest(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

export async function installOfficialSkills(projectRoot: string, confirm: boolean): Promise<SkillInstallResult> {
  if (!confirm) return { installed: [], conflicts: [] };
  const installed: string[] = [];
  const conflicts: string[] = [];
  let lockPath: string;
  let lockFile: ReturnType<typeof readOptional>;
  let lock: ReturnType<typeof parseLock>;
  try {
    lockPath = join(projectDirectory(projectRoot, directories, true), lockName);
    lockFile = readOptional(lockPath);
    lock = parseLock(lockFile);
  } catch {
    return { installed, conflicts: OFFICIAL_SKILLS.map((skill) => skill.name) };
  }
  for (const skill of OFFICIAL_SKILLS) {
    try {
      const content = `---\nname: ${skill.name}\nversion: ${skill.version}\n---\n\n${skill.content}`;
      if (digest(content) !== skill.sha256) throw new Error('Bundled skill integrity mismatch');
      const file = join(projectDirectory(projectRoot, [...directories, skill.name], true), 'SKILL.md');
      const existing = readOptional(file);
      if (existing) {
        if (existing.text !== content) conflicts.push(skill.name);
        continue;
      }
      publishProjectFile(file, content);
      const updated = { ...lock, [skill.name]: { version: skill.version, sha256: skill.sha256 } };
      const text = `${JSON.stringify(updated, null, 2)}\n`;
      try { publishProjectFile(lockPath, text, lockFile); } catch (error) {
        if (readOptional(file)?.text === content) unlinkSync(file);
        throw error;
      }
      lockFile = readProjectFile(lockPath);
      lock = updated;
      installed.push(skill.name);
    } catch {
      conflicts.push(skill.name);
    }
  }
  return { installed, conflicts };
}

export async function uninstallOfficialSkills(projectRoot: string, confirm: boolean): Promise<SkillUninstallResult> {
  if (!confirm) return { removed: [], skipped: [] };
  const removed: string[] = [];
  const skipped: string[] = [];
  let lockPath: string;
  let lockFile: ReturnType<typeof readOptional>;
  let lock: ReturnType<typeof parseLock>;
  try {
    lockPath = join(projectDirectory(projectRoot, directories), lockName);
    lockFile = readOptional(lockPath);
    lock = parseLock(lockFile);
  } catch {
    return { removed, skipped: OFFICIAL_SKILLS.map((skill) => skill.name) };
  }
  for (const skill of OFFICIAL_SKILLS) {
    try {
      const entry = lock[skill.name];
      if (!entry || entry.version !== skill.version || entry.sha256 !== skill.sha256) throw new Error('Unowned skill');
      const file = join(projectDirectory(projectRoot, [...directories, skill.name]), 'SKILL.md');
      const existing = readOptional(file);
      if (existing && digest(existing.text) !== skill.sha256) throw new Error('Modified skill');
      if (existing) {
        unlinkSync(file);
        removed.push(skill.name);
      }
      delete lock[skill.name];
      publishProjectFile(lockPath, `${JSON.stringify(lock, null, 2)}\n`, lockFile);
      lockFile = readProjectFile(lockPath);
    } catch {
      if (!removed.includes(skill.name)) skipped.push(skill.name);
    }
  }
  return { removed, skipped };
}
