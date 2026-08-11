import type { AdminSnapshot } from '../types/AdminSnapshot.js';
import type { AdminSnapshotStore } from './AdminSnapshotStore.js';

/**
 * The trivial `AdminSnapshotStore`: holds the last-saved snapshot in a
 * single in-process field. No serialization, no expiration — same
 * discipline as `@aidex/memory`'s `Memory` primitive. Useful as a default/
 * test double, or as the last-known-good cache an application reads from
 * while a slower `FileAdminSnapshotStore`-style backend catches up.
 */
export class MemoryAdminSnapshotStore implements AdminSnapshotStore {
  private snapshot?: AdminSnapshot;

  save(snapshot: AdminSnapshot): void {
    this.snapshot = snapshot;
  }

  load(): AdminSnapshot | undefined {
    return this.snapshot;
  }
}
