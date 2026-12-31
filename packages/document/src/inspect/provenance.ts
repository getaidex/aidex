/**
 * Source-page provenance established by looking for text in pages the caller
 * supplies. No page number ever comes from a model. A match shows the text
 * occurs on a page, not that the model's reading of it is correct.
 */

export class DocumentInspectionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DocumentInspectionError';
  }
}

export interface PageText {
  readonly pageNumber: number;
  readonly text: string;
}

export interface TextTrace {
  readonly status: 'found' | 'multiple-pages' | 'not-found' | 'too-short';
  readonly pages: readonly number[];
  readonly method: 'text-match';
}

export const MAX_PAGES = 2_000;
export const MAX_TOTAL_TEXT = 20_000_000;
const MAX_VALUES = 1_000;
const MIN_LENGTH = 3;

export function assertPages(pages: unknown): asserts pages is readonly { pageNumber: number; text?: string }[] {
  if (!Array.isArray(pages) || pages.length > MAX_PAGES) {
    throw new DocumentInspectionError(`pages must be an array of at most ${MAX_PAGES}`);
  }
  const seen = new Set<number>();
  let total = 0;
  for (const page of pages) {
    if (!page || !Number.isSafeInteger(page.pageNumber) || page.pageNumber < 1 || seen.has(page.pageNumber)) {
      throw new DocumentInspectionError('Every page needs a unique, positive integer pageNumber');
    }
    seen.add(page.pageNumber);
    if (page.text !== undefined && typeof page.text !== 'string') throw new DocumentInspectionError('page.text must be a string');
    total += page.text?.length ?? 0;
    if (total > MAX_TOTAL_TEXT) throw new DocumentInspectionError('Page text exceeds the size limit');
  }
}

export const normalizeText = (value: string): string => value.normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase();

const word = /[\p{L}\p{N}]/u;

/** Substring match that does not start or end inside a longer word or number. */
function occurs(haystack: string, needle: string): boolean {
  for (let at = haystack.indexOf(needle); at !== -1; at = haystack.indexOf(needle, at + 1)) {
    const before = haystack.charAt(at - 1);
    const after = haystack.charAt(at + needle.length);
    const startsInside = word.test(needle.charAt(0)) && word.test(before);
    const endsInside = word.test(needle.charAt(needle.length - 1)) && word.test(after);
    // "100" must not match inside "1,100" or "100.50".
    const inNumber = (/\p{N}/u.test(needle.charAt(0)) && /\p{N}[.,]$/u.test(haystack.slice(Math.max(0, at - 2), at)))
      || (/\p{N}/u.test(needle.charAt(needle.length - 1)) && /^[.,]\p{N}/u.test(haystack.slice(at + needle.length, at + needle.length + 2)));
    if (!startsInside && !endsInside && !inNumber) return true;
  }
  return false;
}

/** Looks up each value (an extracted field or a quoted excerpt) in the pages. Results keep input order. */
export function traceQuotes(values: readonly string[], pages: readonly PageText[]): TextTrace[] {
  assertPages(pages);
  if (!Array.isArray(values) || values.length > MAX_VALUES) {
    throw new DocumentInspectionError(`values must be an array of at most ${MAX_VALUES}`);
  }
  const prepared = pages.map((page) => ({ pageNumber: page.pageNumber, text: normalizeText(page.text) }));
  return values.map((value) => {
    if (typeof value !== 'string') throw new DocumentInspectionError('values must be strings');
    const needle = normalizeText(value);
    if (needle.length < MIN_LENGTH) return { status: 'too-short', pages: [], method: 'text-match' };
    const found = prepared.filter((page) => occurs(page.text, needle)).map((page) => page.pageNumber).sort((a, b) => a - b);
    const status = found.length === 0 ? 'not-found' : found.length === 1 ? 'found' : 'multiple-pages';
    return { status, pages: found, method: 'text-match' };
  });
}

/** Provenance for `DocumentExtractResult.fields`. */
export function traceFields(fields: Readonly<Record<string, string>>, pages: readonly PageText[]): Record<string, TextTrace> {
  const keys = Object.keys(fields);
  const traces = traceQuotes(keys.map((key) => fields[key]), pages);
  return Object.fromEntries(keys.map((key, i) => [key, traces[i]]));
}
