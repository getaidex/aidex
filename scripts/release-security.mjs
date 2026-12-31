import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const checks = ['dependency-policy', 'typecheck', 'lint', 'regression-tests', 'package-builds', 'workspace-build', 'version-sync', 'package-integrity', 'source-traceability', 'sdk-browser', 'admin-browser'];
// Remove or revise a blocker only with reviewed evidence in the release policy.
const blockers = {
  'creative-host-policy': 'Verify a production isolation backend with real OS-level filesystem, network and process-tree tests. Prove host grant revocation and immutable staging.',
  'gltf-validator': 'Verify the pinned real validator against approved fixtures before exposing the capability.',
  'dependency-advisories': 'Review dependency advisory coverage and triage outstanding findings.',
  'release-secret-scan': 'Review scoped source history and artifacts with the approved secret scanning process.',
  'publish-authorization': 'Verify protected release authorization and publishing provenance before enabling publication.',
};
// Shipping without this capability is allowed while tests show that it refuses to run. This never means that isolation passed.
const disabledGate = 'creative-host-policy';
const failClosedTests = ['packages/capabilities-runtime/src/protectedExecution.test.ts', 'packages/capabilities-runtime/src/releaseScope.test.ts',
  'packages/mcp-aidex/src/releaseScope.test.ts'];
