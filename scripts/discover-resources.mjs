import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { link, mkdtemp, open, realpath, rename, rm, unlink, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { ResourceCatalog } from '../packages/catalog/dist/index.js';
import { CatalogFileStore } from '../packages/catalog/dist/server.js';
import { assessQuality, compareQuality, discoveryQueries } from './discovery-quality.mjs';

const searchEndpoint = 'https://api.github.com/search/repositories';
const pageSize = 15;
const maxRequests = 4;
const maxPages = 2;
const maxBody = 1024 * 1024;
const maxLocalBytes = 4 * 1024 * 1024;
const maxShortlist = 12;
const timeoutMs = 5000;
const defaultCooldown = 60_000;
const hash = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const sorted = (values) => [...new Set(values)].sort();
const missing = (error) => error?.code === 'ENOENT';

class DiscoveryError extends Error {
  constructor(code, retryAt) {
    super(code);
    this.code = code;
    this.retryAt = retryAt;
  }
}

function cooldown(headers, now) {
  const retry = headers.get('retry-after');
  const retryAt = retry !== null && /^\d{1,9}$/.test(retry) ? now + Number(retry) * 1000 : Date.parse(retry ?? '');
  const reset = headers.get('x-ratelimit-reset');
  const resetAt = headers.get('x-ratelimit-remaining') === '0' && reset && /^\d{1,12}$/.test(reset) ? Number(reset) * 1000 : NaN;
  const values = [retryAt, resetAt].filter((value) => Number.isFinite(value) && value > now && value <= 8.64e15);
  return values.length ? Math.max(...values) : now + defaultCooldown;
}

async function boundedJson(response) {
  const length = Number(response.headers.get('content-length'));
  if (length > maxBody || !response.body || !/^application\/(?:json|[^;]+\+json)\b/i.test(response.headers.get('content-type') ?? '')) {
    throw new DiscoveryError('invalid-response');
  }
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBody) throw new DiscoveryError('response-too-large');
      chunks.push(value);
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

function scrub(value, token, limit) {
  if (typeof value !== 'string') return null;
  // Redact before truncation, and never preserve server errors or response headers.
  let text = value.replace(/[\p{Cc}\p{Cf}]/gu, ' ');
  if (token) text = text.replaceAll(token, '[redacted]');
  return text.replace(/(?:github_pat_[\w]+|gh[pousr]_[\w]+|npm_[\w]+|AKIA[A-Z0-9]{16}|sk-[\w-]{20,})/g, '[redacted]')
    .replace(/\b(?:token|api[_-]?key|secret|password)\s*[=:]\s*[^&\s,;]+/gi, '[redacted]')
    .replace(/https?:\/\/[^/\s@]+@/gi, '[redacted]@').trim().slice(0, limit) || null;
}

function normalizedTime(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT/.test(value)) return null;
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

const count = (value) => Number.isSafeInteger(value) && value >= 0 ? value : null;
const boolean = (value) => typeof value === 'boolean' ? value : null;
const repoPart = /^[a-zA-Z0-9_.-]{1,100}$/;

function repository(item, token) {
  const name = item?.name;
  const owner = item?.owner?.login;
  if (typeof name !== 'string' || typeof owner !== 'string' || !repoPart.test(name) || !repoPart.test(owner)
    || [name, owner].some((part) => part === '.' || part === '..' || scrub(part, token, 100) !== part)
    || typeof item.full_name !== 'string' || item.full_name.toLowerCase() !== `${owner}/${name}`.toLowerCase() || item.private !== false) return;
  return {
    url: `https://github.com/${owner.toLowerCase()}/${name.toLowerCase()}`,
    repositoryId: count(item.id),
    publisher: owner,
    ownerType: ['User', 'Organization'].includes(item.owner.type) ? item.owner.type : null,
    name,
    description: scrub(item.description, token, 280),
    topics: sorted((Array.isArray(item.topics) ? item.topics.slice(0, 24) : []).map((topic) => scrub(topic, token, 50)).filter(Boolean)),
    language: scrub(item.language, token, 50),
    createdAt: normalizedTime(item.created_at),
    updatedAt: normalizedTime(item.updated_at),
    pushedAt: normalizedTime(item.pushed_at),
    latestRelease: null,
    licenseSpdx: typeof item.license?.spdx_id === 'string' && /^[A-Za-z0-9.+-]{1,45}$/.test(item.license.spdx_id)
      && item.license.spdx_id !== 'NOASSERTION' ? scrub(item.license.spdx_id, token, 45) : null,
    archived: boolean(item.archived),
    disabled: boolean(item.disabled),
    deprecated: null,
    fork: boolean(item.fork),
    stars: count(item.stargazers_count),
    forks: count(item.forks_count),
    openIssues: count(item.open_issues_count),
    contributors: null,
  };
}

function assess(item, queryDomains, inventory, inbox, observedAt) {
  const state = inbox.candidates.find((candidate) => candidate.url === item.url)?.review;
  const quality = assessQuality(item, inventory, state, observedAt);
  return {
    ...item, queryDomains, domains: quality.domains, quality,
    review: quality.disposition === 'relevant' ? 'pending' : 'excluded',
    evidence: { licenseReview: 'not-assessed', commercialUse: 'unknown', freeUse: 'unknown',
      compatibility: 'not-assessed', vulnerabilities: 'not-assessed', runtime: 'not-assessed' },
  };
}

function cursorFor(previous, planSha256, planLength) {
  if (previous?.planSha256 !== planSha256) return { query: 0, page: 1,
    notBefore: Number.isSafeInteger(previous?.notBefore) && previous.notBefore <= 8.64e15 ? previous.notBefore : undefined };
  if (previous.schemaVersion !== 1 || !Number.isInteger(previous.query) || previous.query < 0 || previous.query >= planLength
    || ![1, 2].includes(previous.page) || (previous.notBefore !== undefined
      && (!Number.isSafeInteger(previous.notBefore) || previous.notBefore < 0 || previous.notBefore > 8.64e15))) {
    throw new DiscoveryError('invalid-checkpoint');
  }
  return { query: previous.query, page: previous.page, notBefore: previous.notBefore };
}

export async function discoverRepositories({ catalog, inbox, previous, token, fetcher = fetch, now = Date.now, wait = delay }) {
  if (token !== undefined && !/^[a-zA-Z0-9_]{20,255}$/.test(token)) throw new DiscoveryError('invalid-credential-format');
  const inventory = catalog.list();
  const plan = discoveryQueries;
  const planSha256 = hash(plan);
  const cursor = cursorFor(previous, planSha256, plan.length);
  const observedAt = new Date(now()).toISOString();
  const collected = new Map();
  let requests = 0;
  let totalDiscovered = 0;
  let status = 'complete';
  let notBefore = cursor.notBefore;
  while (requests < maxRequests) {
    if (notBefore && now() < notBefore) { status = 'rate-limited'; break; }
    notBefore = undefined;
    const [domain, phrase, qualifier] = plan[cursor.query];
    const url = new URL(searchEndpoint);
    url.search = new URLSearchParams({
      q: `"${phrase}" in:name,description,topics is:public${qualifier ? ` ${qualifier}` : ''}`,
      sort: 'updated', order: 'desc', per_page: String(pageSize), page: String(cursor.page),
    }).toString();

    let payload;
    for (let attempt = 0; attempt < 2 && requests < maxRequests; attempt++) {
      requests++;
      try {
        const response = await fetcher(url.href, {
          method: 'GET', redirect: 'manual', credentials: 'omit',
          headers: { accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28',
            ...(token ? { authorization: `Bearer ${token}` } : {}) },
          signal: AbortSignal.timeout(timeoutMs),
        });
        try {
          if (response.status === 429 || (response.status === 403 &&
            (response.headers.has('retry-after') || response.headers.get('x-ratelimit-remaining') === '0'))) {
            throw new DiscoveryError('rate-limited', cooldown(response.headers, now()));
          }
          if (response.status >= 300 && response.status < 400) throw new DiscoveryError('redirect-refused');
          if (response.status >= 500) throw new DiscoveryError('source-unavailable');
          if (response.status !== 200) {
            const retryAt = response.status === 403 ? cooldown(response.headers, now()) : undefined;
            throw new DiscoveryError(response.status === 401 || response.status === 403 ? 'access-denied' : 'request-refused', retryAt);
          }
          payload = await boundedJson(response);
          if (response.headers.get('x-ratelimit-remaining') === '0') notBefore = cooldown(response.headers, now());
          break;
        } finally {
          if (response.body && !response.bodyUsed) await response.body.cancel().catch(() => undefined);
        }
      } catch (error) {
        const code = error instanceof DiscoveryError ? error.code : error instanceof SyntaxError ? 'invalid-response' : 'source-unavailable';
        if (error instanceof DiscoveryError && error.retryAt !== undefined) notBefore = error.retryAt;
        if (code === 'source-unavailable' && attempt === 0 && requests < maxRequests) {
          await wait(250);
          continue;
        }
        status = code;
        break;
      }
    }
    if (!payload) {
      if (status === 'complete') status = 'invalid-response';
      break;
    }
    if (!Array.isArray(payload.items) || payload.items.length > pageSize || typeof payload.incomplete_results !== 'boolean') {
      status = 'invalid-response';
      break;
    }
    if (payload.incomplete_results) {
      status = 'incomplete-search';
      // Search results are not a complete index. Rotate onward rather than retrying an expensive query.
    }

    totalDiscovered += payload.items.length;
    for (const item of payload.items) {
      const normalized = repository(item, token);
      if (!normalized) continue;
      const row = collected.get(normalized.url);
      if (row) row.domains.add(domain);
      else collected.set(normalized.url, { metadata: normalized, domains: new Set([domain]) });
    }

    if (payload.items.length === pageSize && cursor.page < maxPages && !payload.incomplete_results) cursor.page++;
    else {
      cursor.query = (cursor.query + 1) % plan.length;
      cursor.page = 1;
    }
    if (notBefore) { status = 'rate-limited'; break; }
    if (status === 'incomplete-search') break;
  }

  const records = [...collected.values()].map(({ metadata, domains }) =>
    assess(metadata, [...domains].sort(), inventory, inbox, observedAt)).sort(compareQuality);
  return { schemaVersion: 1, source: 'github-repository-search', observedAt, catalogSha256: catalog.sha256,
    status, requests, totalDiscovered, records, shortlist: records.filter((item) => item.review === 'pending').slice(0, maxShortlist).map((item) => item.url),
    checkpoint: { schemaVersion: 1, planSha256, query: cursor.query, page: cursor.page, notBefore } };
}

async function readBoundedFile(path) {
  const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const stats = await file.stat();
    if (!stats.isFile() || stats.size > maxLocalBytes) throw new DiscoveryError('invalid-local-file');
    const area = Buffer.alloc(stats.size + 1);
    let offset = 0;
    while (offset < area.length) {
      const { bytesRead } = await file.read(area, offset, area.length - offset, offset);
      if (!bytesRead) break;
      offset += bytesRead;
    }
    if (offset !== stats.size) throw new DiscoveryError('invalid-local-file');
    return area.toString('utf8', 0, offset);
  } finally {
    await file.close();
  }
}

