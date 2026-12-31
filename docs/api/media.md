# `@aidex/media` API reference

Version 2.0.0. Start with the [package README](https://github.com/getaidex/aidex/tree/main/packages/media#readme) for installation and a quick start. Every export of `@aidex/media` is described here.

## Contents

- [Request, result and error handling](#request-result-and-error-handling)
- [Engines](#engines)
- [Workflows](#workflows)
- [Configuration](#configuration)
- [Shared types](#shared-types)
- [Manifest, metadata and identifiers](#manifest-metadata-and-identifiers)
- [Typed errors](#typed-errors)
- [Subpath exports](#subpath-exports)

## Request, result and error handling

```ts
import { ImageGenerateEngine, InvalidMediaEngineInputError, UnparsableProviderResponseError, type ImageGenerateRequest, type ImageGenerateResult } from '@aidex/media';
import { GeminiProvider, ProviderError } from '@aidex/providers';

const provider = new GeminiProvider({ apiKey: process.env.GEMINI_API_KEY });
const input: ImageGenerateRequest = { brief: 'Product photo on a plain background', outputFormat: 'png' };

try {
  const result: ImageGenerateResult = await new ImageGenerateEngine().execute({
    config: { provider },
    provider,
    request: { strategy: 'media.image.generate', input },
  });
  console.log(result.artifactType, result.specification);
} catch (error) {
  if (error instanceof InvalidMediaEngineInputError) console.error('Fix the request:', error.message);
  else if (error instanceof UnparsableProviderResponseError) console.error('Unreadable answer:', error.strategyName);
  else if (error instanceof ProviderError) console.error('Provider failed:', error.message);
  else throw error;
}
```

## Engines

Each engine validates the request, renders a registered prompt, calls `context.provider` and parses the answer. The matching strategy does the same work for kernel dispatch: construct it with a `PromptRegistry` and register it on `Aidex` or `AIBuilder`. Parsers turn a `ProviderResponse` into the result type.

### `media.image.generate`

Generates a new image from a creative brief.

Engine `ImageGenerateEngine`, strategy `ImageGenerateStrategy`, parser `parseImageGenerateResponse`, prompt `IMAGE_GENERATE_PROMPT` (id `IMAGE_GENERATE_PROMPT_ID`).

```ts
interface ImageGenerateRequest extends MediaBrief {
    readonly dimensions?: ImageDimensions;
    readonly outputFormat?: ImageOutputFormat;
}

type ImageGenerateResult = MediaAssetResult;
```

### `media.image.edit`

Edits an existing image according to a creative brief.

Engine `ImageEditEngine`, strategy `ImageEditStrategy`, parser `parseImageEditResponse`, prompt `IMAGE_EDIT_PROMPT` (id `IMAGE_EDIT_PROMPT_ID`).

```ts
interface ImageEditRequest extends MediaBrief {
    readonly source: MediaSource;
    readonly outputFormat?: ImageOutputFormat;
}

type ImageEditResult = MediaAssetResult;
```

### `media.image.variant`

Generates variants of an existing image.

Engine `ImageVariantEngine`, strategy `ImageVariantStrategy`, parser `parseImageVariantResponse`, prompt `IMAGE_VARIANT_PROMPT` (id `IMAGE_VARIANT_PROMPT_ID`).

```ts
interface ImageVariantRequest extends MediaBrief {
    readonly source: MediaSource;
    readonly variantCount?: number;
    readonly outputFormat?: ImageOutputFormat;
}

interface ImageVariantResult {
    readonly variants: readonly MediaAssetResult[];
}
```

### `media.image.optimize`

Optimizes an existing image for file size and/or format.

Engine `ImageOptimizeEngine`, strategy `ImageOptimizeStrategy`, parser `parseImageOptimizeResponse`, prompt `IMAGE_OPTIMIZE_PROMPT` (id `IMAGE_OPTIMIZE_PROMPT_ID`).

```ts
interface ImageOptimizeRequest {
    readonly source: MediaSource;
    readonly targetFormat?: ImageOutputFormat;
    readonly maxFileSizeKb?: number;
}

interface ImageOptimizeResult extends MediaAssetResult {
    readonly requestedMaxFileSizeKb?: number;
    readonly fileSizeKb?: number;
}
```

### `media.video.generate`

Generates a new video from a creative brief.

Engine `VideoGenerateEngine`, strategy `VideoGenerateStrategy`, parser `parseVideoGenerateResponse`, prompt `VIDEO_GENERATE_PROMPT` (id `VIDEO_GENERATE_PROMPT_ID`).

```ts
interface VideoGenerateRequest extends MediaBrief {
    readonly durationSeconds?: number;
    readonly outputFormat?: VideoOutputFormat;
}

type VideoGenerateResult = MediaAssetResult;
```

### `media.video.edit`

Edits an existing video according to a creative brief.

Engine `VideoEditEngine`, strategy `VideoEditStrategy`, parser `parseVideoEditResponse`, prompt `VIDEO_EDIT_PROMPT` (id `VIDEO_EDIT_PROMPT_ID`).

```ts
interface VideoEditRequest extends MediaBrief {
    readonly source: MediaSource;
    readonly outputFormat?: VideoOutputFormat;
}

type VideoEditResult = MediaAssetResult;
```

### `media.video.storyboard`

Plans a video as a sequence of storyboard scenes from a creative brief.

Engine `VideoStoryboardEngine`, strategy `VideoStoryboardStrategy`, parser `parseVideoStoryboardResponse`, prompt `VIDEO_STORYBOARD_PROMPT` (id `VIDEO_STORYBOARD_PROMPT_ID`).

```ts
interface VideoStoryboardRequest extends MediaBrief {
    readonly sceneCount?: number;
}

interface VideoStoryboardResult {
    readonly scenes: readonly StoryboardScene[];
}
```

### `media.video.thumbnail`

Extracts or generates a thumbnail image from an existing video.

Engine `VideoThumbnailEngine`, strategy `VideoThumbnailStrategy`, parser `parseVideoThumbnailResponse`, prompt `VIDEO_THUMBNAIL_PROMPT` (id `VIDEO_THUMBNAIL_PROMPT_ID`).

```ts
interface VideoThumbnailRequest {
    readonly source: MediaSource;
    readonly timestampSeconds?: number;
    readonly outputFormat?: 'png' | 'jpg';
}

type VideoThumbnailResult = MediaAssetResult;
```

### `media.audio.generate`

Generates new audio from a creative brief.

Engine `AudioGenerateEngine`, strategy `AudioGenerateStrategy`, parser `parseAudioGenerateResponse`, prompt `AUDIO_GENERATE_PROMPT` (id `AUDIO_GENERATE_PROMPT_ID`).

```ts
interface AudioGenerateRequest extends MediaBrief {
    readonly durationSeconds?: number;
    readonly outputFormat?: AudioOutputFormat;
}

type AudioGenerateResult = MediaAssetResult;
```

### `media.audio.transcribe`

Transcribes speech in an existing audio file to text.

Engine `AudioTranscribeEngine`, strategy `AudioTranscribeStrategy`, parser `parseAudioTranscribeResponse`, prompt `AUDIO_TRANSCRIBE_PROMPT` (id `AUDIO_TRANSCRIBE_PROMPT_ID`).

```ts
interface AudioTranscribeRequest {
    readonly source: MediaSource;
    readonly language?: string;
}

interface AudioTranscribeResult {
    readonly text: string;
    readonly detectedLanguage?: string;
}
```

### `media.audio.summarize`

Summarizes the content of an existing audio file.

Engine `AudioSummarizeEngine`, strategy `AudioSummarizeStrategy`, parser `parseAudioSummarizeResponse`, prompt `AUDIO_SUMMARIZE_PROMPT` (id `AUDIO_SUMMARIZE_PROMPT_ID`).

```ts
interface AudioSummarizeRequest {
    readonly source: MediaSource;
    readonly maxLength?: number;
}

interface AudioSummarizeResult {
    readonly summary: string;
}
```

### `media.asset.convert`

Converts an existing media asset to a target format.

Engine `AssetConvertEngine`, strategy `AssetConvertStrategy`, parser `parseAssetConvertResponse`, prompt `ASSET_CONVERT_PROMPT` (id `ASSET_CONVERT_PROMPT_ID`).

```ts
interface AssetConvertRequest {
    readonly source: MediaSource;
    readonly targetFormat: string;
}

type AssetConvertResult = MediaAssetResult;
```

### `media.asset.transform`

Applies a general transform to an existing media asset.

Engine `AssetTransformEngine`, strategy `AssetTransformStrategy`, parser `parseAssetTransformResponse`, prompt `ASSET_TRANSFORM_PROMPT` (id `ASSET_TRANSFORM_PROMPT_ID`).

```ts
interface AssetTransformRequest extends MediaBrief {
    readonly source: MediaSource;
}

type AssetTransformResult = MediaAssetResult;
```

## Workflows

A workflow runs several engines in order. Call `run(input, provider, options?)`. `options` takes an `AbortSignal` and an `onEvent` callback.

| Workflow | Engines, in order | What it does |
| --- | --- | --- |
| `AudioProcessingWorkflow` | `AudioTranscribe`, `AudioSummarize` | Transcribes and summarizes an audio asset, bundled as transcript + summary. |
| `ImageEnhancementWorkflow` | `ImageOptimize`, `ImageVariant` | Optimizes an image and then generates variants of the optimized result. |
| `VideoPreparationWorkflow` | `VideoStoryboard`, `VideoThumbnail` | Plans a video storyboard and extracts a thumbnail, bundled as one prepared package. |

```ts
import { VideoPreparationWorkflow } from '@aidex/media';
import { GeminiProvider } from '@aidex/providers';

const provider = new GeminiProvider({ apiKey: process.env.GEMINI_API_KEY });
const cancel = new AbortController();

const result = await new VideoPreparationWorkflow().run({ brief: 'Product teaser', source: { url: 'https://example.com/teaser.mp4', mimeType: 'video/mp4' } }, provider, {
  signal: cancel.signal,
  onEvent: (event) => console.log(event.type),
});
console.log(result);
```

### `AudioProcessingWorkflow`

Id constant: `AUDIO_PROCESSING_WORKFLOW_ID`.

```ts
interface AudioProcessingWorkflowInput {
    readonly source: MediaSource;
    readonly language?: string;
    readonly maxLength?: number;
}

interface AudioProcessingResult {
    readonly transcript: AudioTranscribeResult;
    readonly summary: AudioSummarizeResult;
}
```

### `ImageEnhancementWorkflow`

Id constant: `IMAGE_ENHANCEMENT_WORKFLOW_ID`.

```ts
interface ImageEnhancementWorkflowInput {
    readonly brief: string;
    readonly source: MediaSource;
    readonly targetFormat?: ImageOutputFormat;
    readonly maxFileSizeKb?: number;
    readonly variantCount?: number;
    readonly outputFormat?: ImageOutputFormat;
}

interface ImageEnhancementResult {
    readonly optimized: ImageOptimizeResult;
    readonly variants: ImageVariantResult;
}
```

### `VideoPreparationWorkflow`

Id constant: `VIDEO_PREPARATION_WORKFLOW_ID`.

```ts
interface VideoPreparationWorkflowInput {
    readonly brief: string;
    readonly source: MediaSource;
    readonly sceneCount?: number;
    readonly timestampSeconds?: number;
    readonly outputFormat?: 'png' | 'jpg';
}

interface VideoPreparationResult {
    readonly storyboard: VideoStoryboardResult;
    readonly thumbnail: VideoThumbnailResult;
}
```

## Configuration

Every config is optional. `pricing` turns token usage into a cost estimate and `observability` records events on your `ObservabilityBus`.

`AssetConvertEngineConfig`, `AssetConvertStrategyConfig`, `AssetTransformEngineConfig`, `AssetTransformStrategyConfig`, `AudioGenerateEngineConfig`, `AudioGenerateStrategyConfig`, `AudioSummarizeEngineConfig`, `AudioSummarizeStrategyConfig`, `AudioTranscribeEngineConfig`, `AudioTranscribeStrategyConfig`, `ImageEditEngineConfig`, `ImageEditStrategyConfig`, `ImageGenerateEngineConfig`, `ImageGenerateStrategyConfig`, `ImageOptimizeEngineConfig`, `ImageOptimizeStrategyConfig`, `ImageVariantEngineConfig`, `ImageVariantStrategyConfig`, `VideoEditEngineConfig`, `VideoEditStrategyConfig`, `VideoGenerateEngineConfig`, `VideoGenerateStrategyConfig`, `VideoStoryboardEngineConfig`, `VideoStoryboardStrategyConfig`, `VideoThumbnailEngineConfig`, `VideoThumbnailStrategyConfig` share this shape:

```ts
interface AssetConvertEngineConfig {
    pricing?: MediaEnginePricing;
    observability?: ObservabilityBus;
}
```

`AudioProcessingWorkflowConfig`, `ImageEnhancementWorkflowConfig`, `VideoPreparationWorkflowConfig` share this shape:

```ts
interface AudioProcessingWorkflowConfig {
    readonly pricing?: MediaEnginePricing;
    readonly observability?: ObservabilityBus;
}
```

## Shared types

Types that the requests, results and workflow inputs above are built from, such as sources, briefs, pricing and enumerated values.

```ts
type ArtifactType = 'specification' | 'rendered';

type AudioOutputFormat = 'mp3' | 'wav' | 'ogg';

interface ImageDimensions {
    readonly width: number;
    readonly height: number;
}

type ImageOutputFormat = 'png' | 'jpg' | 'webp' | 'svg';

interface MediaAssetResult {
    readonly artifactType: ArtifactType;
    readonly assetUrl: string;
    readonly mimeType: string;
    readonly requestedMimeType?: string;
    readonly specification?: string;
}

interface MediaBrief {
    readonly brief: string;
}

interface MediaEnginePricing {
    readonly inputPricePerMillion: number;
    readonly outputPricePerMillion: number;
}

interface MediaSource {
    readonly url: string;
    readonly mimeType: string;
}

interface StoryboardScene {
    readonly description: string;
    readonly durationSeconds?: number;
}

type VideoOutputFormat = 'mp4' | 'webm' | 'mov';
```

## Manifest, metadata and identifiers

| Export | Purpose |
| --- | --- |
| `MediaEngineId` | Every engine id as a constant |
| `MEDIA_ENGINE_METADATA` | One `EngineMetadata` per engine, for `@aidex/catalog` |
| `MEDIA_FEATURE_PACKAGE` | Engines, prompts, metadata and workflows for `AIBuilder.use()` |
| `MediaWorkflow` | Union of the workflow classes |

```ts
const MEDIA_ENGINE_METADATA: readonly EngineMetadata[];

const MEDIA_FEATURE_PACKAGE: FeaturePackage<MediaWorkflow>;

const MediaEngineId: {
    readonly ImageGenerate: "media.image.generate";
    readonly ImageEdit: "media.image.edit";
    readonly ImageVariant: "media.image.variant";
    readonly ImageOptimize: "media.image.optimize";
    readonly VideoGenerate: "media.video.generate";
    readonly VideoEdit: "media.video.edit";
    readonly VideoStoryboard: "media.video.storyboard";
    readonly VideoThumbnail: "media.video.thumbnail";
    readonly AudioGenerate: "media.audio.generate";
    readonly AudioTranscribe: "media.audio.transcribe";
    readonly AudioSummarize: "media.audio.summarize";
    readonly AssetConvert: "media.asset.convert";
    readonly AssetTransform: "media.asset.transform";
};

type MediaWorkflow = ImageEnhancementWorkflow | VideoPreparationWorkflow | AudioProcessingWorkflow;
```

```ts
import { MEDIA_FEATURE_PACKAGE } from '@aidex/media';
import { StubProvider } from '@aidex/providers';
import { AIBuilder } from '@aidex/sdk';

const ai = new AIBuilder().provider(new StubProvider()).use(MEDIA_FEATURE_PACKAGE).build();
console.log(MEDIA_FEATURE_PACKAGE.name, MEDIA_FEATURE_PACKAGE.engines?.length, ai);
```

## Creative recipes and artifacts

| Export | Purpose |
| --- | --- |
| `CREATIVE_ARTIFACT_KINDS` | The artifact kinds a recipe may consume or produce |
| `CreativeArtifact` | Reference to an artifact by id, kind and SHA-256 |
| `CreativeArtifactKind` | One of those kinds |
| `CreativeRecipe` | A recipe: inputs, outputs, ordered steps, requirements and gates |
| `CreativeRecipeEvidence` | How far the recipe has been exercised |
| `CreativeStep` | One recipe step |
| `parseCreativeArtifact` | Validates untrusted data as an artifact reference |
| `parseCreativeRecipe` | Validates untrusted data as a recipe |
| `CreativeBlocker` | Why a step cannot run |
| `CreativePlan` | A recipe resolved against a catalog, with its mode |
| `CreativePlanStep` | A planned step with its resources and blockers |
| `SharedContentStudio` | Plans a recipe against a verified `ResourceCatalog`. It does not execute anything |

```ts
const CREATIVE_ARTIFACT_KINDS: readonly [
    "brief",
    "reference",
    "scene",
    "rig",
    "motion",
    "glb",
    "prototype",
    "component",
    "image",
    "video",
    "audio",
    "print",
    "solid",
    "report"
];

interface CreativeArtifact {
    readonly assetId: string;
    readonly kind: CreativeArtifactKind;
    readonly sha256: string;
}

type CreativeArtifactKind = typeof CREATIVE_ARTIFACT_KINDS[number];

interface CreativeRecipe {
    readonly schemaVersion: 1 | 2;
    readonly id: string;
    readonly version: string;
    readonly purpose: string;
    readonly evidence: CreativeRecipeEvidence;
    readonly evidenceRefs: readonly string[];
    readonly compatibility: ResourceStack;
    readonly inputs: Readonly<Record<string, CreativeArtifactKind>>;
    readonly outputs: Readonly<Record<string, CreativeArtifactKind>>;
    readonly steps: readonly CreativeStep[];
    readonly requirements: readonly string[];
    readonly gates: {
        readonly structural: readonly string[];
        readonly visual: readonly string[];
    };
    readonly performance: readonly string[];
    readonly limitations: readonly string[];
}

type CreativeRecipeEvidence = 'validated' | 'historical' | 'advisory' | 'experimental';

interface CreativeStep {
    readonly id: string;
    readonly capability: string;
    readonly action: 'review' | 'protected' | 'library';
    readonly input: string;
    readonly with?: readonly string[];
    readonly output: string;
    readonly resources: readonly string[];
    readonly permissions: readonly string[];
    readonly instruction: string;
}

function parseCreativeArtifact(value: unknown, expectedKind: CreativeArtifactKind): CreativeArtifact;

function parseCreativeRecipe(value: unknown): CreativeRecipe;

type CreativeBlocker = 'manual-review' | 'no-candidate' | 'compatibility-unresolved' | 'incompatible' | 'recipe-evidence-unverified' | 'source-evidence-unverified' | 'runtime-evidence-unverified' | 'artifact-identity-unpinned';

interface CreativePlan {
    readonly recipe: CreativeRecipe;
    readonly catalog: {
        readonly version: string;
        readonly sha256: string;
    };
    readonly assessedAt: string;
    readonly mode: 'advisory' | 'host-preflight-required' | 'library-ready';
    readonly steps: readonly CreativePlanStep[];
}

interface CreativePlanStep {
    readonly id: string;
    readonly resource?: CatalogResource;
    readonly blockers: readonly CreativeBlocker[];
}

class SharedContentStudio {
    constructor(catalog: ResourceCatalog);
    plan(input: unknown, stack: ResourceStack, assessedAt: string): CreativePlan;
}
```

## Typed errors

| Error | When |
| --- | --- |
| `InvalidMediaEngineInputError` | A request failed validation. Thrown before the provider is called. `origin` names the engine or strategy |
| `UnparsableProviderResponseError` | The provider answered in a form the parser cannot read. `strategyName` and `rawContent` help diagnose it. Treat `rawContent` as sensitive |

Provider failures surface as `ProviderError` subclasses from `@aidex/providers`.

```ts
class InvalidMediaEngineInputError extends Error {
    readonly origin: string;
    constructor(origin: string, reason: string);
}

class UnparsableProviderResponseError extends Error {
    readonly strategyName: string;
    readonly rawContent: string;
    constructor(strategyName: string, rawContent: string, reason: string);
}
```

## Subpath exports

### `@aidex/media/server`

Node.js only, for trusted server code. The MCP adapter refuses these tools. Untrusted execution is disabled. `CreativeEngine` and the host policy types need 2.0.0 or later.

| Export | Purpose |
| --- | --- |
| `CreativeArtifactResult` | Output artifacts and provenance |
| `CreativeEngine` | Composes protected operations; refuses advisory plans and missing isolation |
| `CreativeExecutionOptions` | Execution arguments |
| `CreativeStepBinding` | Binds a step to a protected operation |
| `FFPROBE_CAPABILITY` | Capability description of the FFprobe tool |
| `FFprobeInspectionOptions` | Options for `inspectWithFFprobe` |
| `GLTF_VALIDATOR_CAPABILITY` | Capability description of the validator tool |
| `GltfValidationOptions` | Options for `validateWithKhronos` |
| `MEDIA_DETERMINISTIC_CAPABILITIES` | Both descriptions |
| `MediaCapabilitiesPlugin` | The same, as a kernel plugin |
| `MediaCapabilityHostPolicy` | Authorized roots, working directory and executables |
| `MediaExecutablePolicy` | One trusted executable and its limits |
| `inspectWithFFprobe` | Runs your FFprobe on one file |
| `registerMediaCapabilities` | Registers the FFprobe and glTF tools under a host policy |
| `validateWithKhronos` | Runs your glTF validator on one file |

```ts
interface CreativeArtifactResult {
    readonly artifact: CreativeArtifact;
    readonly provenance: {
        readonly recipe: string;
        readonly recipeVersion: string;
        readonly catalogSha256: string;
        readonly step: string;
        readonly inputSha256: string;
        readonly resource: string;
        readonly resourceSha256: string;
    };
}

class CreativeEngine {
    constructor(catalog: ResourceCatalog);
    execute(recipe: unknown, stack: ResourceStack, assessedAt: string, inputs: unknown, bindings: ReadonlyMap<string, CreativeStepBinding>, options?: CreativeExecutionOptions): Promise<Readonly<Record<string, CreativeArtifactResult>>>;
}

interface CreativeExecutionOptions {
    readonly signal?: AbortSignal;
    readonly onEvent?: (event: Pick<WorkflowEvent, 'type' | 'stepName'>) => void;
}

interface CreativeStepBinding {
    readonly host: ProtectedExecutionHost;
    readonly principal: AuthenticatedPrincipal;
    readonly grant: CapabilityGrant;
    readonly capability: ProtectedCapability;
    verifyArtifact(result: IsolatedResult, signal?: AbortSignal): Promise<CreativeArtifact>;
}

const FFPROBE_CAPABILITY: {
    id: string;
    version: string;
    runtime: string;
    permissions: readonly [
        "filesystem:read"
    ];
};

interface FFprobeInspectionOptions {
    readonly inputPath: string;
    readonly authorizedRoots: readonly string[];
    readonly executable?: string;
    readonly executablePrefixArgs?: readonly string[];
    readonly timeoutMs?: number;
    readonly maxOutputBytes?: number;
    readonly signal?: AbortSignal;
}

const GLTF_VALIDATOR_CAPABILITY: {
    id: string;
    version: string;
    runtime: string;
    permissions: readonly [
        "filesystem:read"
    ];
};

interface GltfValidationOptions {
    readonly inputPath: string;
    readonly authorizedRoots: readonly string[];
    readonly validatorExecutable: string;
    readonly validatorPrefixArgs?: readonly string[];
    readonly timeoutMs?: number;
    readonly maxOutputBytes?: number;
    readonly signal?: AbortSignal;
}

const MEDIA_DETERMINISTIC_CAPABILITIES: readonly [
    {
        id: string;
        version: string;
        runtime: string;
        permissions: readonly [
            "filesystem:read"
        ];
    },
    {
        id: string;
        version: string;
        runtime: string;
        permissions: readonly [
            "filesystem:read"
        ];
    }
];

class MediaCapabilitiesPlugin {
    readonly name = "aidex-media-capabilities";
    constructor(policy?: MediaCapabilityHostPolicy);
    registerTools(): Tool[];
}

interface MediaCapabilityHostPolicy {
    readonly authorizedRoots: readonly string[];
    readonly cwd: string;
    readonly ffprobe: MediaExecutablePolicy;
    readonly gltfValidator: MediaExecutablePolicy;
}

type MediaExecutablePolicy = Pick<ProcessPolicy, 'executable' | 'prefixArgs' | 'timeoutMs' | 'maxInputBytes' | 'maxOutputBytes' | 'env'>;

function inspectWithFFprobe(options: FFprobeInspectionOptions): Promise<MediaInspection>;

function registerMediaCapabilities(registry: ToolRegistry, policy?: MediaCapabilityHostPolicy): void;

function validateWithKhronos(options: GltfValidationOptions): Promise<GltfValidation>;
```

### `@aidex/media/inspect`

Browser-safe glTF structure and print geometry checks. It does not validate conformance or verify print readiness. Needs 2.0.0 or later.

```ts
import { preflightPrint, PrintPreflightError } from '@aidex/media/inspect';

try {
  const report = preflightPrint(
    { unit: 'mm', trimWidth: 90, trimHeight: 54, bleed: 3, safeMargin: 3 },
    { pageWidth: 96, pageHeight: 60, elements: [] },
  );
  console.log(report.findings, report.printReadinessVerified);
} catch (error) {
  if (!(error instanceof PrintPreflightError)) throw error;
}
```

| Export | Purpose |
| --- | --- |
| `PrintElement` | One placed element |
| `PrintFinding` | One print problem |
| `PrintFindingCode` | Problem codes |
| `PrintLayout` | Page and elements to check |
| `PrintPreflightError` | The print input is invalid |
| `PrintPreflightReport` | Findings; `printReadinessVerified` is always `false` |
| `PrintSpec` | Trim, bleed and safe margin |
| `PrintUnit` | Measurement unit |
| `preflightPrint` | Checks bleed, safe margin and image resolution geometry |
| `GltfAnimationSummary` | One animation |
| `GltfBudget` | Your maximum values |
| `GltfBudgetViolation` | A metric over budget |
| `GltfComparison` | What changed between inspections |
| `GltfInspection` | Metrics, animations and problems |
| `GltfInspectionError` | The bytes cannot be read as glTF |
| `GltfInspectionOptions` | Inspection limits |
| `GltfMetrics` | Counted metrics |
| `checkGltfBudget` | Compares metrics with your limits |
| `compareGltfInspections` | Differences between two inspections |
| `inspectGltf` | Counts what a glTF or GLB declares |

```ts
interface PrintElement {
    readonly id: string;
    readonly kind: 'image' | 'text' | 'shape';
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
    readonly pixelWidth?: number;
    readonly pixelHeight?: number;
    readonly critical?: boolean;
}

interface PrintFinding {
    readonly code: PrintFindingCode;
    readonly severity: 'error' | 'warning';
    readonly elementId?: string;
    readonly message: string;
}

type PrintFindingCode = 'page-size-mismatch' | 'low-resolution' | 'unknown-resolution' | 'aspect-mismatch' | 'insufficient-bleed' | 'outside-safe-area';

interface PrintLayout {
    readonly pageWidth: number;
    readonly pageHeight: number;
    readonly elements: readonly PrintElement[];
}

class PrintPreflightError extends Error {
    constructor(message: string);
}

interface PrintPreflightReport {
    readonly status: 'issues-found' | 'no-issues-found';
    readonly printReadinessVerified: false;
    readonly findings: readonly PrintFinding[];
    readonly effectiveDpi: Readonly<Record<string, number>>;
    readonly notChecked: readonly string[];
}

interface PrintSpec {
    readonly unit: PrintUnit;
    readonly trimWidth: number;
    readonly trimHeight: number;
    readonly bleed: number;
    readonly safeMargin: number;
    readonly minDpi?: number;
}

type PrintUnit = 'mm' | 'in' | 'pt';

function preflightPrint(spec: PrintSpec, layout: PrintLayout): PrintPreflightReport;

interface GltfAnimationSummary {
    readonly name: string;
    readonly channels: number;
    readonly duration: number | null;
}

type GltfBudget = Partial<Readonly<Record<keyof GltfMetrics, number>>>;

interface GltfBudgetViolation {
    readonly metric: keyof GltfMetrics;
    readonly limit: number;
    readonly actual: number;
}

interface GltfComparison {
    readonly deltas: Readonly<Record<keyof GltfMetrics, number>>;
    readonly removedAnimations: readonly string[];
    readonly removedJoints: readonly string[];
    readonly removedMorphTargets: readonly string[];
    readonly addedExtensions: readonly string[];
    readonly removedExtensions: readonly string[];
}

interface GltfInspection {
    readonly format: 'glb' | 'gltf';
    readonly metrics: GltfMetrics;
    readonly animations: readonly GltfAnimationSummary[];
    readonly jointNames: readonly string[];
    readonly morphs: readonly {
        readonly mesh: string;
        readonly targets: number;
        readonly names: readonly string[];
    }[];
    readonly extensionsUsed: readonly string[];
    readonly extensionsRequired: readonly string[];
    readonly problems: readonly string[];
}

class GltfInspectionError extends Error {
    constructor(message: string);
}

interface GltfInspectionOptions {
    readonly maxBytes?: number;
    readonly maxJsonBytes?: number;
}

interface GltfMetrics {
    readonly bytes: number;
    readonly nodes: number;
    readonly meshes: number;
    readonly primitives: number;
    readonly triangles: number;
    readonly instancedTriangles: number;
    readonly vertices: number;
    readonly materials: number;
    readonly textures: number;
    readonly images: number;
    readonly skins: number;
    readonly joints: number;
    readonly animations: number;
    readonly morphTargets: number;
    readonly externalUris: number;
}

function checkGltfBudget(inspection: GltfInspection, budget: GltfBudget): GltfBudgetViolation[];

function compareGltfInspections(before: GltfInspection, after: GltfInspection): GltfComparison;

function inspectGltf(input: Uint8Array | ArrayBuffer, options?: GltfInspectionOptions): GltfInspection;
```

### `@aidex/media/studio`

Runs executable library recipes. Advisory recipes and protected steps are refused. `timeoutMs` stops waiting but cannot interrupt synchronous work. Needs 2.0.0 or later.

```ts
import * as layout from '@aidex/design/layout';
import {
  createMemoryArtifactStore, createCreativeLibrary, createPrintFunctions, runCreativePlan,
} from '@aidex/media/studio';
import { getCreativeRecipe, loadCreativeCatalog } from '@aidex/media/creative-data';

const store = createMemoryArtifactStore();
const brief = await store.put('brief', JSON.stringify({
  schemaVersion: 1, id: 'asha-card', title: 'Business card',
  content: { name: 'Asha Rao', contact: ['asha@example.com'] },
  style: { id: 'house', version: '1.0.0', colors: { accent: '#1d4ed8', ink: '#111827', paper: '#ffffff' } },
}));
const run = await runCreativePlan({
  recipe: getCreativeRecipe('print-production'),
  catalog: await loadCreativeCatalog(),
  library: createCreativeLibrary(createPrintFunctions(layout)),
  store,
  inputs: { brief },
  assessedAt: new Date().toISOString(),
});
console.log(run.status); // 'completed' | 'awaiting-review' | 'rejected'
// A review step pauses with 'awaiting-review'. Resume with the same recipe and inputs plus `approvals`.
// Your application decides who may approve: the runner records `reviewer` and does not authenticate it.
```

| Export | Purpose |
| --- | --- |
| `CREATIVE_ARTIFACT_KINDS` | All artifact kinds |
| `CreativeRecipe` | Recipe contract |
| `CreativeStep` | Recipe step |
| `parseCreativeArtifact` | Validates an artifact reference |
| `parseCreativeRecipe` | Validates a recipe |
| `SharedContentStudio` | Recipe planner |
| `ArtifactRef` | Artifact id, kind and digest |
| `CollectionManifest` | A coordinated set of items |
| `CreativeApproval` | Approval bound to a recipe and reviewed bytes |
| `CreativeArtifact` | Artifact reference |
| `CreativeArtifactKind` | Artifact kind |
| `CreativeArtifactStore` | Store contract: implement it to persist artifacts |
| `CreativeBrief` | Content and style for a job |
| `CreativeLibrary` | Registered functions |
| `CreativeLibraryFunction` | One host function (trusted code) |
| `CreativeLibraryInput` | Input a function receives |
| `CreativeLibraryOutput` | Output a function returns |
| `CreativePendingReview` | What a paused run wants reviewed |
| `CreativeRunError` | A run was refused or failed; see `code` |
| `CreativeRunErrorCode` | Failure codes |
| `CreativeRunLimits` | Run limits |
| `CreativeRunOptions` | Arguments of `runCreativePlan` |
| `CreativeRunResult` | Status, artifacts, provenance and pending review |
| `CreativeStepRecord` | Record of one step |
| `DeliveryManifest` | What a run delivers |
| `StudioChecksApi` | Design check functions you pass in |
| `StudioDocumentApi` | Document inspection functions you pass in |
| `StudioLayoutApi` | Layout functions you pass in |
| `StyleManifest` | Named colours and style version |
| `createAssetQualityFunctions` | Functions for the asset quality recipe |
| `createCollectionFunctions` | Functions for the collection recipe |
| `createCreativeLibrary` | Registry of host functions that `library` steps call |
| `createDocumentFunctions` | Functions for the document quality recipe; needs `@aidex/document/inspect` |
| `createMemoryArtifactStore` | In-memory artifact store |
| `createPrintFunctions` | Functions for the print recipe; needs `@aidex/design/layout` |
| `parseCreativeBrief` | Validates a brief |
| `parseStyleManifest` | Validates a style manifest |
| `runCreativePlan` | Runs a recipe and returns status, artifacts and provenance |
| `sha256Hex` | SHA-256 of text or bytes |

```ts
interface ArtifactRef {
    readonly name: string;
    readonly artifact: CreativeArtifact;
    readonly mimeType: string;
}

interface CollectionManifest {
    readonly schemaVersion: 1;
    readonly type: 'collection';
    readonly briefId: string;
    readonly style: StyleManifest;
    readonly items: readonly ArtifactRef[];
    readonly approval: CreativeArtifact;
}

interface CreativeApproval {
    readonly stepId: string;
    readonly recipeSha256: string;
    readonly inputSha256: readonly string[];
    readonly decision: 'approved' | 'rejected';
    readonly reviewer: string;
    readonly artifact?: CreativeArtifact;
}

interface CreativeArtifactStore {
    read(artifact: CreativeArtifact, signal?: AbortSignal): Promise<Uint8Array>;
    write(output: CreativeLibraryOutput & {
        readonly kind: CreativeArtifactKind;
        readonly sha256: string;
    }, signal?: AbortSignal): Promise<string>;
}

interface CreativeBrief {
    readonly schemaVersion: 1;
    readonly id: string;
    readonly title: string;
    readonly intent?: string;
    readonly content: {
        readonly name: string;
        readonly role?: string;
        readonly organisation?: string;
        readonly contact?: readonly string[];
    };
    readonly style: StyleManifest;
}

interface CreativeLibrary {
    get(capability: string): CreativeLibraryFunction | undefined;
    readonly capabilities: readonly string[];
}

interface CreativeLibraryFunction {
    readonly capability: string;
    readonly version: string;
    readonly inputs: readonly CreativeArtifactKind[];
    readonly output: CreativeArtifactKind;
    run(inputs: readonly CreativeLibraryInput[], context: {
        readonly signal: AbortSignal;
    }): CreativeLibraryOutput | Promise<CreativeLibraryOutput>;
}

interface CreativeLibraryInput {
    readonly artifact: CreativeArtifact;
    readonly bytes: Uint8Array;
}

interface CreativeLibraryOutput {
    readonly bytes: Uint8Array;
    readonly mimeType: string;
}

interface CreativePendingReview {
    readonly stepId: string;
    readonly instruction: string;
    readonly recipeSha256: string;
    readonly inputSha256: readonly string[];
    readonly inputs: readonly CreativeArtifact[];
    readonly expectedKind: CreativeArtifactKind;
}

class CreativeRunError extends Error {
    readonly code: CreativeRunErrorCode;
    readonly stepId?: string | undefined;
    readonly cause?: unknown | undefined;
    constructor(code: CreativeRunErrorCode, message: string, stepId?: string | undefined, cause?: unknown | undefined);
}

type CreativeRunErrorCode = 'not-executable' | 'unregistered-capability' | 'contract-mismatch' | 'invalid-input' | 'invalid-approval' | 'limit-exceeded' | 'timeout' | 'step-failed';

interface CreativeRunLimits {
    readonly maxInputBytes?: number;
    readonly maxOutputBytes?: number;
    readonly timeoutMs?: number;
}

interface CreativeRunOptions {
    readonly recipe: unknown;
    readonly catalog: ResourceCatalog;
    readonly library: CreativeLibrary;
    readonly store: CreativeArtifactStore;
    readonly inputs: Readonly<Record<string, CreativeArtifact>>;
    readonly assessedAt: string;
    readonly stack?: ResourceStack;
    readonly approvals?: readonly CreativeApproval[];
    readonly signal?: AbortSignal;
    readonly limits?: CreativeRunLimits;
    readonly onStep?: (event: {
        readonly type: 'step-started' | 'step-completed' | 'step-failed';
        readonly stepName: string;
    }) => void;
}

interface CreativeRunResult {
    readonly status: 'completed' | 'awaiting-review' | 'rejected';
    readonly recipe: {
        readonly id: string;
        readonly version: string;
        readonly sha256: string;
    };
    readonly catalogSha256: string;
    readonly artifacts: Readonly<Record<string, CreativeArtifact>>;
    readonly provenance: readonly CreativeStepRecord[];
    readonly review?: CreativePendingReview;
    readonly rejected?: {
        readonly stepId: string;
        readonly reviewer: string;
    };
}

interface CreativeStepRecord {
    readonly step: string;
    readonly action: 'library' | 'review';
    readonly capability: string;
    readonly by: string;
    readonly inputSha256: readonly string[];
    readonly outputSha256: string;
}

interface DeliveryManifest {
    readonly schemaVersion: 1;
    readonly type: 'delivery';
    readonly briefId: string;
    readonly status: 'ready-for-proof' | 'needs-attention';
    readonly files: readonly ArtifactRef[];
    readonly checks: readonly {
        readonly name: string;
        readonly findings: number;
    }[];
    readonly notChecked: readonly string[];
}

interface StudioChecksApi {
    contrastRatio(foreground: string, background: string): number;
}

interface StudioDocumentApi {
    assessDocumentQuality(pages: unknown, options?: unknown): {
        readonly findings: readonly unknown[];
    };
    traceFields(fields: unknown, pages: unknown): Readonly<Record<string, {
        readonly status: string;
    }>>;
    traceQuotes(quotes: unknown, pages: unknown): readonly {
        readonly status: string;
    }[];
}

interface StudioLayoutApi {
    businessCardLayout(content: unknown, style?: unknown): unknown;
    renderLayoutSvg(document: unknown): {
        readonly content: string;
    };
    toPrintPreflight(document: unknown): {
        readonly spec: PrintSpec;
        readonly layout: PrintLayout;
    };
}

interface StyleManifest {
    readonly id: string;
    readonly version: string;
    readonly colors: {
        readonly accent: string;
        readonly ink: string;
        readonly paper: string;
    };
    readonly fontFamily?: string;
}

function createAssetQualityFunctions(): CreativeLibraryFunction[];

function createCollectionFunctions(layout: StudioLayoutApi, checks: StudioChecksApi): CreativeLibraryFunction[];

function createCreativeLibrary(functions: readonly CreativeLibraryFunction[]): CreativeLibrary;

function createDocumentFunctions(document: StudioDocumentApi): CreativeLibraryFunction[];

function createMemoryArtifactStore(): {
    put(kind: CreativeArtifactKind, content: Uint8Array | string): Promise<CreativeArtifact>;
    read(artifact: CreativeArtifact): Promise<Uint8Array>;
    write(output: CreativeLibraryOutput & {
        readonly sha256: string;
    }): Promise<string>;
};

function createPrintFunctions(layout: StudioLayoutApi): CreativeLibraryFunction[];

function parseCreativeBrief(value: unknown): CreativeBrief;

function parseStyleManifest(value: unknown): StyleManifest;

function runCreativePlan(options: CreativeRunOptions): Promise<CreativeRunResult>;

function sha256Hex(bytes: Uint8Array): Promise<string>;
```

### `@aidex/media/creative-data`

The bundled recipes and public catalog snapshot. A catalog entry is a record, not approval to run a resource. Needs 2.0.0 or later.

```ts
import { listCreativeRecipes, getCreativeRecipe } from '@aidex/media/creative-data';

console.log(listCreativeRecipes().map((r) => r.id));
console.log(getCreativeRecipe('print-production')?.steps.length);
```

| Export | Purpose |
| --- | --- |
| `CATALOG_SHA256` | Its expected digest |
| `CATALOG_SNAPSHOT` | The snapshot as published |
| `CREATIVE_DATA_SCHEMA` | Data schema version |
| `CreativeRecipeSummary` | Summary fields |
| `getCreativeRecipe` | One recipe by id |
| `listCreativeRecipes` | Recipe summaries |
| `loadCreativeCatalog` | Digest-verified resource catalog |
| `loadCreativeRecipes` | All recipes |

```ts
const CATALOG_SHA256: string;

const CATALOG_SNAPSHOT: string;

const CREATIVE_DATA_SCHEMA = 1;

interface CreativeRecipeSummary {
    readonly id: string;
    readonly purpose: string;
    readonly execution: 'library' | 'advisory';
    readonly evidence: CreativeRecipe['evidence'];
    readonly inputs: CreativeRecipe['inputs'];
    readonly capabilities: readonly string[];
}

function getCreativeRecipe(id: string): CreativeRecipe | undefined;

function listCreativeRecipes(): CreativeRecipeSummary[];

function loadCreativeCatalog(): Promise<ResourceCatalog>;

function loadCreativeRecipes(): CreativeRecipe[];
```

`@aidex/media/knowledge/*` exposes the Markdown creative guidance files. Read them as text.
