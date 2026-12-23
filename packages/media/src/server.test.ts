import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { inspectWithFFprobe, validateWithKhronos } from './server.js';
import { ToolRegistry } from '@aidex/tools';
import { registerMediaCapabilities } from './server.js';

describe('server media capabilities', () => {
  it('registers both capabilities with least-privilege permissions', () => {
    const registry = new ToolRegistry();
    registerMediaCapabilities(registry);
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
    const input = join(root, 'scene.glb');
    await writeFile(input, 'fixture');
    const script = join(root, 'validator-fixture.mjs');
    await writeFile(script, "process.stdout.write(JSON.stringify({issues:[]}));");
    const result = await validateWithKhronos({ inputPath: input, authorizedRoots: [root], validatorExecutable: process.execPath, validatorPrefixArgs: [script] });
    expect(result.errors).toBe(0);
  });
});
