import type { ConnectionStore, StoredConnectionRecord } from './ConnectionStore.js';

/**
 * The reference ConnectionStore implementation — process-local, no real
 * persistence. Exists so store injection is testable end-to-end without a
 * real backend, and as the shape a concrete Firestore/Redis/Postgres
 * adapter (application code, not shipped here) should match.
 */
export class InMemoryConnectionStore implements ConnectionStore {
  private readonly records = new Map<string, StoredConnectionRecord>();

  async get(id: string): Promise<StoredConnectionRecord | undefined> {
    return this.records.get(id);
  }

  async list(): Promise<readonly StoredConnectionRecord[]> {
    return Array.from(this.records.values());
  }

  async save(record: StoredConnectionRecord): Promise<void> {
    this.records.set(record.id, record);
  }

  async remove(id: string): Promise<boolean> {
    return this.records.delete(id);
  }
}
