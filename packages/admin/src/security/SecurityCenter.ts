export const SECURITY_DOMAINS = [
  'package-and-supply-chain', 'installation-and-build', 'ai-execution', 'mcp-and-tools',
  'credentials-and-privacy', 'resource-trust', 'security-audit', 'usage-and-cost',
] as const;

export type SecurityDomain = typeof SECURITY_DOMAINS[number];
export type SecurityStatus = 'passed' | 'failed' | 'partial' | 'unknown' | 'not-assessed' | 'not-applicable';
export type SecurityCard = 'securityProfile' | 'runtimePolicy' | 'resourceIntegrity' | 'releaseReadiness';
export type SecuritySection = 'overview' | 'policies' | 'resources' | 'auditLogs';
export type SecurityEvidenceKind = 'production' | 'local' | 'simulated' | 'unknown';

export interface SecurityScope {
  readonly principalId: string;
  readonly tenantId: string;
}

/** Host projection of existing findings, policy views, resource records, or audit events. */
export interface SecurityCenterRecord {
  readonly tenantId: string;
  readonly section: SecuritySection;
  readonly domain: SecurityDomain;
  readonly card: SecurityCard;
  readonly status: SecurityStatus;
  readonly assessedAt?: string;
  readonly evidenceKind?: SecurityEvidenceKind;
}

export interface SecurityCenterSource {
  /** Authenticate and authorize this read using request/session state owned by the host. */
  authorizeRead(): Promise<SecurityScope | undefined>;
  /** Apply tenant filters before reading and return newest records first, up to the supplied limit. */
  read(scope: Readonly<SecurityScope>, limit: number): Promise<readonly SecurityCenterRecord[]>;
}

export interface SecurityFinding {
  readonly id: string;
  readonly domain: SecurityDomain;
  readonly status: SecurityStatus;
  readonly assessedAt?: string;
  readonly evidence: SecurityEvidenceKind;
  readonly remediation: string;
}

export interface SecurityOverviewCard {
  readonly status: SecurityStatus;
  readonly assessedAt?: string;
  readonly limitations: readonly string[];
}

export interface SecurityCenterSnapshot {
  readonly overview: Readonly<Record<SecurityCard, SecurityOverviewCard>>;
  readonly domains: Readonly<Record<SecurityDomain, SecurityStatus>>;
  readonly findings: readonly SecurityFinding[];
  readonly policies: readonly SecurityFinding[];
  readonly resources: readonly SecurityFinding[];
  readonly auditLogs: readonly SecurityFinding[];
}

const maxRecords = 100;
const cards: readonly SecurityCard[] = ['securityProfile', 'runtimePolicy', 'resourceIntegrity', 'releaseReadiness'];
const sections: readonly SecuritySection[] = ['overview', 'policies', 'resources', 'auditLogs'];
const statuses: readonly SecurityStatus[] = ['passed', 'failed', 'partial', 'unknown', 'not-assessed', 'not-applicable'];
const evidenceKinds: readonly SecurityEvidenceKind[] = ['production', 'local', 'simulated', 'unknown'];

const guidance: Record<SecurityDomain, string> = {
  'package-and-supply-chain': 'Review release-gate and dependency evidence.',
  'installation-and-build': 'Verify the locked install, build and platform artifacts.',
  'ai-execution': 'Verify host policy, worker isolation and cancellation.',
  'mcp-and-tools': 'Review session authorization and least-privilege tool grants.',
  'credentials-and-privacy': 'Review credential handling, data egress and redaction.',
  'resource-trust': 'Review the pinned resource, approval and revocation status.',
  'security-audit': 'Review the authorized audit source and retention coverage.',
  'usage-and-cost': 'Verify request limits, quotas and spend controls.',
};

function aggregate(findings: readonly SecurityFinding[]): SecurityStatus {
  const values = new Set(findings.map((finding) => finding.status));
  if (values.has('failed')) return 'failed';
  values.delete('not-applicable');
  if (values.has('partial') || (values.has('passed') && values.size > 1)) return 'partial';
  if (values.has('unknown')) return 'unknown';
  if (values.has('not-assessed')) return 'not-assessed';
  if (values.has('passed')) return 'passed';
  return findings.length ? 'not-applicable' : 'unknown';
}