async function publishState(directory, name, text, immutable = false) {
  const staging = await mkdtemp(join(directory, '.discovery-'));
  const from = join(staging, 'data');
  const to = join(directory, name);
  try {
    await writeFile(from, text, { flag: 'wx', mode: 0o600 });
    if (immutable) {
      try { await link(from, to); } catch (error) {
        if (error.code !== 'EEXIST' || await readBoundedFile(to) !== text) throw error;
      }
    } else await rename(from, to);
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}

export async function persistDiscovery(directory, store, report) {
  const reportId = hash(report);
  const name = `discovery-${reportId}.json`;
  await publishState(directory, name, JSON.stringify(report, null, 2) + '\n', true);
  const inbox = await store.readInbox();
  const shortlisted = new Set(report.shortlist);
  let submitted = 0;
  for (const entry of report.records) {
    if (!shortlisted.has(entry.url) || entry.review !== 'pending') continue;
    const current = inbox.candidates.find((item) => item.url === entry.url);
    if (current && ['accepted', 'deferred', 'rejected'].includes(current.review)) continue;
    const fingerprint = hash(entry);
    if (current?.submissions.some((item) => item.channel === 'public-metadata'
      && item.contributor === 'github-rest' && item.evidenceRef?.endsWith(`#${fingerprint}`))) continue;
    await store.submit({ url: entry.url, domains: entry.domains,
      provenance: { channel: 'public-metadata', contributor: 'github-rest', receivedAt: report.observedAt,
        evidenceRef: `${name}#${fingerprint}` } });
    submitted++;
  }
  await publishState(directory, 'discovery-checkpoint.json', JSON.stringify(report.checkpoint) + '\n');
  return { report: name, submitted };
}

async function main(args) {
  if (args[0] === 'submit' && args.length === 3) {
    const store = await CatalogFileStore.open(args[1]);
    await store.submit({ url: args[2], domains: [], provenance: {
      channel: 'manual', contributor: 'local-maintainer', receivedAt: new Date().toISOString(),
    } });
    console.log('Manual candidate recorded for review.');
    return;
  }
  if (args[0] !== 'run' || args.length !== 4) throw new DiscoveryError('usage');
  const directory = await realpath(args[1]);
  const catalog = await ResourceCatalog.open(await readBoundedFile(args[2]), args[3]);
  const store = await CatalogFileStore.open(directory);
  const lockPath = join(directory, 'discovery.lock');
  const lock = await open(lockPath, 'wx', 0o600);
  try {
    let previous;
    try { previous = JSON.parse(await readBoundedFile(join(directory, 'discovery-checkpoint.json'))); }
    catch (error) { if (!missing(error)) throw new DiscoveryError('invalid-checkpoint'); }
    const report = await discoverRepositories({
      catalog, inbox: await store.readInbox(), previous, token: process.env.AIDEX_GITHUB_TOKEN,
    });
    if (report.requests === 0 && report.status === 'rate-limited') {
      console.log('Discovery paused by the saved cooldown.');
      return;
    }
    const result = await persistDiscovery(directory, store, report);
    console.log(JSON.stringify({ status: report.status, requests: report.requests, ...result }));
    if (!['complete', 'rate-limited', 'incomplete-search'].includes(report.status)) process.exitCode = 1;
  } finally {
    await lock.close();
    await unlink(lockPath);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { await main(process.argv.slice(2)); } catch (error) {
    console.error(error instanceof DiscoveryError && error.code === 'usage'
      ? 'Usage: node scripts/discover-resources.mjs run STORE SNAPSHOT SHA256 | submit STORE HTTPS_URL'
      : `Discovery stopped: ${error instanceof DiscoveryError ? error.code : 'local-store-or-catalog-unavailable'}`);
    process.exitCode = 1;
  }
}
