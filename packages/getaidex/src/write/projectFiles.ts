import { randomUUID } from 'node:crypto';
import {
  closeSync, constants, fchmodSync, fstatSync, linkSync, lstatSync, mkdirSync, openSync, readFileSync,
  readSync, realpathSync, renameSync, unlinkSync, writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';

export function isMissing(error: unknown): boolean {
  return (error as NodeJS.ErrnoException | null)?.code === 'ENOENT';
}

export function projectDirectory(root: string, parts: readonly string[], create = false): string {
  let path = realpathSync(root);
  for (const part of parts) {
    if (!part || part === '.' || part === '..' || /[/:\\]/.test(part)) throw new Error('Unsafe project path');
    path = join(path, part);
    if (create) {
      try { mkdirSync(path); } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      }
    }
    if (!lstatSync(path).isDirectory()) throw new Error('Unsafe project directory');
  }
  return path;
}

export function readProjectFile(path: string, maxBytes?: number): { readonly text: string; readonly mode: number } {
  const entry = lstatSync(path);
  if (!entry.isFile() || entry.nlink !== 1) throw new Error('Expected an unlinked regular project file');
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile() || stat.dev !== entry.dev || stat.ino !== entry.ino || stat.nlink !== 1) {
      throw new Error('Project file changed while opening');
    }
    if (maxBytes === undefined) return { text: readFileSync(fd, 'utf8'), mode: stat.mode & 0o777 };
    if (stat.size > maxBytes) throw new Error('Project file exceeds size limit');
    const bytes = Buffer.alloc(stat.size + 1);
    let length = 0;
    while (length < bytes.length) {
      const count = readSync(fd, bytes, length, bytes.length - length, null);
      if (count === 0) break;
      length += count;
    }
    if (length !== stat.size) throw new Error('Project file changed while reading');
    return { text: new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes.subarray(0, length)), mode: stat.mode & 0o777 };
  } finally {
    closeSync(fd);
  }
}

/** Publish complete contents. A new file is published exclusively. */
export function publishProjectFile(path: string, text: string, previous?: ReturnType<typeof readProjectFile>, newMode = 0o644): void {
  if (previous && (previous.mode & 0o222) === 0) throw new Error('Project file is read-only');
  const staging = join(dirname(path), `.getaidex-${randomUUID()}.tmp`);
  const fd = openSync(staging, 'wx', previous?.mode ?? newMode);
  try {
    writeFileSync(fd, text, 'utf8');
    if (previous) fchmodSync(fd, previous.mode);
    if (previous) {
      const current = readProjectFile(path);
      if (current.text !== previous.text || current.mode !== previous.mode) throw new Error('Project file changed');
      renameSync(staging, path);
    } else {
      linkSync(staging, path);
    }
  } finally {
    closeSync(fd);
    try { unlinkSync(staging); } catch (error) { if (!isMissing(error)) throw error; }
  }
}
