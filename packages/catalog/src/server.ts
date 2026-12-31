import { constants } from 'node:fs';
import { link, lstat, mkdtemp, open, realpath, rename, rm, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ResourceCatalog } from './resources/ResourceCatalog.js';
import { readDiscoveryInbox, reviewCandidate, submitCandidate, type DiscoveryInbox, type DiscoveryReviewDecision } from './resources/discovery.js';
import { requireCondition } from './resources/validation.js';

const maxFileBytes = 8 * 1024 * 1024;
const absent = (error: unknown) => (error as NodeJS.ErrnoException | null)?.code === 'ENOENT';
const exists = (error: unknown) => (error as NodeJS.ErrnoException | null)?.code === 'EEXIST';

async function readLocal(path: string): Promise<string> {
  const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const info = await file.stat();
    requireCondition(info.isFile() && info.size <= maxFileBytes, 'Invalid local catalog file');
    const bytes = Buffer.alloc(info.size + 1);
    let offset = 0;
    while (offset < bytes.length) {
      const { bytesRead } = await file.read(bytes, offset, bytes.length - offset, offset);
      if (!bytesRead) break;
      offset += bytesRead;
    }
    requireCondition(offset === info.size, 'Local catalog file changed while reading');
    return bytes.toString('utf8', 0, offset);
  } finally {
    await file.close();
  }
}

/** Node-only local cache and inbox. Use a host-controlled directory with stable parents. */
export class CatalogFileStore {
  private constructor(private readonly directory: string) {}

  static async open(directory: string): Promise<CatalogFileStore> {
    const path = await realpath(directory);
    requireCondition((await lstat(path)).isDirectory(), 'Catalog store requires a directory');
    return new CatalogFileStore(path);
  }

  async readSnapshot(sha256: string): Promise<ResourceCatalog> {
    requireCondition(/^[a-f0-9]{64}$/.test(sha256), 'Invalid snapshot digest');
    return ResourceCatalog.open(await readLocal(join(this.directory, `catalog-${sha256}.json`)), sha256);
  }

  async cacheSnapshot(text: string, expectedSha256: string): Promise<ResourceCatalog> {
    const catalog = await ResourceCatalog.open(text, expectedSha256);
    const path = join(this.directory, `catalog-${expectedSha256}.json`);
    const staged = await mkdtemp(join(this.directory, '.catalog-'));
    try {
      const file = join(staged, 'snapshot');
      await writeFile(file, text, { flag: 'wx', mode: 0o600 });
      try { await link(file, path); } catch (error) {
        if (!exists(error)) throw error;
        return this.readSnapshot(expectedSha256);
      }
      return catalog;
    } finally {
      await rm(staged, { recursive: true, force: true });
    }
  }

  async readInbox(): Promise<DiscoveryInbox> {
    let text: string;
    try { text = await readLocal(join(this.directory, 'inbox.json')); } catch (error) {
      if (absent(error)) return { schemaVersion: 1, candidates: [] };
      throw error;
    }
    return readDiscoveryInbox(JSON.parse(text));
  }

  submit(input: unknown): Promise<DiscoveryInbox> {
    return this.updateInbox((inbox) => submitCandidate(inbox, input));
  }

  review(url: string, state: DiscoveryInbox['candidates'][number]['review'],
    authorize: Parameters<typeof reviewCandidate>[3],
    decision?: DiscoveryReviewDecision
  ): Promise<DiscoveryInbox> {
    return this.updateInbox((inbox) => reviewCandidate(inbox, url, state, authorize, decision));
  }

  private async updateInbox(update: (previous: DiscoveryInbox) => DiscoveryInbox): Promise<DiscoveryInbox> {
    const lockpath = join(this.directory, 'inbox.lock');
    const lock = await open(lockpath, 'wx', 0o600);
    let staged: string | undefined;
    try {
      const next = update(await this.readInbox());
      const text = JSON.stringify(next, null, 2) + '\n';
      requireCondition(Buffer.byteLength(text) <= maxFileBytes, 'Inbox exceeds size limit');
      staged = await mkdtemp(join(this.directory, '.inbox-'));
      const path = join(staged, 'inbox.json');
      await writeFile(path, text, { flag: 'wx', mode: 0o600 });
      await rename(path, join(this.directory, 'inbox.json'));
      return next;
    } finally {
      try {
        if (staged) await rm(staged, { recursive: true, force: true });
      } finally {
        await lock.close();
        await unlink(lockpath);
      }
    }
  }
}
