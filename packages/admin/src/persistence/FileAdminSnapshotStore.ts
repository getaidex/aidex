import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { AdminSnapshot } from '../types/AdminSnapshot.js';
import type { AdminSnapshotStore } from './AdminSnapshotStore.js';

/**
 * Persists the last-saved `AdminSnapshot` as pretty-printed JSON at a
 * single file path. Node-only (`node:fs/promises`) — this is the one file
 * in `@aidex/admin` that assumes a Node-like runtime; every other export
 * stays runtime-agnostic. An application targeting a non-Node runtime (or
 * wanting a database instead) implements `AdminSnapshotStore` itself rather
 * than using this one — the interface exists precisely so that choice
 * doesn't require touching `AdminController`.
 *
 * `load()` returns `undefined` (not a thrown error) when the file doesn't
 * exist yet — the common first-run case — but rethrows any other read
 * failure (permissions, malformed JSON), since silently swallowing those
 * would hide a real misconfiguration.
 */
export class FileAdminSnapshotStore implements AdminSnapshotStore {
  constructor(private readonly filePath: string) {}

  async save(snapshot: AdminSnapshot): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true });
    await writeFile(this.filePath, JSON.stringify(snapshot, null, 2), 'utf8');
  }

  async load(): Promise<AdminSnapshot | undefined> {
    try {
      const contents = await readFile(this.filePath, 'utf8');
      return JSON.parse(contents) as AdminSnapshot;
    } catch (error) {
      if (error instanceof Error && 'code' in error && (error as NodeJS.ErrnoException).code === 'ENOENT') {
        return undefined;
      }
      throw error;
    }
  }
}
