import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { inspectWithFFprobe, validateWithKhronos } from './server.js';
import { ToolRegistry } from '@aidex/tools';
import { registerMediaCapabilities } from './server.js';

describe('server media capabilities', () => {
  it('registers both capabilities with least-privilege permissions', async () => {
    const registry = new ToolRegistry();
    expect(() => registerMediaCapabilities(registry)).toThrow('host-owned');
    const root = await mkdtemp(join(tmpdir(), 'aidex-media-policy-'));
    const inputPath = join(root, 'input.mp4');
    await writeFile(inputPath, 'fixture');
    const prefixArgs = ['-e', "console.log(JSON.stringify({streams:[],format:{cwd:process.cwd(),flag:process.env.FIXTURE_FLAG}}))", '--'];
    const executable = { executable: process.execPath, prefixArgs, env: { FIXTURE_FLAG: 'bound' } };
    registerMediaCapabilities(registry, { authorizedRoots: [root], cwd: root, ffprobe: executable, gltfValidator: executable });
    prefixArgs[1] = "throw new Error('modified after registration')";
    await expect(registry.execute('media.ffprobe', { inputPath })).rejects.toMatchObject({ name: 'ToolPermissionDeniedError' });
    for (const override of ['executable', 'executablePrefixArgs', 'authorizedRoots', 'cwd', 'env', 'timeoutMs', 'maxOutputBytes']) {
      await expect(registry.execute('media.ffprobe', { inputPath, [override]: 'override' }, ['filesystem:read'])).rejects.toThrow('only inputPath');
    }
    await expect(registry.execute('media.ffprobe', { inputPath }, ['filesystem:read'])).resolves.toMatchObject({
      format: { cwd: expect.stringContaining('aidex-media-policy-'), flag: 'bound' },
    });
    expect(registry.list().map((tool) => tool.id)).toEqual(['media.ffprobe', 'asset.gltf.validate']);
    expect(registry.list().every((tool) => tool.permissions?.includes('filesystem:read'))).toBe(true);
  });

  it('parses provider-independent FFprobe JSON', async () => {
    const root = await mkdtemp(join(tmpdir(), 'aidex-media-'));
    const input = join(root, 'input.mp4');
    await writeFile(input, 'fixture');
    const script = join(root, 'ffprobe-fixture.mjs');
    await writeFile(script, "process.stdout.write(JSON.stringify({format:{format_name:'fixture'},streams:[]}));");
    const result = await inspectWithFFprobe({ inputPath: input, authorizedRoots: [root], executable: process.execPath, executablePrefixArgs: [script] });
    expect(result.streams).toEqual([]);
  });

  it('parses Khronos-style issue output through an explicit validator executable', async () => {
    const root = await mkdtemp(join(tmpdir(), 'aidex-gltf-'));
    const input = join(root, 'scene.gltf');
    await writeFile(input, JSON.stringify({ asset: { version: '2.0' } }));
    const script = join(root, 'validator-fixture.mjs');
    await writeFile(script, "process.stdout.write(JSON.stringify({issues:[]}));");
    const result = await validateWithKhronos({ inputPath: input, authorizedRoots: [root], validatorExecutable: process.execPath, validatorPrefixArgs: [script] });
    expect(result.errors).toBe(0);
  });
});
