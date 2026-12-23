import { describe, expect, it } from 'vitest';
import { CapabilityExecutionRecorder } from './CapabilityExecution.js';

describe('CapabilityExecutionRecorder', () => {
  it('stores immutable-list snapshots of deterministic executions', () => {
    const recorder = new CapabilityExecutionRecorder();
    recorder.record({ executionId: 'e1', capabilityId: 'media.ffprobe', capabilityVersion: '1.3.0', status: 'succeeded', startedAt: '2026-01-01T00:00:00Z', completedAt: '2026-01-01T00:00:01Z', durationMs: 1000 });
    expect(recorder.list()).toHaveLength(1);
    expect(recorder.list()[0]?.capabilityId).toBe('media.ffprobe');
  });
});
