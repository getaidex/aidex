import { mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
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

  it('honors pre-abort before validating or spawning the executable', async () => {
    const signal = AbortSignal.abort();
    await expect(runTrustedProcess([], { executable: '/missing' }, signal)).rejects.toThrow('cancelled');
  });

  it('escalates cancellation for a child that ignores SIGTERM and waits for exit', async () => {
    const root = await mkdtemp(join(tmpdir(), 'aidex-cap-kill-'));
    const ready = join(root, 'pid');
    const controller = new AbortController();
    const execution = runTrustedProcess(['-e', `
      process.on('SIGTERM', () => {});
      require('node:fs').writeFileSync(process.argv[1], String(process.pid));
      setInterval(() => {}, 1000);
    `, ready], { executable: process.execPath, timeoutMs: 4000 }, controller.signal);
    const rejected = expect(execution).rejects.toThrow('cancelled');
    try {
      let pid: number | undefined;
      for (let attempt = 0; attempt < 100 && !pid; attempt++) {
        pid = Number(await readFile(ready, 'utf8').catch(() => ''));
        if (!pid) await delay(10);
      }
      expect(pid).toBeGreaterThan(0);
      controller.abort();
      await rejected;
      expect(() => process.kill(pid!, 0)).toThrow(/ESRCH/);
    } finally {
      controller.abort();
      await rejected;
      await rm(root, { recursive: true, force: true });
    }
  });

  it('applies a combined byte budget and preserves split UTF-8 output', async () => {
    const executable = process.execPath;
    await expect(runTrustedProcess(['-e', "process.stdout.write('12'); process.stderr.write('34')"],
      { executable, maxOutputBytes: 3 })).rejects.toThrow('output exceeded');
    await expect(runTrustedProcess(['-e', "process.stdout.write(Buffer.from([0xc3])); setTimeout(() => process.stdout.write(Buffer.from([0xa9])), 20)"],
      { executable, maxOutputBytes: 2 })).resolves.toMatchObject({ stdout: 'é' });
  });

  it('does not invoke a shell and keeps the environment explicit', async () => {
    const result = await runTrustedProcess(['-e', "process.stdout.write(process.env.AIDEX_SECRET || 'unset')"], { executable: process.execPath });
    expect(result.stdout).toBe('unset');
  });
});
