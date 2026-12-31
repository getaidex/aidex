import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { serializeCatalogSnapshot } from '../../../catalog/src/resources/ResourceCatalog.js';
import type { CatalogResource } from '../../../catalog/src/resources/contracts.js';
import { runCli } from '../cli/runCli.js';
import { digestText } from './plan.js';

const at = '2026-12-30T12:00:00.000Z';
const workspace: string[] = [];
afterEach(() => workspace.splice(0).forEach((path) => rmSync(path, { recursive: true, force: true })));

const sample: CatalogResource = {
  id: 'solid.toolkit', name: 'Solid Toolkit', type: 'modelling', source: 'https://example.com/solids',
  capabilities: ['printable-solids'], compatibility: { languages: ['Python'] }, dependencies: ['geometry-kernel'],
  requirements: ['Verify slicer output'], license: 'MIT (declared)', sourceEvidence: { status: 'verified', assessedAt: at, references: ['https://example.com/terms'] },
  runtimeEvidence: { status: 'not-assessed', references: [] }, commercialUse: 'allowed', cost: 'zero-fee',
  disposition: 'candidate', alternatives: ['blocked'], recipes: ['toolkit:recipes/print.md'], overlaps: [], securityFindings: [],
};

function fixture(input: Record<string, unknown>) {
  const cwd = mkdtempSync(join(tmpdir(), 'getaidex-blueprint-'));
  workspace.push(cwd);
  const snapshot = serializeCatalogSnapshot({ schemaVersion: 1, version: 'fixture', resources: [
    sample, { ...sample, id: 'blocked', source: 'https://example.com/blocked', alternatives: [], disposition: 'quarantined' },
  ] });
  const catalog = join(cwd, 'catalog.json');
  const requirements = join(cwd, 'requirements.json');
  writeFileSync(catalog, snapshot);
  writeFileSync(requirements, JSON.stringify({ name: 'Fixture', description: '  Preserve this line.\n\nAnd this one.\n', ...input }));
  const catalogArgs = ['--catalog', catalog, '--digest', digestText(snapshot)];
  async function cli(mode: string, flags: string[], confirm = false) {
    let stdout = '';
    const consent = vi.fn(async () => confirm);
    const exit = vi.fn();
    await runCli(['blueprint', mode, ...flags], {
      cwd: () => cwd, write: (value) => { stdout += value; }, confirm: consent, exit,
    });
    return { stdout, exit, consent };
  }
  return { cwd, cli, catalogArgs, args: [...catalogArgs, '--requirements', requirements, '--as-of', at] };
}

