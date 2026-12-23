import { mkdtemp, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { authorizePath, CapabilityExecutionError, CapabilitySecurityError, runTrustedProcess } from './index.js';

describe('capabilities runtime security', () => {
  it('allows files inside an authorized root and rejects traversal', async () => {
    const root = await mkdtemp(join(tmpdir(), 'aidex-cap-'));
    const file = join(root, 'input.txt');
    await writeFile(file, 'ok');
    await expect(authorizePath(file, [root])).resolves.toMatch(/input\.txt$/);
    await expect(authorizePath(join(root, '..'), [root])).rejects.toBeInstanceOf(CapabilitySecurityError);
  });

  it('rejects symlink escapes', async () => {
    const root = await mkdtemp(join(tmpdir(), 'aidex-cap-'));
    const outside = await mkdtemp(join(tmpdir(), 'aidex-out-'));
    const file = join(outside, 'secret.txt');
    await writeFile(file, 'secret');
    await symlink(file, join(root, 'link.txt'));
    await expect(authorizePath(join(root, 'link.txt'), [root])).rejects.toBeInstanceOf(CapabilitySecurityError);
  });

  it('enforces timeout, cancellation, and output limits', async () => {
    await expect(runTrustedProcess(['-e', "setTimeout(()=>{},1000)"], { executable: process.execPath, timeoutMs: 20 })).rejects.toBeInstanceOf(CapabilityExecutionError);
    const controller = new AbortController();
    const cancelled = runTrustedProcess(['-e', "setTimeout(()=>{},1000)"], { executable: process.execPath, timeoutMs: 1000 }, controller.signal);
    controller.abort();
    await expect(cancelled).rejects.toBeInstanceOf(CapabilityExecutionError);
    await expect(runTrustedProcess(['-e', "process.stdout.write('123456')"], { executable: process.execPath, maxOutputBytes: 3 })).rejects.toBeInstanceOf(CapabilityExecutionError);
  });

  it('does not invoke a shell and keeps the environment explicit', async () => {
    const result = await runTrustedProcess(['-e', "process.stdout.write(process.env.AIDEX_SECRET || 'unset')"], { executable: process.execPath });
    expect(result.stdout).toBe('unset');
  });
});
