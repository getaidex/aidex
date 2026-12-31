# `@aidex/catalog` API reference

Version 2.0.0. These exports complement the [package README](https://github.com/getaidex/aidex/tree/main/packages/catalog#readme), which covers installation, the main API and limitations.

| Export | Purpose |
| --- | --- |
| `BlueprintProposal` | A suggested change to a blueprint, for review |
| `CandidateSubmission` | A resource proposed for the catalog |
| `CatalogEvidence` | Evidence attached to a resource |
| `CatalogResource` | One catalog resource record |
| `CatalogSnapshot` | A versioned set of resources |
| `DiscoveryCandidate` | A submission awaiting review |
| `DiscoveryInbox` | Pending candidates and decisions |
| `DiscoveryReviewDecision` | A reviewer decision |
| `IntegrationLevel` | How deeply a resource is integrated |
| `ModelCatalogEntry` | A provider and model with its capabilities and lifecycle |
| `ModelCatalogFilter` | Filter for `ModelCatalog` queries |
| `ModelLifecycle` | Status and dates of a model |
| `ModelLifecycleStatus` | `active`, `preview`, `deprecated` or `retired` |
| `ProjectBlueprint` | Output of `planProject` |
| `ProjectRequirements` | Input of `planProject` |
| `ResourceStack` | Frameworks and runtimes to match |
| `acceptBlueprintProposal` | Applies a validated proposal |
| `canonicalResourceSource` | Normalizes a resource source URL |
| `catalogDigest` | SHA-256 of a snapshot |
| `readDiscoveryInbox` | Validates and reads an inbox |
| `reviewCandidate` | Records a review decision |
| `serializeCatalogSnapshot` | Stable serialization of a snapshot |
| `submitCandidate` | Adds a candidate to an inbox |
| `validateBlueprintProposal` | Checks a proposal against a blueprint |
| `validateCandidateSubmission` | Checks untrusted submission data |

## Declarations

```ts
interface BlueprintProposal {
    readonly schemaVersion: 1;
    readonly blueprintVersion: string;
    readonly catalogSha256: string;
    readonly provenance: {
        readonly agent: string;
        readonly submittedAt: string;
    };
    readonly changes: readonly ProposalChange[];
}

interface CandidateSubmission {
    readonly url: string;
    readonly domains: readonly string[];
    readonly provenance: {
        readonly channel: 'manual' | 'public-metadata' | 'agent-proposal';
        readonly contributor: string;
        readonly receivedAt: string;
        readonly evidenceRef?: string;
    };
}

interface CatalogEvidence {
    readonly status: 'verified' | 'failed' | 'unknown' | 'not-assessed';
    readonly assessedAt?: string;
    readonly reassessAt?: string;
    readonly references: readonly string[];
}

interface CatalogResource {
    readonly id: string;
    readonly name: string;
    readonly source?: string;
    readonly type: string;
    readonly capabilities: readonly string[];
    readonly version?: string;
    readonly revision?: string;
    readonly artifactSha256?: string;
    readonly compatibility: ResourceStack;
    readonly dependencies: readonly string[];
    readonly requirements: readonly string[];
    readonly license?: string;
    readonly commercialUse: 'allowed' | 'restricted' | 'unknown';
    readonly cost: 'zero-fee' | 'paid' | 'unknown';
    readonly sourceEvidence: CatalogEvidence;
    readonly runtimeEvidence: CatalogEvidence;
    readonly securityFindings: readonly string[];
    readonly shieldRef?: string;
    readonly disposition: 'candidate' | 'reference' | 'quarantined' | 'rejected';
    readonly alternatives: readonly string[];
    readonly overlaps: readonly string[];
    readonly recipes: readonly string[];
}

interface CatalogSnapshot {
    readonly schemaVersion: 1;
    readonly version: string;
    readonly resources: readonly CatalogResource[];
}

interface DiscoveryCandidate {
    readonly url: string;
    readonly domains: readonly string[];
    readonly submissions: readonly CandidateSubmission['provenance'][];
    readonly review: 'pending' | 'reviewing' | 'deferred' | 'rejected' | 'accepted';
    readonly reviewHistory?: readonly (DiscoveryReviewDecision & {
        readonly state: DiscoveryCandidate['review'];
    })[];
}

interface DiscoveryInbox {
    readonly schemaVersion: 1;
    readonly candidates: readonly DiscoveryCandidate[];
}

interface DiscoveryReviewDecision {
    readonly maintainer: string;
    readonly decidedAt: string;
    readonly reason: string;
}

type IntegrationLevel = 'native' | 'protocol' | 'blueprint-only';

interface ModelCatalogEntry {
    readonly providerType: string;
    readonly modelId: string;
    readonly aliases?: readonly string[];
    readonly modalities: ModalityCapabilities;
    readonly structuredOutput: boolean;
    readonly toolCalling: boolean;
    readonly streaming: boolean;
    readonly contextWindowTokens: number;
    readonly pricing?: {
        readonly inputPricePerMillion: number;
        readonly outputPricePerMillion: number;
    };
    readonly latencyHintMs?: number;
    readonly lifecycle: ModelLifecycle;
    readonly lastVerifiedAt?: string;
    readonly metadata?: Metadata;
}

interface ModelCatalogFilter {
    readonly providerType?: string;
    readonly modalities?: readonly ('text' | 'image' | 'file' | 'audio' | 'video')[];
    readonly structuredOutput?: boolean;
    readonly toolCalling?: boolean;
    readonly streaming?: boolean;
    readonly status?: ModelLifecycleStatus;
}

interface ModelLifecycle {
    readonly status: ModelLifecycleStatus;
    readonly deprecatedAt?: string;
    readonly retiresAt?: string;
    readonly replacedBy?: string;
}

type ModelLifecycleStatus = 'active' | 'preview' | 'deprecated' | 'retired';

interface ProjectBlueprint {
    readonly version: string;
    readonly assessedAt: string;
    readonly catalog: {
        readonly version: string;
        readonly sha256: string;
    };
    readonly project: ProjectRequirements;
    readonly recommendations: readonly {
        readonly capability: string;
        readonly resourceId: string;
        readonly integration: 'blueprint-only';
    }[];
    readonly unresolved: readonly string[];
    readonly architecture: readonly string[];
    readonly dependencies: readonly string[];
    readonly security: readonly string[];
    readonly implementation: readonly string[];
    readonly recipes: readonly string[];
}

interface ProjectRequirements {
    readonly description: string;
    readonly stack: ResourceStack;
    readonly detected?: {
        readonly stack: ResourceStack;
        readonly evidence: readonly string[];
    };
    readonly capabilities: readonly {
        readonly id: string;
        readonly integration: IntegrationLevel;
    }[];
}

interface ResourceStack {
    readonly frameworks?: readonly string[];
    readonly languages?: readonly string[];
    readonly platforms?: readonly string[];
    readonly runtimes?: readonly string[];
}

function acceptBlueprintProposal(input: unknown, blueprint: ProjectBlueprint, catalog: ResourceCatalog, authorize: (proposal: BlueprintProposal) => string | undefined): {
    proposal: BlueprintProposal;
    developer: string;
    scope: "local-project";
};

function canonicalResourceSource(input: string): string;

function catalogDigest(text: string): Promise<string>;

function readDiscoveryInbox(input: unknown): DiscoveryInbox;

function reviewCandidate(inbox: DiscoveryInbox, url: string, review: DiscoveryCandidate['review'], authorize: (url: string, review: DiscoveryCandidate['review'], current: Readonly<DiscoveryCandidate>) => boolean, decision?: DiscoveryReviewDecision): DiscoveryInbox;

function serializeCatalogSnapshot(value: CatalogSnapshot): string;

function submitCandidate(inbox: DiscoveryInbox, input: unknown): DiscoveryInbox;

function validateBlueprintProposal(input: unknown, blueprint: ProjectBlueprint, catalog: ResourceCatalog): BlueprintProposal;

function validateCandidateSubmission(input: unknown): CandidateSubmission;
```