describe('getaidex blueprint', () => {
  it.each([
    { frontend: ['Angular'], backend: ['Node.js'], languages: ['TypeScript'] },
    { frontend: ['React', 'Next.js'], languages: ['TypeScript'] },
    { backend: ['FastAPI'], languages: ['Python'], databases: ['PostgreSQL'] },
    { frontend: ['Custom Framework'], backend: ['Crystal'], runtimes: ['Custom Runtime'] },
    { languages: ['Python'], capabilities: ['printable-solids', 'custom-capability'] },
  ])('preserves declared choices and produces stable read-only output for %j', async (input) => {
    const { cwd, cli, args } = fixture(input);
    const before = readdirSync(cwd);
    const result = await cli('new', [...args, '--json']);
    expect(result.exit).not.toHaveBeenCalled();
    expect(result.stdout).toBe((await cli('new', [...args, '--json'])).stdout);
    const record = JSON.parse(result.stdout);
    expect(record.requirements).toMatchObject({ description: '  Preserve this line.\n\nAnd this one.\n', ...input,
      ...(input.capabilities ? { capabilities: input.capabilities.map((id) => ({ id, integration: 'blueprint-only' })) } : {}),
    });
    if (input.capabilities) {
      expect(record.resolution).toMatchObject([{ integration: 'blueprint-only' }, { integration: 'unknown' }]);
      expect(record.recommendations[0]).toMatchObject({ id: sample.id, alternatives: [{ id: 'blocked', disposition: 'quarantined' }] });
      expect(record.creativeRecipes).toContain('toolkit:recipes/print.md');
    }
    expect(readdirSync(cwd)).toEqual(before);
    expect(result.consent).not.toHaveBeenCalled();
  });

  it('honors read-only existing project detection and preserves native and protocol requests as unresolved', async () => {
    const { cwd, cli, args } = fixture({ frontend: ['Angular'], capabilities: [
      { id: 'printable-solids', integration: 'native' }, { id: 'service-api', integration: 'protocol' },
    ], languages: ['Python'] });
    const manifest = '{"dependencies":{"react":"^18.0.0","private":"https://user:secret@example.test"},"engines":{"node":">=20"}}';
    writeFileSync(join(cwd, 'package.json'), manifest);
    const result = await cli('analyze', [...args, '--json']);
    expect(result.exit).not.toHaveBeenCalled();
    expect(result.stdout).not.toContain('user:secret');
    const record = JSON.parse(result.stdout);
    expect(record.detected.stack).toEqual({ frameworks: ['React'], runtimes: ['Node.js'] });
    expect(record.requirements.frontend).toEqual(['Angular']);
    expect(record.resolution).toMatchObject([{ requested: 'native', integration: 'blueprint-only' }, { requested: 'protocol', integration: 'unknown' }]);
    expect(readFileSync(join(cwd, 'package.json'), 'utf8')).toBe(manifest);
  });

  it('requires the trusted catalog digest and does not write on dry-run or denied confirmation', async () => {
    const { cwd, cli, args } = fixture({});
    const bad = [...args];
    bad[3] = '0'.repeat(64);
    expect((await cli('new', bad)).exit).toHaveBeenCalledWith(1);
    expect((await cli('new', [...args, '--write', '--dry-run'], true)).consent).not.toHaveBeenCalled();
    expect((await cli('new', [...args, '--write'])).stdout).toContain('No files created');
    expect(readdirSync(cwd)).toEqual(['catalog.json', 'requirements.json']);
  });

  it('reuses a saved blueprint and validates agent changes before local acceptance', async () => {
    const { cwd, cli, args, catalogArgs } = fixture({ languages: ['Python'], capabilities: ['printable-solids'] });
    expect((await cli('new', [...args, '--write'], true)).exit).not.toHaveBeenCalled();
    const directory = join(cwd, '.aidex', 'blueprints');
    const [name] = readdirSync(directory);
    const blueprint = join(directory, name);
    const pathArgs = [...catalogArgs, '--blueprint', blueprint];
    const reused = await cli('reuse', [...pathArgs, '--json']);
    expect(reused.stdout).toBe(readFileSync(blueprint, 'utf8'));
    expect((await cli('handover', pathArgs)).stdout).toContain('Obtain developer approval');
    expect(JSON.parse((await cli('context', [...pathArgs, '--capability', 'printable-solids'])).stdout).resources[0].id).toBe(sample.id);
    const record = JSON.parse(reused.stdout);
    const proposal = join(cwd, 'proposal.json');
    const change = { schemaVersion: 1, blueprintVersion: record.blueprint.version, catalogSha256: record.blueprint.catalog.sha256,
      provenance: { agent: 'fixture-agent', submittedAt: at }, changes: [
        { kind: 'security-requirement', description: 'Review pending license evidence' },
        { kind: 'dependency-change', description: 'Review existing geometry kernel before adoption' },
      ] };
    const reviewArgs = [...pathArgs, '--proposal', proposal];
    writeFileSync(proposal, JSON.stringify({ ...change, blueprintVersion: 'stale' }));
    expect((await cli('review', [...reviewArgs, '--accept'], true)).consent).not.toHaveBeenCalled();
    writeFileSync(proposal, JSON.stringify({ ...change, changes: [{ kind: 'alternative-dependency', replaces: sample.id, resourceId: 'blocked' }] }));
    expect((await cli('review', [...reviewArgs, '--accept'], true)).exit).toHaveBeenCalledWith(1);
    writeFileSync(proposal, JSON.stringify(change));
    expect((await cli('review', [...reviewArgs, '--accept'])).stdout).toContain('No files created');
    expect(readdirSync(directory)).toEqual([name]);
    expect((await cli('review', [...reviewArgs, '--accept'], true)).exit).not.toHaveBeenCalled();
    const accepted = readdirSync(directory).find((entry) => entry.startsWith('review-'))!;
    expect(JSON.parse(readFileSync(join(directory, accepted), 'utf8'))).toMatchObject({ scope: 'local-project', proposal: change });
    expect(readFileSync(blueprint, 'utf8')).toBe(reused.stdout);
    expect((await cli('new', [...args, '--write'], true)).exit).toHaveBeenCalledWith(1);
  });

  it('lists bundled studio recipes with status and requirements without changing the record', async () => {
    const { cli, args } = fixture({ capabilities: ['print-editor'] });
    const plain = (await cli('new', args)).stdout;
    expect(plain).toContain('print-production (library)');
    expect(plain).toContain('print-layout-export (advisory)');
    expect(plain).toContain('Packages: @aidex/media, @aidex/design');
    expect(plain).toContain('Planning runs none of them');
    const record = JSON.parse((await cli('new', [...args, '--json'])).stdout);
    expect(record).not.toHaveProperty('studioRecipes');
    const none = fixture({ capabilities: ['printable-solids-only'] });
    expect((await none.cli('new', none.args)).stdout).not.toContain('Creative Studio recipes');
  });

  it('refuses symlinked project storage', async () => {
    const { cwd, cli, args } = fixture({});
    const outside = join(cwd, 'unrelated');
    mkdirSync(outside);
    symlinkSync(outside, join(cwd, '.aidex'), 'dir');
    expect((await cli('new', [...args, '--write'], true)).exit).toHaveBeenCalledWith(1);
    expect(readdirSync(outside)).toEqual([]);
  });
});