function timestamp(value: unknown): string | undefined {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T/.test(value)) return undefined;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : undefined;
}

function finding(record: SecurityCenterRecord, id: string): SecurityFinding {
  const assessedAt = timestamp(record.assessedAt);
  const evidence = assessedAt && evidenceKinds.includes(record.evidenceKind!) ? record.evidenceKind! : 'unknown';
  let status = statuses.includes(record.status) ? record.status : 'unknown';
  if (status === 'passed') {
    if (evidence === 'unknown') status = 'unknown';
    else if (evidence === 'simulated' || (record.card === 'runtimePolicy' && evidence !== 'production')) status = 'partial';
  }
  return { id, domain: record.domain, status, assessedAt, evidence,
    remediation: status === 'passed' || status === 'not-applicable' ? '' : guidance[record.domain] };
}

function summarize(findings: readonly SecurityFinding[]): SecurityOverviewCard {
  const assessedAt = findings.flatMap((item) => item.assessedAt ? [item.assessedAt] : []).sort().at(-1);
  const limitations: string[] = [];
  if (!findings.length || findings.some((item) => item.evidence === 'unknown'
    || item.status === 'unknown' || item.status === 'not-assessed')) limitations.push('Assessment evidence is missing or incomplete.');
  if (findings.some((item) => item.evidence === 'simulated')) limitations.push('Simulated evidence does not certify production enforcement.');
  if (findings.some((item) => item.status === 'partial' && item.evidence === 'local')) limitations.push('Local checks provide partial coverage.');
  return { status: aggregate(findings), assessedAt, limitations };
}

export async function readSecurityCenter(source?: SecurityCenterSource): Promise<SecurityCenterSnapshot> {
  let scope: SecurityScope | undefined;
  let records: readonly SecurityCenterRecord[];
  try {
    const authorized = await source?.authorizeRead();
    if (!source || !authorized || typeof authorized.tenantId !== 'string' || !authorized.tenantId.trim()
      || typeof authorized.principalId !== 'string' || !authorized.principalId.trim()) throw new Error();
    scope = Object.freeze({ principalId: authorized.principalId, tenantId: authorized.tenantId });
    records = await source.read(scope, maxRecords);
    if (!Array.isArray(records)) throw new Error();
  } catch {
    // Source errors may contain credentials, raw evidence or foreign tenant metadata.
    throw new Error('Security Center read unavailable');
  }

  const scoped = records.slice(0, maxRecords)
    .filter((record) => record?.tenantId === scope.tenantId && SECURITY_DOMAINS.includes(record.domain)
      && cards.includes(record.card) && sections.includes(record.section))
    .map((record, index) => ({ section: record.section, card: record.card, finding: finding(record, `finding-${index + 1}`) }));
  const findings = scoped.map((record) => record.finding);
  const bySection = (section: SecuritySection) => scoped.filter((record) => record.section === section).map((record) => record.finding);
  const card = (name: SecurityCard): SecurityOverviewCard => {
    const group = scoped.filter((record) => record.card === name);
    const summary = summarize(group.map((record) => record.finding));
    if (summary.status === 'passed' && !group.some((record) => record.section === 'overview')) {
      return { ...summary, status: 'partial', limitations: ['Card-level assessment is missing.'] };
    }
    return summary;
  };
  const domains = Object.fromEntries(SECURITY_DOMAINS.map((domain) => [
    domain, aggregate(findings.filter((item) => item.domain === domain)),
  ])) as Record<SecurityDomain, SecurityStatus>;
  return {
    overview: {
      securityProfile: card('securityProfile'),
      runtimePolicy: card('runtimePolicy'),
      resourceIntegrity: card('resourceIntegrity'),
      releaseReadiness: card('releaseReadiness'),
    },
    domains,
    findings, policies: bySection('policies'), resources: bySection('resources'), auditLogs: bySection('auditLogs'),
  };
}
