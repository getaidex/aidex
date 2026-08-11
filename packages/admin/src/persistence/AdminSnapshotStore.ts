import type { AdminSnapshot } from '../types/AdminSnapshot.js';

/**
 * A storage-technology-agnostic port for persisting an `AdminSnapshot`.
 * Deliberately outside `AdminController` itself — ADR-003 established that
 * Admin owns no state, and that holds here too: nothing in
 * `AdminController` references `AdminSnapshotStore`. An application that
 * wants a persisted/last-known-good admin view wires this itself, e.g.
 * `store.save(controller.getSnapshot())` inside `controller.subscribe()`.
 *
 * `AdminSnapshot` is already safe to serialize by construction (see its own
 * doc comment — no `config`/secret field reaches it), so no implementation
 * of this interface needs its own redaction pass.
 */
export interface AdminSnapshotStore {
  save(snapshot: AdminSnapshot): Promise<void> | void;
  load(): Promise<AdminSnapshot | undefined> | AdminSnapshot | undefined;
}
