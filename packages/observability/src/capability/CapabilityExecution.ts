export type CapabilityExecutionStatus = 'succeeded' | 'failed' | 'cancelled';

export interface CapabilityExecutionRecord {
  readonly executionId: string;
  readonly capabilityId: string;
  readonly capabilityVersion: string;
  readonly status: CapabilityExecutionStatus;
  readonly startedAt: string;
  readonly completedAt: string;
  readonly durationMs: number;
  readonly inputSummary?: unknown;
  readonly outputSummary?: unknown;
  readonly error?: { readonly name: string; readonly message: string };
  readonly permissionDecision?: { readonly granted: readonly string[]; readonly required: readonly string[] };
}

export class CapabilityExecutionRecorder {
  private readonly records: CapabilityExecutionRecord[] = [];
  record(record: CapabilityExecutionRecord): void { this.records.push(record); }
  list(): readonly CapabilityExecutionRecord[] { return [...this.records]; }
}
