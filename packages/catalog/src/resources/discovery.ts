import { arrayOf, canonicalResourceSource, fields, portableReference, requireCondition, timestamp, validId, validText } from './validation.js';

export interface CandidateSubmission {
  readonly url: string;
  readonly domains: readonly string[];
  readonly provenance: {
    readonly channel: 'manual' | 'public-metadata' | 'agent-proposal';
    readonly contributor: string;
    readonly receivedAt: string;
    readonly evidenceRef?: string;
  };
}

export interface DiscoveryReviewDecision {
  readonly maintainer: string;
  readonly decidedAt: string;
  readonly reason: string;
}

export interface DiscoveryCandidate {
  readonly url: string;
  /** Empty classification applies to all capability domains. */
  readonly domains: readonly string[];
  readonly submissions: readonly CandidateSubmission['provenance'][];
  readonly review: 'pending' | 'reviewing' | 'deferred' | 'rejected' | 'accepted';
  readonly reviewHistory?: readonly (DiscoveryReviewDecision & { readonly state: DiscoveryCandidate['review'] })[];
}

export interface DiscoveryInbox {
  readonly schemaVersion: 1;
  readonly candidates: readonly DiscoveryCandidate[];
}

function provenance(input: unknown): CandidateSubmission['provenance'] {
  const data = fields(input, ['channel', 'contributor', 'receivedAt', 'evidenceRef']);
  requireCondition(['manual', 'public-metadata', 'agent-proposal'].some((channel) => data.channel === channel)
    && validId(data.contributor) && timestamp(data.receivedAt)
    && (data.evidenceRef === undefined || portableReference(data.evidenceRef)), 'Invalid discovery provenance');
  return { channel: data.channel, contributor: data.contributor, receivedAt: data.receivedAt,
    evidenceRef: data.evidenceRef } as CandidateSubmission['provenance'];
}

const ordered = <T extends string>(items: readonly T[]): T[] => [...new Set(items)].sort();
const provenanceKey = (value: CandidateSubmission['provenance']) =>
  JSON.stringify([value.receivedAt, value.channel, value.contributor, value.evidenceRef ?? null]);

function sortSubmissions(items: readonly CandidateSubmission['provenance'][]) {
  const distinct = new Map(items.map((item) => [provenanceKey(item), item]));
  return [...distinct.keys()].sort().map((key) => distinct.get(key)!);
}

export function validateCandidateSubmission(input: unknown): CandidateSubmission {
  const data = fields(input, ['url', 'domains', 'provenance']);
  requireCondition(validText(data.url) && arrayOf(data.domains, validId), 'Invalid discovery candidate');
  return { url: canonicalResourceSource(data.url), domains: ordered(data.domains as string[]), provenance: provenance(data.provenance) };
}

const reviewStates = ['pending', 'reviewing', 'deferred', 'rejected', 'accepted'] as const;

function reviewDecision(value: unknown): DiscoveryReviewDecision & { readonly state: DiscoveryCandidate['review'] } {
  const { maintainer, decidedAt, reason, state } = fields(value, ['maintainer', 'decidedAt', 'reason', 'state']);
  requireCondition(validId(maintainer) && typeof decidedAt === 'string' && timestamp(decidedAt)
    && validText(reason) && reason.length <= 600 && reviewStates.some((item) => item === state), 'Invalid discovery review history');
  return { maintainer, decidedAt, reason, state: state as DiscoveryCandidate['review'] };
}

export function readDiscoveryInbox(input: unknown): DiscoveryInbox {
  const data = fields(input, ['schemaVersion', 'candidates']);
  requireCondition(data.schemaVersion === 1 && Array.isArray(data.candidates) && data.candidates.length <= 10000, 'Unsupported discovery inbox');
  const seen = new Set<string>();
  const candidates = Array.from(data.candidates, (value): DiscoveryCandidate => {
    const entry = fields(value, ['url', 'domains', 'submissions', 'review', 'reviewHistory']);
    requireCondition(validText(entry.url) && arrayOf(entry.domains, validId) && Array.isArray(entry.submissions)
      && entry.submissions.length > 0 && entry.submissions.length <= 256
      && reviewStates.some((state) => state === entry.review), 'Invalid discovery record');
    const url = canonicalResourceSource(entry.url);
    requireCondition(!seen.has(url), 'Duplicate discovery candidate');
    seen.add(url);
    const history = entry.reviewHistory;
    requireCondition(history === undefined || (Array.isArray(history) && history.length <= 256), 'Invalid discovery review history');
    const reviewHistory = history === undefined ? undefined : Array.from(history, reviewDecision);
    requireCondition(entry.review !== 'accepted' || reviewHistory?.at(-1)?.state === 'accepted', 'Acceptance requires a maintainer decision');
    return { url, domains: ordered(entry.domains as string[]), submissions: sortSubmissions(Array.from(entry.submissions, provenance)),
      review: entry.review as DiscoveryCandidate['review'], ...(reviewHistory ? { reviewHistory } : {}) };
  });
  candidates.sort((a, b) => a.url < b.url ? -1 : Number(a.url > b.url));
  return { schemaVersion: 1, candidates };
}

export function submitCandidate(inbox: DiscoveryInbox, input: unknown): DiscoveryInbox {
  const value = validateCandidateSubmission(input);
  const entries = readDiscoveryInbox(inbox).candidates;
  const current = entries.find((entry) => entry.url === value.url);
  const allDomains = !value.domains.length || current?.domains.length === 0;
  const updated: DiscoveryCandidate = {
    url: value.url,
    domains: allDomains ? [] : ordered([...(current?.domains ?? []), ...value.domains]),
    submissions: sortSubmissions([...(current?.submissions ?? []), value.provenance]),
    review: current?.review ?? 'pending',
    ...(current?.reviewHistory ? { reviewHistory: current.reviewHistory } : {}),
  };
  return readDiscoveryInbox({ schemaVersion: 1, candidates: [...entries.filter((entry) => entry.url !== value.url), updated] });
}

/** Operator-only review transition. No state can grant Shield or catalog approval. */
export function reviewCandidate(
  inbox: DiscoveryInbox, url: string, review: DiscoveryCandidate['review'],
  authorize: (url: string, review: DiscoveryCandidate['review'], current: Readonly<DiscoveryCandidate>) => boolean,
  decision?: DiscoveryReviewDecision
): DiscoveryInbox {
  const source = canonicalResourceSource(url);
  const current = readDiscoveryInbox(inbox);
  const entry = current.candidates.find((candidate) => candidate.url === source);
  requireCondition(reviewStates.includes(review) && entry && (review !== 'accepted' || decision !== undefined)
    && authorize(source, review, structuredClone(entry)) === true, 'Discovery review is not authorized');
  const transition = decision && reviewDecision({ ...decision, state: review });
  if (transition && entry.review === review && entry.reviewHistory?.at(-1)?.state === review) return current;
  const updated = { ...entry, review,
    ...(transition ? { reviewHistory: [...(entry.reviewHistory ?? []), transition] } : {}) };
  return readDiscoveryInbox({ schemaVersion: 1, candidates: current.candidates.map((candidate) =>
    candidate.url === source ? updated : candidate) });
}
