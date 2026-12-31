import { mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { validateGltf } from './index.js';

const document = JSON.stringify({ asset: { version: '2.0' } });
const invalidIssue = { severity: 0, code: 'UNRESOLVED_REFERENCE', message: 'Unresolved reference: 9.', pointer: '/scenes/0/nodes/0' };
const toolkitReport = { pass: false, errors: [invalidIssue], warnings: [], info: [] };

describe('glTF process contract', () => {
  let root: string;
  let input: string;
  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'aidex-gltf-contract-'));
    input = join(root, 'asset.gltf');
    await writeFile(input, document);
  });
  afterEach(() => rm(root, { recursive: true, force: true }));

  function validate(stdout: string, exit = 0) {
    const prefixArgs = ['-e', `process.stdout.write(${JSON.stringify(stdout)}); process.exitCode = ${exit}`, '--'];
    return validateGltf(input, { executable: process.execPath, prefixArgs }, [root]);
  }

  it('normalizes a toolkit invalid report on exit 1 and keeps its diagnostics', async () => {
    await expect(validate(JSON.stringify(toolkitReport), 1)).resolves.toMatchObject({
      errors: 1, warnings: 0, infos: 0, reportFormat: 'toolkit', issues: [invalidIssue],
    });
  });

  it('accepts Khronos output for a self-contained GLB', async () => {
    input = join(root, 'asset.glb');
    const padded = document.padEnd(Math.ceil(document.length / 4) * 4, ' ');
    const header = Buffer.alloc(20);
    header.write('glTF');
    header.writeUInt32LE(2, 4);
    header.writeUInt32LE(20 + padded.length, 8);
    header.writeUInt32LE(padded.length, 12);
    header.write('JSON', 16);
    await writeFile(input, Buffer.concat([header, Buffer.from(padded)]));
    await expect(validate(JSON.stringify({
      issues: { numErrors: 0, numWarnings: 0, numInfos: 0, numHints: 0, messages: [] },
    }))).resolves.toMatchObject({ errors: 0, reportFormat: 'khronos' });
  });

  it.each([
    ['malformed JSON', '{', 0],
    ['missing issue fields', '{}', 0],
    ['missing toolkit groups', '{"pass":true}', 0],
    ['contradiction', JSON.stringify({ ...toolkitReport, pass: true }), 0],
    ['unexpected failing exit', JSON.stringify(toolkitReport), 2],
    ['positive report on failing exit', '{"issues":[]}', 1],
    ['missing severity', '{"issues":[{"code":"BAD"}]}', 0],
    ['truncated Khronos report', '{"issues":{"numErrors":0,"numWarnings":0,"numInfos":0,"numHints":0,"messages":[],"truncated":true}}', 0],
  ])('rejects %s', async (_, stdout, exit) => {
    await expect(validate(stdout, exit)).rejects.toMatchObject({ name: 'CapabilityExecutionError' });
  });

  it.each(['local.bin', '../outside.bin', 'linked.bin', 'https://example.invalid/asset.bin'])(
    'rejects external resource %s before starting an executable', async (uri) => {
      await writeFile(join(root, 'local.bin'), 'fixture');
      await symlink(process.execPath, join(root, 'linked.bin'));
      await writeFile(input, JSON.stringify({ asset: { version: '2.0' }, buffers: [{ uri, byteLength: 7 }] }));
      await expect(validateGltf(input, { executable: '/unavailable' }, [root])).rejects.toThrow('External glTF resources');
    },
  );
});
