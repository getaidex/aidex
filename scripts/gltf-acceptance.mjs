// Bounded acceptance of the trusted host glTF validation path against the official Khronos validator.
// The validator is not an Aidex dependency. Install it in an empty directory outside the repository:
//   npm install --ignore-scripts --save-exact gltf-validator@2.0.0-dev.3.10
// then build the packages and run: node scripts/gltf-acceptance.mjs /path/to/that/directory
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { validateWithKhronos } from '../packages/media/dist/server.js';

const VERSION = '2.0.0-dev.3.10';
const INTEGRITY = 'sha512-odJ4k0tRkGXiDGn78yDBg+fBbAIvBnXxh3RwAta0emSxGtyagFE8B4xELB1oYe3S5RD8Ci3uZAsZaascH2LAEQ==';

const install = resolve(process.argv[2] ?? '');
const lock = JSON.parse(await readFile(join(install, 'package-lock.json'), 'utf8'));
const locked = lock.packages['node_modules/gltf-validator'];
assert.equal(locked?.version, VERSION, 'unexpected validator version');
assert.equal(locked.integrity, INTEGRITY, 'unexpected validator integrity');

const root = await mkdtemp(join(tmpdir(), 'aidex-gltf-'));
const outside = await mkdtemp(join(tmpdir(), 'aidex-gltf-outside-'));
const wrapper = join(root, 'validator.cjs');
await writeFile(wrapper, `
const { readFileSync } = require('node:fs');
const validator = require(${JSON.stringify(join(install, 'node_modules/gltf-validator'))});
validator.validateBytes(new Uint8Array(readFileSync(process.argv[2])), { maxIssues: 0 }).then((report) => {
  process.stdout.write(JSON.stringify(report));
  process.exitCode = report.issues.numErrors ? 1 : 0;
}, () => { process.exitCode = 2; });
`);

const glb = (document) => {
  let json = JSON.stringify(document);
  while (Buffer.byteLength(json) % 4) json += ' ';
  const header = Buffer.alloc(20);
  header.write('glTF', 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(20 + Buffer.byteLength(json), 8);
  header.writeUInt32LE(Buffer.byteLength(json), 12);
  header.write('JSON', 16);
  return Buffer.concat([header, Buffer.from(json)]);
};
const valid = { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: 'root' }] };
const invalid = { ...valid, scenes: [{ nodes: [7] }] };

const validate = async (name, bytes, directory = root) => {
  const inputPath = join(directory, name);
  await writeFile(inputPath, bytes);
  return validateWithKhronos({ inputPath, authorizedRoots: [root], validatorExecutable: process.execPath,
    validatorPrefixArgs: [wrapper], timeoutMs: 20_000, maxOutputBytes: 1024 * 1024 });
};
let passed = 0;
const check = async (label, run) => { await run(); passed += 1; console.log(`ok ${label}`); };

try {
  for (const [name, bytes] of [['valid.gltf', JSON.stringify(valid)], ['valid.glb', glb(valid)]]) {
    await check(`${name} has no errors`, async () => {
      const result = await validate(name, bytes);
      assert.equal(result.errors, 0);
      assert.equal(result.reportFormat, 'khronos');
    });
  }
  for (const [name, bytes] of [['invalid.gltf', JSON.stringify(invalid)], ['invalid.glb', glb(invalid)]]) {
    await check(`${name} reports errors`, async () => assert.ok((await validate(name, bytes)).errors > 0));
  }
  const refused = [
    ['external buffer', 'sidecar.gltf', JSON.stringify({ ...valid, buffers: [{ uri: 'x.bin', byteLength: 4 }] })],
    ['remote image', 'remote.gltf', JSON.stringify({ ...valid, images: [{ uri: 'https://example.invalid/a.png' }] })],
    ['mismatched extension', 'binary.gltf', glb(valid)],
    ['malformed document', 'broken.gltf', '{'],
  ];
  for (const [label, name, bytes] of refused) await check(`${label} is refused`, () => assert.rejects(validate(name, bytes)));
  await check('path outside the authorized root is refused', () => assert.rejects(validate('valid.gltf', JSON.stringify(valid), outside)));
  console.log(`${passed} acceptance cases passed with gltf-validator ${VERSION}`);
} finally {
  await rm(root, { recursive: true, force: true });
  await rm(outside, { recursive: true, force: true });
}
