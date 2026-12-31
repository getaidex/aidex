import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { acceptedGates, evaluateEvidence, inspectContents } from './release-security.mjs';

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

test('disabled execution and reviewed gates resolve only under their own rules', () => {
  const directory = mkdtempSync(join(tmpdir(), 'aidex-release-test-'));
  try {
    const commit = '1'.repeat(40);
    const digest = '3'.repeat(64);
    const assessedAt = new Date().toISOString();
    writeFileSync(join(directory, 'demo.tgz'), 'fixture');
    const reviewed = ['gltf-validator', 'dependency-advisories', 'release-secret-scan', 'publish-authorization'];
    const passed = ['dependency-policy', 'typecheck', 'lint', 'regression-tests', 'package-builds', 'workspace-build',
      'version-sync', 'package-integrity', 'source-traceability', 'sdk-browser', 'admin-browser'];
    const report = {
      schemaVersion: 1, commit, lockfileSha256: '2'.repeat(64),
      findings: [...passed.map((id) => [id, 'passed']), ['creative-host-policy', 'disabled'], ...reviewed.map((id) => [id, 'unknown'])]
        .map(([id, status]) => ({ id, status, assessedAt, evidence: 'Fixture only.' })),
      artifacts: [{ name: manifest.name, version: manifest.version, file: 'demo.tgz', sha256: createHash('sha256').update('fixture').digest('hex') }],
    };
    const evaluate = (accepted) => evaluateEvidence(report, directory, [manifest], commit, accepted);
    const record = (change = {}, top = {}) => ({ schemaVersion: 1, commit, evidenceSha256: digest,
      reviews: reviewed.map((id) => ({ id, decision: 'accepted', evidence: 'Fixture only.', reviewer: 'owner', reviewedAt: '2020-01-01T00:00:00Z',
        ...(id === 'dependency-advisories' ? { expiresAt: '2999-01-01T00:00:00Z' } : {}), ...change[id] })), ...top });

    assert.deepEqual(evaluate(), reviewed);
    assert.deepEqual(evaluate(acceptedGates(record(), commit, digest)), []);
    for (const top of [{ commit: '4'.repeat(40) }, { evidenceSha256: '5'.repeat(64) }, { schemaVersion: 2 }]) {
      assert.equal(acceptedGates(record({}, top), commit, digest).size, 0);
    }
    const without = (id, change) => assert.deepEqual(evaluate(acceptedGates(record({ [id]: change }), commit, digest)), [id]);
    without('publish-authorization', { decision: 'pending' });
    without('release-secret-scan', { reviewer: ' ' });
    without('gltf-validator', { reviewedAt: '2999-01-01T00:00:00Z' });
    without('dependency-advisories', { expiresAt: undefined });
    without('dependency-advisories', { expiresAt: '2020-02-01T00:00:00Z' });

    // A review cannot clear isolation, an automated check or a failed gate, and only isolation may be disabled.
    const all = new Set([...passed, ...reviewed, 'creative-host-policy']);
    const set = (id, status) => { report.findings.find((finding) => finding.id === id).status = status; };
    set('creative-host-policy', 'unknown'); set('lint', 'disabled'); set('typecheck', 'unknown'); set('gltf-validator', 'failed');
    assert.deepEqual(evaluate(all), ['typecheck', 'lint', 'creative-host-policy', 'gltf-validator']);
  } finally {
    rmSync(directory, { recursive: true });
  }
});
