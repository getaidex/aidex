import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { evaluateEvidence, inspectContents } from './release-security.mjs';

const manifest = {
  name: '@aidex/demo', version: '1.0.0', license: 'MIT', publishConfig: { access: 'public' },
  exports: { '.': './dist/index.js' },
};
const entries = () => new Map(Object.entries({
  LICENSE: Buffer.from('Permission is hereby granted'),
  'README.md': Buffer.from('Demo'),
  'package.json': Buffer.from(JSON.stringify(manifest)),
  'dist/index.js': Buffer.from('export {}'),
}));

test('accepts the expected package and rejects unexpected files and credentials', () => {
  assert.doesNotThrow(() => inspectContents(entries(), manifest, manifest));
  for (const path of ['dist/.env', 'dist/fixtures/sample.js', 'private.txt']) {
    assert.throws(() => inspectContents(entries().set(path, Buffer.from('fixture')), manifest, manifest), /Unexpected package file/);
  }
  const marker = ['-----BEGIN', ' PRIVATE', ' KEY-----'].join('');
  assert.throws(() => inspectContents(entries().set('dist/index.js.map', Buffer.from(marker)), manifest, manifest), /Prohibited credential marker/);
});

test('rejects missing exports, lifecycle hooks, workspace ranges and executables', () => {
  const missing = entries();
  missing.delete('dist/index.js');
  assert.throws(() => inspectContents(missing, manifest, manifest), /export target/);
  assert.throws(() => inspectContents(entries(), { ...manifest, scripts: { postinstall: 'node setup' } }, manifest), /lifecycle hook/);
  assert.throws(() => inspectContents(entries(), { ...manifest, dependencies: { demo: 'workspace:*' } }, manifest), /package dependency/);
  assert.throws(() => inspectContents(entries(), manifest, manifest, ['dist/index.js']), /Unexpected executable/);
});

test('allows Markdown guidance for @aidex/media only, with attribution notices', () => {
  const media = { ...manifest, name: '@aidex/media',
    exports: { '.': './dist/index.js', './server': './dist/index.js', './knowledge/*': './knowledge/*' } };
  const files = entries().set('knowledge/README.md', Buffer.from('Guide'))
    .set('knowledge/ATTRIBUTION.md', Buffer.from('Copyright (c) Someone. Permission is hereby granted'));
  assert.doesNotThrow(() => inspectContents(files, media, media));
  assert.throws(() => inspectContents(new Map(files).set('knowledge/run.js', Buffer.from('x')), media, media), /Unexpected package file/);
  assert.throws(() => inspectContents(new Map(files).set('knowledge/ATTRIBUTION.md', Buffer.from('Thanks')), media, media), /attribution notices/);
  assert.throws(() => inspectContents(files, manifest, manifest), /Unexpected package file/);
});

test('gate rejects missing evidence, unresolved statuses and a mismatched artifact', () => {
  const directory = mkdtempSync(join(tmpdir(), 'aidex-release-test-'));
  try {
    const commit = '1'.repeat(40);
    const assessedAt = new Date().toISOString();
    const file = 'demo.tgz';
    const bytes = 'fixture';
    writeFileSync(join(directory, file), bytes);
    assert.deepEqual(evaluateEvidence(null, directory, [manifest], commit), ['invalid-evidence']);
    const ids = ['dependency-policy', 'typecheck', 'lint', 'regression-tests', 'package-builds', 'workspace-build',
      'version-sync', 'package-integrity', 'source-traceability', 'sdk-browser', 'admin-browser', 'creative-host-policy',
      'gltf-validator', 'dependency-advisories', 'release-secret-scan', 'publish-authorization'];
    const report = {
      schemaVersion: 1, commit, lockfileSha256: '2'.repeat(64),
      findings: ids.map((id) => ({ id, status: 'passed', assessedAt, evidence: 'Fixture only.' })),
      artifacts: [{ name: manifest.name, version: manifest.version, file, sha256: createHash('sha256').update(bytes).digest('hex') }],
    };
    assert.deepEqual(evaluateEvidence(report, directory, [manifest], commit), []);
    report.findings.find(({ id }) => id === 'sdk-browser').status = 'unknown';
    report.findings.find(({ id }) => id === 'admin-browser').status = 'not-assessed';
    report.findings = report.findings.filter(({ id }) => id !== 'lint');
    writeFileSync(join(directory, file), 'changed');
    assert.deepEqual(evaluateEvidence(report, directory, [manifest], commit), ['lint', 'sdk-browser', 'admin-browser', 'artifact-integrity']);
  } finally {
    rmSync(directory, { recursive: true });
  }
});
