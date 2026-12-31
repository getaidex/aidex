/**
 * The first-party library functions behind the four executable recipes.
 *
 * `@aidex/media` does not depend on the design or document packages: pass their
 * modules in, so only what a host registers is loaded.
 */
import { checkGltfBudget, compareGltfInspections, inspectGltf, type GltfBudget } from '../inspect/gltf.js';
import { preflightPrint, type PrintLayout, type PrintSpec } from '../inspect/print.js';
import type { CreativeArtifactKind } from '../creative/CreativeRecipe.js';
import { creativeCheck, creativeFields } from '../creative/CreativeRecipe.js';
import { parseCreativeBrief, type CollectionManifest, type CreativeBrief, type DeliveryManifest } from './contracts.js';
import type { CreativeLibraryFunction, CreativeLibraryInput, CreativeLibraryOutput } from './runner.js';

const VERSION = '1';
const SVG = 'image/svg+xml';

/** `@aidex/design/layout` */
export interface StudioLayoutApi {
  businessCardLayout(content: unknown, style?: unknown): unknown;
  renderLayoutSvg(document: unknown): { readonly content: string };
  toPrintPreflight(document: unknown): { readonly spec: PrintSpec; readonly layout: PrintLayout };
}

/** `@aidex/design/checks` */
export interface StudioChecksApi {
  contrastRatio(foreground: string, background: string): number;
}

/** `@aidex/document/inspect` */
export interface StudioDocumentApi {
  assessDocumentQuality(pages: unknown, options?: unknown): { readonly findings: readonly unknown[] };
  traceFields(fields: unknown, pages: unknown): Readonly<Record<string, { readonly status: string }>>;
  traceQuotes(quotes: unknown, pages: unknown): readonly { readonly status: string }[];
}

const json = (value: unknown): CreativeLibraryOutput =>
  ({ bytes: new TextEncoder().encode(JSON.stringify(value)), mimeType: 'application/json' });
const parse = (input: CreativeLibraryInput): unknown => JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(input.bytes));
const record = (input: CreativeLibraryInput) => parse(input) as Record<string, unknown>;

function step(capability: string, inputs: CreativeArtifactKind[], output: CreativeArtifactKind,
  run: (inputs: readonly CreativeLibraryInput[]) => CreativeLibraryOutput): CreativeLibraryFunction {
  return { capability, version: VERSION, inputs, output, run };
}

const strings = (value: unknown): value is string[] => value === undefined
  || (Array.isArray(value) && value.length <= 500 && value.every((entry) => typeof entry === 'string' && entry.length <= 200));

/** Structural glTF/GLB checks. Nothing is authored, repaired, rendered or played back. */
export function createAssetQualityFunctions(): CreativeLibraryFunction[] {
  return [
    step('asset.gltf.quality', ['glb', 'brief'], 'report', ([asset, brief]) => {
      const rules = creativeFields(parse(brief), ['budget', 'requiredClips', 'requiredJoints']);
      creativeCheck(strings(rules.requiredClips) && strings(rules.requiredJoints), 'Invalid asset requirements');
      const inspection = inspectGltf(asset.bytes);
      const clips = new Set(inspection.animations.map((clip) => clip.name));
      const joints = new Set(inspection.jointNames);
      const budget = creativeFields(rules.budget ?? {}, Object.keys(inspection.metrics));
      creativeCheck(Object.values(budget).every((limit) => typeof limit === 'number' && Number.isFinite(limit) && limit >= 0),
        'Budget limits must be non-negative numbers');
      const violations = checkGltfBudget(inspection, budget as GltfBudget);
      const missingClips = ((rules.requiredClips ?? []) as string[]).filter((name) => !clips.has(name));
      const missingJoints = ((rules.requiredJoints ?? []) as string[]).filter((name) => !joints.has(name));
      return json({
        metrics: inspection.metrics, clips: inspection.animations, joints: inspection.jointNames,
        violations, missingClips, missingJoints, problems: inspection.problems,
        findings: violations.length + missingClips.length + missingJoints.length + inspection.problems.length,
      });
    }),
    step('asset.gltf.compare', ['glb', 'glb'], 'report', ([before, after]) => {
      const comparison = compareGltfInspections(inspectGltf(before.bytes), inspectGltf(after.bytes));
      return json({ ...comparison,
        findings: comparison.removedAnimations.length + comparison.removedJoints.length + comparison.removedMorphTargets.length });
    }),
    step('asset.report', ['report', 'report'], 'report', ([quality, comparison]) => {
      const findings = Number(record(quality).findings) + Number(record(comparison).findings);
      return json({ passed: findings === 0, findings, quality: parse(quality), comparison: parse(comparison),
        notChecked: ['glTF specification conformance', 'deformation and motion quality', 'visual appearance', 'engine performance'] });
    }),
  ];
}

const VARIANTS = {
  card: { unit: 'mm', width: 90, height: 54, bleed: 3, safeMargin: 4 },
  label: { unit: 'mm', width: 100, height: 60, bleed: 3, safeMargin: 4 },
  tag: { unit: 'mm', width: 55, height: 90, bleed: 3, safeMargin: 4 },
} as const;
type Variant = keyof typeof VARIANTS;

const briefOf = (input: CreativeLibraryInput): CreativeBrief => parseCreativeBrief(parse(input));
const documentFor = (layout: StudioLayoutApi, brief: CreativeBrief, variant: Variant) => layout.businessCardLayout(brief.content, {
  ...brief.style.colors, size: VARIANTS[variant],
  ...(brief.style.fontFamily === undefined ? {} : { fontFamily: brief.style.fontFamily }),
});
const svg = (layout: StudioLayoutApi, brief: CreativeBrief, variant: Variant): CreativeLibraryOutput =>
  ({ bytes: new TextEncoder().encode(layout.renderLayoutSvg(documentFor(layout, brief, variant)).content), mimeType: SVG });