// People review these. Their acceptance is a separate record, so the evidence file is never edited.
const reviewedGates = Object.keys(blockers).filter((id) => id !== disabledGate);
const statuses = new Set(['passed', 'disabled', 'failed', 'unknown', 'not-assessed', 'not-applicable']);
const lifecycle = /^(?:preinstall|install|postinstall|prepack|postpack|prepare|preprepare|postprepare|prepublish|prepublishOnly|publish|postpublish|dependencies)$/;
const credential = /-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,}|npm_[A-Za-z0-9]{30,})\b|https?:\/\/[^\s/"'@]+:[^\s/"'@]+@/;
const bundledFile = /^dist\/(?:[\w.-]+\/)*[\w.-]+\.(?:(?:[cm]?js|[cm]?ts|css)(?:\.map)?)$/;
// @aidex/media alone also ships its Markdown guidance, exported as written.
const knowledgeFile = /^knowledge\/(?:[\w-]+\/)?[\w-]+\.md$/;
const privateName = /(?:^|\/)(?:\.[^/]+|fixtures?|__tests__|[^/]+\.(?:test|spec)\.[^/]+)(?:\/|$)/i;

export function inspectContents(files, manifest, expected, executable = []) {
  const names = new Set(files.keys());
  const fail = (reason) => { throw new Error(reason); };
  const shipsKnowledge = manifest.name === '@aidex/media';
  for (const [path, bytes] of files) {
    if ((!bundledFile.test(path) && !['LICENSE', 'README.md', 'package.json'].includes(path)
      && !(shipsKnowledge && knowledgeFile.test(path))) || privateName.test(path)) {
      fail('Unexpected package file');
    }
    if (credential.test(bytes.toString('utf8'))) fail('Prohibited credential marker');
  }
  for (const required of ['LICENSE', 'README.md', 'package.json']) {
    if (!files.get(required)?.length) fail('Missing package documentation or metadata');
  }
  if (manifest.name !== expected.name || manifest.version !== expected.version || manifest.license !== 'MIT'
    || manifest.private || manifest.publishConfig?.access !== 'public'
    || (manifest.publishConfig.registry && manifest.publishConfig.registry !== 'https://registry.npmjs.org/')) {
    fail('Unexpected published package metadata');
  }
  if (!files.get('LICENSE').toString('utf8').includes('Permission is hereby granted')) fail('Missing MIT license grant');
  if ([...names].some((path) => path.startsWith('knowledge/'))) {
    const notices = files.get('knowledge/ATTRIBUTION.md')?.toString('utf8') ?? '';
    if (!notices.includes('Copyright (c)') || !notices.includes('Permission is hereby granted')) {
      fail('Missing third-party attribution notices');
    }
  }
  for (const [name, command] of Object.entries(manifest.scripts ?? {})) {
    // pnpm versions differ in whether they strip these repository-only hooks.
    if (lifecycle.test(name) && !(['prepack', 'prepublishOnly'].includes(name) && command === 'node ../../scripts/assert-pnpm.cjs')) {
      fail('Unexpected package lifecycle hook');
    }
  }
  for (const section of ['dependencies', 'optionalDependencies', 'peerDependencies', 'devDependencies']) {
    if (Object.values(manifest[section] ?? {}).some((value) => typeof value !== 'string' || /^(workspace|file|link|portal):/.test(value))) {
      fail('Unresolved or local package dependency');
    }
  }

  const localTarget = (value) => typeof value === 'string' && value.startsWith('./dist/') && names.has(value.slice(2));
  const checkExports = (value) => {
    if (typeof value === 'string') return localTarget(value);
    return value && typeof value === 'object' && Object.keys(value).length > 0 && Object.values(value).every(checkExports);
  };
  const builtExports = shipsKnowledge && manifest.exports?.['./knowledge/*'] === './knowledge/*'
    ? Object.fromEntries(Object.entries(manifest.exports).filter(([key]) => key !== './knowledge/*')) : manifest.exports;
  if (JSON.stringify(manifest.exports) !== JSON.stringify(expected.exports) || !checkExports(builtExports)
    || !['main', 'module', 'types'].every((key) => manifest[key] === undefined || localTarget(manifest[key]))) {
    fail('Missing or invalid package export target');
  }
  const bins = Object.entries(manifest.bin ?? {});
  if (bins.length !== (manifest.name === 'getaidex' ? 1 : 0)
    || bins.some(([name, path]) => name !== 'getaidex' || path !== './dist/cli.js' || !localTarget(path))
    || executable.some((path) => path !== 'dist/cli.js' || !bins.length)) fail('Unexpected executable');
  if (manifest.name === '@aidex/media' && (!manifest.exports['./server']
    || /capabilities-runtime|node:child_process|node:fs/.test(files.get('dist/index.js').toString('utf8')))) {
    fail('Node-only media capability leaked into the media root');
  }
}

const tar = (args) => execFileSync('tar', args, { maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });

function inspectArchive(archive, expected) {
  const entries = tar(['-tf', archive]).toString().trimEnd().split('\n');
  const details = tar(['-tvf', archive]).toString().trimEnd().split('\n');
  if (entries.length !== details.length || new Set(entries).size !== entries.length
    || entries.some((path) => !/^package\/[\w./-]+$/.test(path) || path.split('/').some((part) => !part || part === '.' || part === '..'))
    || details.some((line) => !/^-[rwx-]{9}\s/.test(line))) throw new Error('Unexpected archive entry type or path');
  const staging = mkdtempSync(join(tmpdir(), 'aidex-inspect-'));
  try {
    tar(['-xf', archive, '-C', staging]);
    const files = new Map(entries.map((entry) => [entry.slice(8), readFileSync(join(staging, entry))]));
    const executables = entries.filter((_, index) => /x/.test(details[index].slice(0, 10))).map((entry) => entry.slice(8));
    inspectContents(files, JSON.parse(files.get('package.json') ?? '{}'), expected, executables);
  } finally {
    rmSync(staging, { recursive: true });
  }
}

function publishablePackages() {
  return ['packages', 'apps', 'examples'].flatMap((folder) => {
    const base = join(root, folder);
    return folder === 'examples' ? [base] : readdirSync(base, { withFileTypes: true })
      .filter((entry) => entry.isDirectory()).map((entry) => join(base, entry.name));
  }).flatMap((directory) => {
    let manifest;
    try { manifest = JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8')); }
    catch (error) { if (error.code === 'ENOENT') return []; throw error; }
    if (manifest.private) return [];
    if (!/^(?:@aidex\/[a-z][a-z0-9-]*|getaidex)$/.test(manifest.name)) throw new Error('Unexpected public package namespace');
    return [{ directory, manifest }];
  });
}

function packPackages(out, packages, artifacts) {
  for (const { directory, manifest } of packages) {
    const before = new Set(readdirSync(out));
    execFileSync('pnpm', ['pack', '--config.ignore-scripts=true', '--pack-destination', out], {
      cwd: directory, stdio: ['ignore', 'pipe', 'pipe'],
    });
    const created = readdirSync(out).filter((file) => !before.has(file));
    if (created.length !== 1 || !created[0].endsWith('.tgz')) throw new Error('Expected one package artifact');
    const file = created[0];
    const archive = join(out, file);
    try { inspectArchive(archive, manifest); } catch (error) {
      // Use fixed messages only. Parser and archive errors can include file text.
      throw new Error(`Package inspection failed for ${manifest.name}: ${safeInspectionError(error)}`);
    }
    artifacts.push({ name: manifest.name, version: manifest.version, file, sha256: sha256(readFileSync(archive)) });
  }
}

function safeInspectionError(error) {
  return /^(?:Unexpected|Missing|Prohibited|Unresolved|Node-only) [a-zA-Z -]+$/.test(error.message)
    ? error.message : 'Unreadable or invalid archive';
}

/** Returns the gates that a review record accepts for exactly this commit and evidence file. */
export function acceptedGates(record, commit, evidenceSha256, now = Date.now()) {
  if (!record || record.schemaVersion !== 1 || record.commit !== commit || record.evidenceSha256 !== evidenceSha256
    || !Array.isArray(record.reviews)) return new Set();
  const text = (value) => typeof value === 'string' && value.trim().length > 0;
  return new Set(reviewedGates.filter((id) => {
    const matching = record.reviews.filter((review) => review?.id === id);
    const [review] = matching;
    if (matching.length !== 1 || review.decision !== 'accepted' || !text(review.evidence) || !text(review.reviewer)
      || !(Date.parse(review.reviewedAt) <= now)) return false;
    // Advisory exceptions must be dated. Any review that has a date stops counting after it.
    return review.expiresAt === undefined ? id !== 'dependency-advisories' : Date.parse(review.expiresAt) > now;
  }));
}

export function evaluateEvidence(report, directory, expected, commit, accepted = new Set()) {
  const invalid = [];
  if (!report || report.schemaVersion !== 1 || !/^[a-f0-9]{40}$/.test(commit) || report.commit !== commit
    || !Array.isArray(report.findings) || !Array.isArray(report.artifacts)) return ['invalid-evidence'];
  const required = [...checks, ...Object.keys(blockers)];
  for (const id of required) {
    const matching = report.findings.filter((finding) => finding?.id === id);
    const [finding] = matching;
    const resolved = finding?.status === 'passed' || (id === disabledGate && finding?.status === 'disabled')
      || (reviewedGates.includes(id) && finding?.status === 'unknown' && accepted.has(id));
    if (matching.length !== 1 || !statuses.has(finding.status) || !resolved
      || typeof matching[0].evidence !== 'string' || !matching[0].evidence.trim()
      || !Number.isFinite(Date.parse(matching[0].assessedAt))) invalid.push(id);
  }
  if (!/^[a-f0-9]{64}$/.test(report.lockfileSha256)) invalid.push('lockfile-integrity');
  if (report.artifacts.length !== expected.length || !expected.length) invalid.push('artifact-coverage');
  const files = new Set();
  for (const pkg of expected) {
    const matches = report.artifacts.filter((item) => item?.name === pkg.name && item.version === pkg.version);
    const item = matches[0];
    if (matches.length !== 1 || typeof item.file !== 'string' || !/^[\w.-]+\.tgz$/.test(item.file)
      || files.has(item.file) || !/^[a-f0-9]{64}$/.test(item.sha256)) {
      invalid.push('artifact-identity');
      continue;
    }
    files.add(item.file);
    try {
      const path = join(directory, item.file);
      if (!lstatSync(path).isFile() || sha256(readFileSync(path)) !== item.sha256) invalid.push('artifact-integrity');
    } catch { invalid.push('artifact-integrity'); }
  }
  return [...new Set(invalid)];
}

async function main() {
  const [mode, evidencePath, reviewPath] = process.argv.slice(2);
  if (!['inspect', 'prepare', 'check'].includes(mode) || (mode === 'check' && !evidencePath)) {
    throw new Error('Usage: node scripts/release-security.mjs inspect|prepare|check <evidence-path for check> [review-path]');
  }
  const packages = publishablePackages();
  const expected = packages.map(({ manifest }) => manifest);
  const commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
  const lockfileSha256 = sha256(readFileSync(join(root, 'pnpm-lock.yaml')));
  const status = () => execFileSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' });
  const initialStatus = status();
  if (mode === 'check') {
    const path = resolve(evidencePath);
    const evidence = readFileSync(path);
    const report = JSON.parse(evidence.toString('utf8'));
    const record = reviewPath ? JSON.parse(readFileSync(resolve(reviewPath), 'utf8')) : undefined;
    const rejected = evaluateEvidence(report, dirname(path), expected, commit, acceptedGates(record, commit, sha256(evidence)));
    if ((report?.lockfileSha256 !== lockfileSha256 || initialStatus) && !rejected.includes('source-traceability')) {
      rejected.push('source-traceability');
    }
    if (rejected.length) throw new Error(`Release gate blocked: ${rejected.join(', ')}`);
    return;
  }

  const out = mkdtempSync(join(tmpdir(), 'aidex-release-'));
  const findings = [];
  const artifacts = [];
  const add = (id, domain, status, evidence, remediation = '') => findings.push({
    id, domain, status, severity: status === 'failed' ? 'error' : status === 'passed' ? 'info' : 'warning',
    evidence, remediation, assessedAt: new Date().toISOString(),
  });
  const commands = [
    ['dependency-policy', 'dependency-security', ['install', '--frozen-lockfile']],
    ['typecheck', 'release-readiness', ['typecheck']],
    ['lint', 'release-readiness', ['lint']],
    ['package-builds', 'release-readiness', ['--filter', './packages/**', 'run', 'build']],
    ['regression-tests', 'release-readiness', ['test']],
    ['workspace-build', 'release-readiness', ['build']],
    ['version-sync', 'release-readiness', ['version:check']],
  ];
  let installed = true;
  for (const [id, domain, args] of commands) {
    if (mode !== 'prepare' || !installed) {
      add(id, domain, 'not-assessed', 'Command was not run by this assessment.');
      continue;
    }
    const result = spawnSync('pnpm', args, { cwd: root, stdio: 'inherit' });
    add(id, domain, result.status === 0 ? 'passed' : 'failed', `pnpm ${args.join(' ')} exited ${result.status ?? 'without a status'}.`);
    if (id === 'dependency-policy') installed = result.status === 0;
  }
  if (mode === 'inspect' || findings.some((finding) => finding.id === 'package-builds' && finding.status === 'passed')) {
    try {
      packPackages(out, packages, artifacts);
      add('package-integrity', 'package-integrity', 'passed', `Inspected ${artifacts.length} npm tarballs.`);
    } catch (error) {
      add('package-integrity', 'package-integrity', 'failed', error.message.startsWith('Package inspection failed for @aidex/')
        || error.message.startsWith('Package inspection failed for getaidex:') ? error.message : 'Packaging or inspection did not complete.');
    }
  } else add('package-integrity', 'package-integrity', 'not-assessed', 'Package build did not pass.');
  for (const id of ['sdk-browser', 'admin-browser']) {
    if (!findings.some((finding) => finding.id === 'package-integrity' && finding.status === 'passed')) {
      add(id, 'release-readiness', 'not-assessed', 'Built package inspection did not pass.');
      continue;
    }
    try {
      // Loaded here so the module can be tested before dependencies are installed.
      const { verifyBrowserBoundaries } = await import('./browser-boundaries.mjs');
      const entries = await verifyBrowserBoundaries(id);
      add(id, 'release-readiness', 'passed', `Strict browser bundles: ${entries.join(', ')}.`);
    } catch {
      add(id, 'release-readiness', 'failed', 'Strict browser bundle check failed.',
        'Run node scripts/browser-boundaries.mjs and review the failing entry point.');
    }
  }
  const failClosed = mode === 'prepare' && installed
    ? spawnSync('pnpm', ['exec', 'vitest', 'run', ...failClosedTests], { cwd: root, stdio: 'inherit' }).status : undefined;
  for (const [id, remediation] of Object.entries(blockers)) {
    if (id === disabledGate && failClosed !== undefined) {
      add(id, 'release-readiness', failClosed === 0 ? 'disabled' : 'failed', failClosed === 0
        ? 'Protected execution is disabled: fail-closed tests passed and no isolation backend is bundled. Isolation was not verified.'
        : 'Fail-closed tests for disabled protected execution did not pass.', remediation);
      continue;
    }
    const domain = id === 'publish-authorization' ? 'provenance'
      : id === 'dependency-advisories' ? 'dependency-security' : 'release-readiness';
    add(id, domain, 'unknown', 'Release approval evidence is outstanding.', remediation);
  }
  const sourceClean = !initialStatus && !status()
    && execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim() === commit
    && sha256(readFileSync(join(root, 'pnpm-lock.yaml'))) === lockfileSha256;
  add('source-traceability', 'release-readiness', sourceClean ? 'passed' : 'failed',
    sourceClean ? 'Commit and lockfile match a clean checkout.' : 'Checkout was dirty or changed during assessment.');
  add('remote-ci', 'ci-cd-security', 'not-assessed', 'Remote protections and workflow execution are outside this local assessment.');
  add('registry-provenance', 'provenance', 'not-applicable', 'This assessment never publishes.');
  const report = { schemaVersion: 1, commit, lockfileSha256, findings, artifacts };
  const path = join(out, 'evidence.json');
  writeFileSync(path, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
  console.log(JSON.stringify(report, null, 2));
  console.log(`Evidence: ${path}`);
  const rejected = evaluateEvidence(report, out, expected, commit);
  if (mode === 'prepare' ? rejected.length : findings.some((finding) => ['package-integrity', 'sdk-browser', 'admin-browser'].includes(finding.id) && finding.status !== 'passed')) {
    throw new Error(mode === 'prepare' ? `Release gate blocked: ${rejected.join(', ')}` : 'Package or browser inspection failed');
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { await main(); } catch (error) {
    console.error(error.message.startsWith('Release gate blocked:') || error.message === 'Package or browser inspection failed'
      ? error.message : 'Release assessment could not be completed.');
    process.exitCode = 1;
  }
}
