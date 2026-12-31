# `@aidex/design` API reference

Version 2.0.0. Start with the [package README](https://github.com/getaidex/aidex/tree/main/packages/design#readme) for installation and a quick start. Every export of `@aidex/design` is described here.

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
import { DesignPaletteEngine, InvalidDesignEngineInputError, UnparsableProviderResponseError, type DesignPaletteRequest, type DesignPaletteResult } from '@aidex/design';
import { GeminiProvider, ProviderError } from '@aidex/providers';

const provider = new GeminiProvider({ apiKey: process.env.GEMINI_API_KEY });
const input: DesignPaletteRequest = { brief: 'A calm accounting product', colorCount: 4 };

try {
  const result: DesignPaletteResult = await new DesignPaletteEngine().execute({
    config: { provider },
    provider,
    request: { strategy: 'design.palette', input },
  });
  console.log(result);
} catch (error) {
  if (error instanceof InvalidDesignEngineInputError) console.error('Fix the request:', error.message);
  else if (error instanceof UnparsableProviderResponseError) console.error('Unreadable answer:', error.strategyName);
  else if (error instanceof ProviderError) console.error('Provider failed:', error.message);
  else throw error;
}
```

## Engines

Each engine validates the request, renders a registered prompt, calls `context.provider` and parses the answer. The matching strategy does the same work for kernel dispatch: construct it with a `PromptRegistry` and register it on `Aidex` or `AIBuilder`. Parsers turn a `ProviderResponse` into the result type.

### `design.generate`

Generates a new design asset from a creative brief.

Engine `DesignGenerateEngine`, strategy `DesignGenerateStrategy`, parser `parseDesignGenerateResponse`, prompt `DESIGN_GENERATE_PROMPT` (id `DESIGN_GENERATE_PROMPT_ID`).

```ts
interface DesignGenerateRequest extends DesignBrief {
    readonly dimensions?: DesignDimensions;
    readonly branding?: DesignBranding;
    readonly assets?: readonly DesignAsset[];
}

type DesignGenerateResult = DesignAssetResult;
```

### `design.layout`

Arranges content blocks into a designed layout.

Engine `DesignLayoutEngine`, strategy `DesignLayoutStrategy`, parser `parseDesignLayoutResponse`, prompt `DESIGN_LAYOUT_PROMPT` (id `DESIGN_LAYOUT_PROMPT_ID`).

```ts
interface DesignLayoutRequest extends DesignBrief {
    readonly dimensions?: DesignDimensions;
    readonly assets?: readonly DesignAsset[];
    readonly contentBlocks?: readonly string[];
}

type DesignLayoutResult = DesignAssetResult;
```

### `design.brand`

Generates a brand identity — logo, palette, and typography — from a creative brief.

Engine `DesignBrandEngine`, strategy `DesignBrandStrategy`, parser `parseDesignBrandResponse`, prompt `DESIGN_BRAND_PROMPT` (id `DESIGN_BRAND_PROMPT_ID`).

```ts
interface DesignBrandRequest extends DesignBrief {
    readonly industry?: string;
}

interface DesignBrandResult {
    readonly logo: DesignAssetResult;
    readonly palette: readonly string[];
    readonly typography: readonly string[];
    readonly guidelines?: string;
}
```

### `design.palette`

Generates a color palette, optionally complementing an existing brand.

Engine `DesignPaletteEngine`, strategy `DesignPaletteStrategy`, parser `parseDesignPaletteResponse`, prompt `DESIGN_PALETTE_PROMPT` (id `DESIGN_PALETTE_PROMPT_ID`).

```ts
interface DesignPaletteRequest extends DesignBrief {
    readonly branding?: DesignBranding;
    readonly colorCount?: number;
}

interface DesignPaletteResult {
    readonly colors: readonly DesignColor[];
}
```

### `design.typography`

Generates font pairings, optionally complementing an existing brand.

Engine `DesignTypographyEngine`, strategy `DesignTypographyStrategy`, parser `parseDesignTypographyResponse`, prompt `DESIGN_TYPOGRAPHY_PROMPT` (id `DESIGN_TYPOGRAPHY_PROMPT_ID`).

```ts
interface DesignTypographyRequest extends DesignBrief {
    readonly branding?: DesignBranding;
    readonly pairingCount?: number;
}

interface DesignTypographyResult {
    readonly pairings: readonly DesignFontPairing[];
}
```

### `design.poster`

Generates a poster design from a creative brief.

Engine `DesignPosterEngine`, strategy `DesignPosterStrategy`, parser `parseDesignPosterResponse`, prompt `DESIGN_POSTER_PROMPT` (id `DESIGN_POSTER_PROMPT_ID`).

```ts
interface DesignPosterRequest extends DesignBrief {
    readonly dimensions?: DesignDimensions;
    readonly branding?: DesignBranding;
    readonly assets?: readonly DesignAsset[];
}

type DesignPosterResult = DesignAssetResult;
```

### `design.flyer`

Generates a flyer design, optionally double-sided, from a creative brief.

Engine `DesignFlyerEngine`, strategy `DesignFlyerStrategy`, parser `parseDesignFlyerResponse`, prompt `DESIGN_FLYER_PROMPT` (id `DESIGN_FLYER_PROMPT_ID`).

```ts
interface DesignFlyerRequest extends DesignBrief {
    readonly dimensions?: DesignDimensions;
    readonly branding?: DesignBranding;
    readonly assets?: readonly DesignAsset[];
    readonly sides?: 1 | 2;
}

type DesignFlyerResult = DesignAssetResult;
```

### `design.business-card`

Generates a business card design, optionally double-sided, from a creative brief.

Engine `DesignBusinessCardEngine`, strategy `DesignBusinessCardStrategy`, parser `parseDesignBusinessCardResponse`, prompt `DESIGN_BUSINESS_CARD_PROMPT` (id `DESIGN_BUSINESS_CARD_PROMPT_ID`).

```ts
interface DesignBusinessCardRequest extends DesignBrief {
    readonly dimensions?: DesignDimensions;
    readonly branding?: DesignBranding;
    readonly assets?: readonly DesignAsset[];
    readonly doubleSided?: boolean;
}

interface DesignBusinessCardResult {
    readonly front: DesignAssetResult;
    readonly back?: DesignAssetResult;
}
```

### `design.banner`

Generates a banner design for web or print from a creative brief.

Engine `DesignBannerEngine`, strategy `DesignBannerStrategy`, parser `parseDesignBannerResponse`, prompt `DESIGN_BANNER_PROMPT` (id `DESIGN_BANNER_PROMPT_ID`).

```ts
interface DesignBannerRequest extends DesignBrief {
    readonly dimensions?: DesignDimensions;
    readonly platform?: string;
    readonly branding?: DesignBranding;
    readonly assets?: readonly DesignAsset[];
}

type DesignBannerResult = DesignAssetResult;
```

### `design.logo`

Generates a logo, with optional alternate variants, from a creative brief.

Engine `DesignLogoEngine`, strategy `DesignLogoStrategy`, parser `parseDesignLogoResponse`, prompt `DESIGN_LOGO_PROMPT` (id `DESIGN_LOGO_PROMPT_ID`).

```ts
interface DesignLogoRequest extends DesignBrief {
    readonly branding?: DesignBranding;
    readonly variantsCount?: number;
}

interface DesignLogoResult {
    readonly primary: DesignAssetResult;
    readonly variants?: readonly DesignAssetResult[];
}
```

### `design.social-post`

Generates a social media graphic sized for a target platform.

Engine `DesignSocialPostEngine`, strategy `DesignSocialPostStrategy`, parser `parseDesignSocialPostResponse`, prompt `DESIGN_SOCIAL_POST_PROMPT` (id `DESIGN_SOCIAL_POST_PROMPT_ID`).

```ts
interface DesignSocialPostRequest extends DesignBrief {
    readonly dimensions?: DesignDimensions;
    readonly platform?: string;
    readonly branding?: DesignBranding;
    readonly assets?: readonly DesignAsset[];
}

type DesignSocialPostResult = DesignAssetResult;
```

### `design.presentation`

Generates a set of presentation slide designs from a creative brief.

Engine `DesignPresentationEngine`, strategy `DesignPresentationStrategy`, parser `parseDesignPresentationResponse`, prompt `DESIGN_PRESENTATION_PROMPT` (id `DESIGN_PRESENTATION_PROMPT_ID`).

```ts
interface DesignPresentationRequest extends DesignBrief {
    readonly dimensions?: DesignDimensions;
    readonly branding?: DesignBranding;
    readonly assets?: readonly DesignAsset[];
    readonly slideCount?: number;
}

interface DesignPresentationResult {
    readonly slides: readonly DesignAssetResult[];
}
```

### `design.mockup`

Places a design asset into a realistic mockup scene.

Engine `DesignMockupEngine`, strategy `DesignMockupStrategy`, parser `parseDesignMockupResponse`, prompt `DESIGN_MOCKUP_PROMPT` (id `DESIGN_MOCKUP_PROMPT_ID`).

```ts
interface DesignMockupRequest extends DesignBrief {
    readonly assets?: readonly DesignAsset[];
    readonly mockupType?: string;
}

type DesignMockupResult = DesignAssetResult;
```

### `design.template`

Generates a reusable design template with marked customizable fields.

Engine `DesignTemplateEngine`, strategy `DesignTemplateStrategy`, parser `parseDesignTemplateResponse`, prompt `DESIGN_TEMPLATE_PROMPT` (id `DESIGN_TEMPLATE_PROMPT_ID`).

```ts
interface DesignTemplateRequest extends DesignBrief {
    readonly dimensions?: DesignDimensions;
    readonly branding?: DesignBranding;
    readonly assets?: readonly DesignAsset[];
    readonly editableFields?: readonly string[];
}

interface DesignTemplateResult {
    readonly asset: DesignAssetResult;
    readonly editableFields?: readonly string[];
}
```

## Workflows

A workflow runs several engines in order. Call `run(input, provider, options?)`. `options` takes an `AbortSignal` and an `onEvent` callback.

| Workflow | Engines, in order | What it does |
| --- | --- | --- |
| `BrandKitWorkflow` | `DesignBrand`, `DesignLogo`, `DesignPalette`, `DesignTypography` | Creates a complete brand kit — brand identity, logo, palette, and typography — from a brand name. |
| `PresentationWorkflow` | `DesignPresentation` | Generates a set of presentation slide designs from a topic. |

```ts
import { BrandKitWorkflow } from '@aidex/design';
import { GeminiProvider } from '@aidex/providers';

const provider = new GeminiProvider({ apiKey: process.env.GEMINI_API_KEY });
const cancel = new AbortController();

const result = await new BrandKitWorkflow().run({ brandName: 'Ledgerly', industry: 'accounting', style: 'calm' }, provider, {
  signal: cancel.signal,
  onEvent: (event) => console.log(event.type),
});
console.log(result);
```

### `BrandKitWorkflow`

Id constant: `BRAND_KIT_WORKFLOW_ID`.

```ts
interface BrandKitWorkflowInput {
    readonly brandName: string;
    readonly industry?: string;
    readonly targetAudience?: string;
    readonly style?: string;
}

interface BrandKitResult {
    readonly brand: DesignBrandResult;
    readonly logo: DesignLogoResult;
    readonly palette: DesignPaletteResult;
    readonly typography: DesignTypographyResult;
}
```

### `PresentationWorkflow`

Id constant: `PRESENTATION_WORKFLOW_ID`.

```ts
interface PresentationWorkflowInput {
    readonly topic: string;
    readonly audience?: string;
    readonly style?: string;
}

interface DesignPresentationResult {
    readonly slides: readonly DesignAssetResult[];
}
```

## Configuration

Every config is optional. `pricing` turns token usage into a cost estimate and `observability` records events on your `ObservabilityBus`.

`DesignBannerEngineConfig`, `DesignBannerStrategyConfig`, `DesignBrandEngineConfig`, `DesignBrandStrategyConfig`, `DesignBusinessCardEngineConfig`, `DesignBusinessCardStrategyConfig`, `DesignFlyerEngineConfig`, `DesignFlyerStrategyConfig`, `DesignGenerateEngineConfig`, `DesignGenerateStrategyConfig`, `DesignLayoutEngineConfig`, `DesignLayoutStrategyConfig`, `DesignLogoEngineConfig`, `DesignLogoStrategyConfig`, `DesignMockupEngineConfig`, `DesignMockupStrategyConfig`, `DesignPaletteEngineConfig`, `DesignPaletteStrategyConfig`, `DesignPosterEngineConfig`, `DesignPosterStrategyConfig`, `DesignPresentationEngineConfig`, `DesignPresentationStrategyConfig`, `DesignSocialPostEngineConfig`, `DesignSocialPostStrategyConfig`, `DesignTemplateEngineConfig`, `DesignTemplateStrategyConfig`, `DesignTypographyEngineConfig`, `DesignTypographyStrategyConfig` share this shape:

```ts
interface DesignBannerEngineConfig {
    pricing?: DesignEnginePricing;
    observability?: ObservabilityBus;
}
```

`BrandKitWorkflowConfig`, `PresentationWorkflowConfig` share this shape:

```ts
interface BrandKitWorkflowConfig {
    readonly pricing?: DesignEnginePricing;
    readonly observability?: ObservabilityBus;
}
```

## Shared types

Types that the requests, results and workflow inputs above are built from, such as sources, briefs, pricing and enumerated values.

```ts
interface DesignAsset {
    readonly url: string;
    readonly type?: 'image' | 'logo' | 'icon' | 'illustration';
    readonly description?: string;
}

interface DesignAssetResult {
    readonly artifactType: 'specification' | 'rendered';
    readonly assetUrl: string;
    readonly mimeType: string;
    readonly format: DesignOutputFormat | 'text';
    readonly requestedFormat?: DesignOutputFormat;
    readonly specification?: string;
    readonly width?: number;
    readonly height?: number;
}

interface DesignBranding {
    readonly brandName?: string;
    readonly colors?: readonly string[];
    readonly fonts?: readonly string[];
    readonly logoAssetUrl?: string;
}

interface DesignBrief {
    readonly brief: string;
    readonly targetAudience?: string;
    readonly style?: string;
    readonly outputFormat?: DesignOutputFormat;
}

interface DesignColor {
    readonly name: string;
    readonly hex: string;
    readonly role?: string;
}

interface DesignDimensions {
    readonly width: number;
    readonly height: number;
    readonly unit?: 'px' | 'in' | 'cm' | 'mm';
}

interface DesignEnginePricing {
    readonly inputPricePerMillion: number;
    readonly outputPricePerMillion: number;
}

interface DesignFontPairing {
    readonly heading: string;
    readonly body: string;
    readonly notes?: string;
}

type DesignOutputFormat = 'png' | 'jpg' | 'svg' | 'pdf';
```

## Manifest, metadata and identifiers

| Export | Purpose |
| --- | --- |
| `DesignEngineId` | Every engine id as a constant |
| `DESIGN_ENGINE_METADATA` | One `EngineMetadata` per engine, for `@aidex/catalog` |
| `DESIGN_FEATURE_PACKAGE` | Engines, prompts, metadata and workflows for `AIBuilder.use()` |
| `DesignWorkflow` | Union of the workflow classes |

```ts
const DESIGN_ENGINE_METADATA: readonly EngineMetadata[];

const DESIGN_FEATURE_PACKAGE: FeaturePackage<DesignWorkflow>;

const DesignEngineId: {
    readonly Generate: "design.generate";
    readonly Layout: "design.layout";
    readonly Brand: "design.brand";
    readonly Palette: "design.palette";
    readonly Typography: "design.typography";
    readonly Poster: "design.poster";
    readonly Flyer: "design.flyer";
    readonly BusinessCard: "design.business-card";
    readonly Banner: "design.banner";
    readonly Logo: "design.logo";
    readonly SocialPost: "design.social-post";
    readonly Presentation: "design.presentation";
    readonly Mockup: "design.mockup";
    readonly Template: "design.template";
};

type DesignWorkflow = BrandKitWorkflow | PresentationWorkflow;
```

```ts
import { DESIGN_FEATURE_PACKAGE } from '@aidex/design';
import { StubProvider } from '@aidex/providers';
import { AIBuilder } from '@aidex/sdk';

const ai = new AIBuilder().provider(new StubProvider()).use(DESIGN_FEATURE_PACKAGE).build();
console.log(DESIGN_FEATURE_PACKAGE.name, DESIGN_FEATURE_PACKAGE.engines?.length, ai);
```

## Typed errors

| Error | When |
| --- | --- |
| `InvalidDesignEngineInputError` | A request failed validation. Thrown before the provider is called. `origin` names the engine or strategy |
| `UnparsableProviderResponseError` | The provider answered in a form the parser cannot read. `strategyName` and `rawContent` help diagnose it. Treat `rawContent` as sensitive |

Provider failures surface as `ProviderError` subclasses from `@aidex/providers`.

```ts
class InvalidDesignEngineInputError extends Error {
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

### `@aidex/design/checks`

Browser-safe deterministic checks. An empty result is not an accessibility certification. Needs 2.0.0 or later.

```ts
import { checkTypography, checkSpacing, checkColorTokens, DesignCheckError } from '@aidex/design/checks';

try {
  console.log(checkTypography([{ id: 'body', fontSizePx: 16, lineHeightPx: 24, role: 'body', color: '#555555', background: '#ffffff' }]));
  console.log(checkSpacing([{ id: 'card.padding', px: 18 }], { basePx: 4 }));
  console.log(checkColorTokens([{ id: 'cta', color: '#0a85ff' }], { brand: '#0a84ff' }));
} catch (error) {
  if (!(error instanceof DesignCheckError)) throw error;
}
```

| Export | Purpose |
| --- | --- |
| `ColorUse` | A colour in use |
| `DesignCheckError` | The input to a check is invalid |
| `DesignFinding` | One result of a check |
| `SpacingValue` | A spacing value to check |
| `TextStyle` | A text style to check |
| `TypographyRules` | Your size and line-height rules |
| `checkColorTokens` | Flags colours that are not tokens |
| `checkSpacing` | Flags values off the spacing base |
| `checkTypography` | Flags sizes, line heights and WCAG text contrast |
| `contrastRatio` | WCAG contrast ratio of two colours |

```ts
interface ColorUse {
    readonly id: string;
    readonly color: string;
}

class DesignCheckError extends Error {
    constructor(message: string);
}

interface DesignFinding {
    readonly code: 'low-contrast' | 'small-text' | 'tight-line-height' | 'off-type-scale' | 'off-spacing-scale' | 'off-token';
    readonly id: string;
    readonly actual: number | string;
    readonly expected: number | string;
}

interface SpacingValue {
    readonly id: string;
    readonly px: number;
}

interface TextStyle {
    readonly id: string;
    readonly fontSizePx: number;
    readonly fontWeight?: number;
    readonly lineHeightPx?: number;
    readonly color?: string;
    readonly background?: string;
    readonly role?: 'body' | 'other';
}

interface TypographyRules {
    readonly minFontSizePx?: number;
    readonly minBodyLineHeight?: number;
    readonly typeScalePx?: readonly number[];
    readonly contrastLevel?: 'AA' | 'AAA';
}

function checkColorTokens(uses: readonly ColorUse[], tokens: Readonly<Record<string, string>>): DesignFinding[];

function checkSpacing(values: readonly SpacingValue[], rule: {
    readonly basePx: number;
} | {
    readonly scalePx: readonly number[];
}): DesignFinding[];

function checkTypography(styles: readonly TextStyle[], rules?: TypographyRules): DesignFinding[];

function contrastRatio(foreground: string, background: string): number;
```

### `@aidex/design/layout`

Typed layouts rendered to static SVG. Text is not measured or wrapped and fonts are not embedded. Needs 2.0.0 or later.

```ts
import { businessCardLayout, renderLayoutSvg, toPrintPreflight } from '@aidex/design/layout';

const card = businessCardLayout({ name: 'Asha Rao', role: 'Print Designer', contact: ['asha@example.com'] });
console.log(renderLayoutSvg(card).mimeType, toPrintPreflight(card).spec);
```

| Export | Purpose |
| --- | --- |
| `BusinessCardContent` | Name, role and contact lines |
| `BusinessCardStyle` | Card size and colours |
| `ImageElement` | Embedded PNG or JPEG |
| `LayoutBox` | Position and size |
| `LayoutDocument` | A page with its elements |
| `LayoutElement` | Text, rectangle or image element |
| `LayoutError` | The layout is invalid |
| `LayoutUnit` | Measurement unit |
| `RectElement` | Rectangle element |
| `SvgArtifact` | The rendered SVG |
| `TextElement` | Text element |
| `businessCardLayout` | Builds a business card layout |
| `renderLayoutSvg` | Renders a layout to SVG |
| `toPrintPreflight` | Converts a layout to preflight input |

```ts
interface BusinessCardContent {
    readonly name: string;
    readonly role?: string;
    readonly organisation?: string;
    readonly contact?: readonly string[];
}

interface BusinessCardStyle {
    readonly accent?: string;
    readonly ink?: string;
    readonly paper?: string;
    readonly fontFamily?: string;
    readonly size?: {
        readonly unit: LayoutUnit;
        readonly width: number;
        readonly height: number;
        readonly bleed: number;
        readonly safeMargin: number;
    };
}

interface ImageElement extends LayoutBox {
    readonly kind: 'image';
    readonly href: string;
    readonly pixelWidth: number;
    readonly pixelHeight: number;
}

interface LayoutBox {
    readonly id: string;
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
    readonly critical?: boolean;
}

interface LayoutDocument {
    readonly unit: LayoutUnit;
    readonly trimWidth: number;
    readonly trimHeight: number;
    readonly bleed: number;
    readonly safeMargin: number;
    readonly background?: string;
    readonly title?: string;
    readonly elements: readonly LayoutElement[];
}

type LayoutElement = TextElement | RectElement | ImageElement;

class LayoutError extends Error {
    constructor(message: string);
}

type LayoutUnit = 'mm' | 'in' | 'pt';

interface RectElement extends LayoutBox {
    readonly kind: 'rect';
    readonly fill: string;
    readonly radius?: number;
}

interface SvgArtifact {
    readonly artifactType: 'rendered';
    readonly mimeType: 'image/svg+xml';
    readonly encoding: 'utf-8';
    readonly content: string;
    readonly width: number;
    readonly height: number;
    readonly unit: LayoutUnit;
}

interface TextElement extends LayoutBox {
    readonly kind: 'text';
    readonly text: string;
    readonly fontSizePt: number;
    readonly fontFamily?: string;
    readonly fontWeight?: 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900;
    readonly color?: string;
    readonly align?: 'left' | 'center' | 'right';
    readonly lineHeight?: number;
    readonly letterSpacingPt?: number;
}

function businessCardLayout(content: BusinessCardContent, style?: BusinessCardStyle): LayoutDocument;

function renderLayoutSvg(document: LayoutDocument): SvgArtifact;

function toPrintPreflight(document: LayoutDocument): {
    spec: {
        unit: LayoutUnit;
        trimWidth: number;
        trimHeight: number;
        bleed: number;
        safeMargin: number;
    };
    layout: {
        pageWidth: number;
        pageHeight: number;
        elements: ({
            kind: "text" | "shape";
            critical?: boolean | undefined;
            id: string;
            x: number;
            y: number;
            width: number;
            height: number;
        } | {
            kind: "image";
            x: number;
            y: number;
            width: number;
            height: number;
            pixelWidth: number;
            pixelHeight: number;
            critical?: boolean | undefined;
            id: string;
        })[];
    };
};
```