const preflight = (layout: StudioLayoutApi, brief: CreativeBrief, variant: Variant) => {
  const print = layout.toPrintPreflight(documentFor(layout, brief, variant));
  return preflightPrint(print.spec, print.layout);
};

export function createPrintFunctions(layout: StudioLayoutApi): CreativeLibraryFunction[] {
  return [
    step('print.render', ['brief'], 'print', ([brief]) => svg(layout, briefOf(brief), 'card')),
    step('print.preflight', ['brief'], 'report', ([brief]) => json(preflight(layout, briefOf(brief), 'card'))),
    step('print.delivery', ['print', 'report', 'brief'], 'report', ([file, report, brief]) => {
      const result = parse(report) as { findings: unknown[]; notChecked: string[] };
      const manifest: DeliveryManifest = {
        schemaVersion: 1, type: 'delivery', briefId: briefOf(brief).id,
        status: result.findings.length ? 'needs-attention' : 'ready-for-proof',
        files: [{ name: 'card', artifact: file.artifact, mimeType: SVG }],
        checks: [{ name: 'print-preflight', findings: result.findings.length }],
        notChecked: result.notChecked,
      };
      return json(manifest);
    }),
  ];
}

export function createCollectionFunctions(layout: StudioLayoutApi, checks: StudioChecksApi): CreativeLibraryFunction[] {
  const variants = Object.keys(VARIANTS) as Variant[];
  return [
    ...variants.map((variant) => step(`collection.${variant}`, ['brief'], 'print', ([brief]) => svg(layout, briefOf(brief), variant))),
    step('collection.check', ['brief', 'print', 'print', 'print'], 'report', ([brief]) => {
      const parsed = briefOf(brief);
      const { ink, accent, paper } = parsed.style.colors;
      const contrast = { inkOnPaper: checks.contrastRatio(ink, paper), accentOnPaper: checks.contrastRatio(accent, paper) };
      const pieces = variants.map((name) => {
        const { elements } = documentFor(layout, parsed, name) as { elements: readonly { id: string; fontSizePt?: number }[] };
        const small = elements.filter((element) => element.fontSizePt !== undefined && element.fontSizePt < 6)
          .map((element) => ({ code: 'small-text', elementId: element.id }));
        return { name, findings: [...preflight(layout, parsed, name).findings, ...small] };
      });
      return json({ contrast, pieces,
        findings: pieces.reduce((sum, piece) => sum + piece.findings.length, 0) + (contrast.inkOnPaper < 4.5 ? 1 : 0),
        notChecked: ['visual composition', 'text overflow at the printed size', 'font availability', 'colour on press'] });
    }),
    step('collection.manifest', ['report', 'brief', 'print', 'print', 'print'], 'report', ([approval, brief, ...pieces]) => {
      const parsed = briefOf(brief);
      const manifest: CollectionManifest = {
        schemaVersion: 1, type: 'collection', briefId: parsed.id, style: parsed.style, approval: approval.artifact,
        items: pieces.map((piece, i) => ({ name: variants[i], artifact: piece.artifact, mimeType: SVG })),
      };
      return json(manifest);
    }),
  ];
}

/** Works on page text and pixel sizes the caller already has. It reads no PDF or image and runs no OCR. */
export function createDocumentFunctions(document: StudioDocumentApi): CreativeLibraryFunction[] {
  interface Page { pageNumber: number; text?: string }
  function source(input: CreativeLibraryInput) {
    const value = creativeFields(parse(input), ['pages', 'expectedPageCount', 'minDpi', 'fields', 'quotes']);
    creativeCheck(Array.isArray(value.pages) && value.pages.length <= 2000 && value.pages.every((page) => page
      && Number.isInteger((page as Page).pageNumber) && (page as Page).pageNumber > 0
      && ((page as Page).text === undefined || typeof (page as Page).text === 'string')), 'Pages need a positive pageNumber and optional text');
    return value as { pages: Page[]; expectedPageCount?: number; minDpi?: number; fields?: Record<string, string>; quotes?: string[] };
  }
  const textPages = (pages: Page[]) => pages.filter((page) => page.text !== undefined);
  return [
    step('document.pages', ['reference'], 'report', ([input]) => json({
      pages: source(input).pages.map((page) => ({ pageNumber: page.pageNumber, characters: page.text?.length ?? 0 })),
    })),
    step('document.quality', ['reference'], 'report', ([input]) => {
      const { pages, expectedPageCount, minDpi } = source(input);
      return json(document.assessDocumentQuality(pages, {
        ...(expectedPageCount === undefined ? {} : { expectedPageCount }), ...(minDpi === undefined ? {} : { minDpi }),
      }));
    }),
    step('document.provenance', ['reference'], 'report', ([input]) => {
      const { pages, fields, quotes } = source(input);
      return json({ fields: document.traceFields(fields ?? {}, textPages(pages)), quotes: document.traceQuotes(quotes ?? [], textPages(pages)) });
    }),
    step('document.report', ['report', 'report', 'report'], 'report', ([pages, quality, provenance]) => {
      const traced = parse(provenance) as { fields: Record<string, { status: string }>; quotes: { status: string }[] };
      const untraced = [...Object.values(traced.fields), ...traced.quotes].filter((trace) => trace.status !== 'found').length;
      const findings = (record(quality).findings as unknown[]).length;
      return json({ needsReview: findings + untraced > 0, qualityFindings: findings, untraced,
        pages: record(pages).pages, quality: parse(quality), provenance: traced });
    }),
  ];
}
