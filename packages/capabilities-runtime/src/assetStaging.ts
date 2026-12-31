import { constants } from 'node:fs';
import { chmod, lstat, mkdtemp, open, realpath, rm, writeFile } from 'node:fs/promises';
import { extname, isAbsolute, join, relative, sep } from 'node:path';

export interface StagingPolicy {
  readonly sourceRoots: readonly string[];
  /** Existing host-private directory. The host must prevent concurrent directory replacement. */
  readonly stagingRoot: string;
  readonly maxInputBytes: number;
  /** Host-owned format checks. Keys are allowed lowercase extensions. */
  readonly inputTypes: Readonly<Record<string, (bytes: Uint8Array) => boolean>>;
}

function contained(root: string, path: string): boolean {
  const delta = relative(root, path);
  return delta !== '' && delta !== '..' && !delta.startsWith(`..${sep}`) && !isAbsolute(delta);
}

export async function stageAsset(path: string, policy: StagingPolicy, signal: AbortSignal) {
  signal.throwIfAborted();
  if (!isAbsolute(path) || path.split(sep).includes('..') || !isAbsolute(policy.stagingRoot)) throw new Error('Invalid staging path');
  const roots = await Promise.all(policy.sourceRoots.map((root) => isAbsolute(root) ? realpath(root) : Promise.reject(new Error('Invalid source root'))));
  const root = roots.find((candidate) => contained(candidate, path));
  // Require a canonical spelling from the host catalog. This also rejects in-root source symlinks.
  if (!root || await realpath(path) !== path) throw new Error('Source path is outside the authorized canonical roots');
  const extension = extname(path).toLowerCase();
  const check = Object.hasOwn(policy.inputTypes, extension) ? policy.inputTypes[extension] : undefined;
  if (!/^\.[a-z0-9]{1,12}$/.test(extension) || !check) throw new Error('Input type is not authorized');
  const before = await lstat(path);
  if (!before.isFile() || before.nlink !== 1 || before.size > policy.maxInputBytes) throw new Error('Input file is not authorized');

  const input = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  let bytes: Buffer;
  try {
    const opened = await input.stat();
    if (!opened.isFile() || opened.nlink !== 1 || opened.ino !== before.ino || opened.dev !== before.dev
      || opened.size > policy.maxInputBytes || await realpath(path) !== path) throw new Error('Input changed during authorization');
    bytes = Buffer.alloc(opened.size + 1);
    let offset = 0;
    while (offset < bytes.length) {
      signal.throwIfAborted();
      const { bytesRead } = await input.read(bytes, offset, bytes.length - offset, offset);
      if (bytesRead === 0) break;
      offset += bytesRead;
    }
    const after = await input.stat();
    if (offset !== opened.size || after.mtimeMs !== opened.mtimeMs || after.ctimeMs !== opened.ctimeMs
      || after.nlink !== 1) throw new Error('Input changed during staging');
    bytes = bytes.subarray(0, offset);
  } finally {
    await input.close();
  }
  if (!check(bytes)) throw new Error('Input does not match the approved type');

  signal.throwIfAborted();
  const stagingRoot = await realpath(policy.stagingRoot);
  const metadata = await lstat(stagingRoot);
  if (!metadata.isDirectory() || (metadata.mode & 0o077) !== 0 || metadata.uid !== process.getuid?.()) {
    throw new Error('Staging root must be private to the host account');
  }
  const directory = await mkdtemp(join(stagingRoot, 'aidex-'));
  const inputPath = join(directory, `input${extension}`);
  try {
    await writeFile(inputPath, bytes, { flag: 'wx', mode: 0o400, signal });
    await chmod(inputPath, 0o400);
    return { directory, inputPath, inputBytes: bytes.length };
  } catch (error) {
    await rm(directory, { recursive: true, force: true });
    throw error;
  }
}
