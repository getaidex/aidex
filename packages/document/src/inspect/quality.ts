import { assertPages, DocumentInspectionError, normalizeText } from './provenance.js';

export interface QualityPage {
  readonly pageNumber: number;
  /** Text already extracted from the page. Omit if not extracted. */
  readonly text?: string;
  readonly pixelWidth?: number;
  readonly pixelHeight?: number;
  /** Physical size the page was scanned from or will be printed at. */
  readonly widthInches?: number;
  readonly heightInches?: number;
}

export interface QualityOptions {
  readonly expectedPageCount?: number;
  /** Default 200. */
  readonly minDpi?: number;
}

export interface QualityFinding {
  readonly code: 'no-pages' | 'missing-page' | 'unexpected-page' | 'no-text' | 'duplicate-text' | 'low-resolution';
  readonly pageNumber?: number;
  readonly detail: string;
}

export interface QualityAssessment {
  readonly findings: readonly QualityFinding[];
  readonly checked: readonly ('page-sequence' | 'text' | 'resolution')[];
  readonly notChecked: readonly string[];
}

const NEVER_CHECKED = ['blur', 'skew or rotation', 'cropping', 'contrast', 'handwriting', 'file integrity'];
const MAX_EXPECTED = 2_000;

function positive(value: unknown, name: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new DocumentInspectionError(`${name} must be a positive number`);
  }
  return value;
}

/** Deterministic checks over measurements the caller supplies. Nothing is inferred from a file. */
export function assessDocumentQuality(pages: readonly QualityPage[], options: QualityOptions = {}): QualityAssessment {
  assertPages(pages);
  const minDpi = positive(options.minDpi ?? 200, 'minDpi');
  const expected = options.expectedPageCount;
  if (expected !== undefined && (!Number.isSafeInteger(expected) || expected < 1 || expected > MAX_EXPECTED)) {
    throw new DocumentInspectionError(`expectedPageCount must be an integer from 1 to ${MAX_EXPECTED}`);
  }

  const findings: QualityFinding[] = [];
  const list: readonly QualityPage[] = pages;
  if (list.length === 0) findings.push({ code: 'no-pages', detail: 'No pages were supplied' });

  const numbers = new Set(list.map((page) => page.pageNumber));
  const last = expected ?? list.reduce((max, page) => Math.max(max, page.pageNumber), 0);
  for (let n = 1; n <= Math.min(last, MAX_EXPECTED); n += 1) {
    if (!numbers.has(n)) findings.push({ code: 'missing-page', pageNumber: n, detail: 'Not supplied' });
  }

  let textPages = 0;
  let sizedPages = 0;
  const seen = new Map<string, number>();
  for (const page of [...list].sort((a, b) => a.pageNumber - b.pageNumber)) {
    const { pageNumber } = page;
    if (expected !== undefined && pageNumber > expected) {
      findings.push({ code: 'unexpected-page', pageNumber, detail: `Beyond the expected ${expected}` });
    }
    if (page.text !== undefined) {
      textPages += 1;
      const text = normalizeText(page.text);
      if (!text) findings.push({ code: 'no-text', pageNumber, detail: 'No text extracted; the page may be blank or image-only' });
      else if (seen.has(text)) findings.push({ code: 'duplicate-text', pageNumber, detail: `Same text as page ${seen.get(text)}` });
      else seen.set(text, pageNumber);
    }
    const size = [page.pixelWidth, page.pixelHeight, page.widthInches, page.heightInches];
    if (size.every((value) => value !== undefined)) {
      sizedPages += 1;
      const [px, py, w, h] = size.map((value) => positive(value, 'page size'));
      const dpi = Math.min(px / w, py / h);
      if (dpi < minDpi - 0.5) {
        findings.push({ code: 'low-resolution', pageNumber, detail: `${Math.round(dpi)} DPI is below ${minDpi}` });
      }
    }
  }

  // A check counts as done only when every page had the data for it.
  const complete = (count: number) => list.length > 0 && count === list.length;
  const checked: QualityAssessment['checked'][number][] = list.length ? ['page-sequence'] : [];
  if (complete(textPages)) checked.push('text');
  if (complete(sizedPages)) checked.push('resolution');
  const notChecked = [...NEVER_CHECKED, ...(['text', 'resolution'] as const).filter((check) => !checked.includes(check))];

  return { findings, checked, notChecked };
}
