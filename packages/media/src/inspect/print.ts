/**
 * Geometry-level print preflight: page size, bleed, safe area and effective
 * image resolution. Advisory only. It does not open PDF or image files and
 * can never establish that a job is print-ready; see `notChecked`.
 */

export class PrintPreflightError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PrintPreflightError';
  }
}

export type PrintUnit = 'mm' | 'in' | 'pt';

export interface PrintSpec {
  readonly unit: PrintUnit;
  readonly trimWidth: number;
  readonly trimHeight: number;
  readonly bleed: number;
  /** Inset from the trim edge that text and critical content must stay within. */
  readonly safeMargin: number;
  /** Images below this effective resolution are errors. Default 300. */
  readonly minDpi?: number;
}

export interface PrintElement {
  readonly id: string;
  readonly kind: 'image' | 'text' | 'shape';
  /** Axis-aligned box in spec units, measured from the trim box's top-left corner. */
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  /** Source pixels actually placed in the box (after cropping). Images only. */
  readonly pixelWidth?: number;
  readonly pixelHeight?: number;
  /** Keep a non-text element inside the safe area, e.g. a logo. */
  readonly critical?: boolean;
}

export interface PrintLayout {
  /** Full page including bleed on every side. */
  readonly pageWidth: number;
  readonly pageHeight: number;
  readonly elements: readonly PrintElement[];
}

export type PrintFindingCode =
  | 'page-size-mismatch' | 'low-resolution' | 'unknown-resolution' | 'aspect-mismatch'
  | 'insufficient-bleed' | 'outside-safe-area';

export interface PrintFinding {
  readonly code: PrintFindingCode;
  readonly severity: 'error' | 'warning';
  readonly elementId?: string;
  readonly message: string;
}

export interface PrintPreflightReport {
  readonly status: 'issues-found' | 'no-issues-found';
  /** Always false: these checks cannot verify print readiness. */
  readonly printReadinessVerified: false;
  readonly findings: readonly PrintFinding[];
  readonly effectiveDpi: Readonly<Record<string, number>>;
  readonly notChecked: readonly string[];
}

const NOT_CHECKED = ['colour space and ICC profile', 'font embedding', 'transparency and overprint',
  'total ink coverage', 'PDF structure and boxes', 'printer-specific requirements'] as const;
const UNITS_PER_INCH: Record<PrintUnit, number> = { mm: 25.4, in: 1, pt: 72 };
const MAX_ELEMENTS = 10_000;
const ELEMENT_KEYS = new Set(['id', 'kind', 'x', 'y', 'width', 'height', 'pixelWidth', 'pixelHeight', 'critical']);

function finite(value: unknown, name: string, minimum = -Infinity, exclusive = false): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < minimum || (exclusive && value === minimum)) {
    const rule = minimum === -Infinity ? 'a finite number' : `${exclusive ? 'greater than' : 'at least'} ${minimum}`;
    throw new PrintPreflightError(`${name} must be ${rule}`);
  }
  return value;
}

export function preflightPrint(spec: PrintSpec, layout: PrintLayout): PrintPreflightReport {
  if (!spec || !Object.hasOwn(UNITS_PER_INCH, spec.unit)) throw new PrintPreflightError('unit must be "mm", "in" or "pt"');
  const width = finite(spec.trimWidth, 'trimWidth', 0, true);
  const height = finite(spec.trimHeight, 'trimHeight', 0, true);
  const bleed = finite(spec.bleed, 'bleed', 0);
  const safe = finite(spec.safeMargin, 'safeMargin', 0);
  if (safe * 2 >= Math.min(width, height)) throw new PrintPreflightError('safeMargin leaves no safe area');
  const minDpi = finite(spec.minDpi ?? 300, 'minDpi', 0, true);
  if (!layout || !Array.isArray(layout.elements) || layout.elements.length > MAX_ELEMENTS) {
    throw new PrintPreflightError(`elements must be an array of at most ${MAX_ELEMENTS}`);
  }
  const perInch = UNITS_PER_INCH[spec.unit];
  const tolerance = (0.1 / 25.4) * perInch; // 0.1 mm

  const findings: PrintFinding[] = [];
  const effectiveDpi: Record<string, number> = Object.create(null);
  const add = (code: PrintFindingCode, severity: PrintFinding['severity'], message: string, elementId?: string) =>
    findings.push({ code, severity, message, ...(elementId === undefined ? {} : { elementId }) });

  const pageWidth = finite(layout.pageWidth, 'pageWidth', 0, true);
  const pageHeight = finite(layout.pageHeight, 'pageHeight', 0, true);
  if (Math.abs(pageWidth - (width + 2 * bleed)) > tolerance || Math.abs(pageHeight - (height + 2 * bleed)) > tolerance) {
    add('page-size-mismatch', 'error', `Page must be ${width + 2 * bleed} x ${height + 2 * bleed} ${spec.unit} (trim plus bleed)`);
  }

  const ids = new Set<string>();
  for (const element of layout.elements) {
    if (!element || typeof element.id !== 'string' || !element.id || ids.has(element.id)) {
      throw new PrintPreflightError('Every element needs a unique, non-empty id');
    }
    ids.add(element.id);
    const { id, kind } = element;
    // Unknown fields (rotation, for instance) would change the geometry, so reject them.
    const unknown = Object.keys(element).find((key) => !ELEMENT_KEYS.has(key));
    if (unknown) throw new PrintPreflightError(`${id}: unsupported field "${unknown}"`);
    if (kind !== 'image' && kind !== 'text' && kind !== 'shape') throw new PrintPreflightError(`${id}: unknown kind`);
    const x = finite(element.x, `${id}.x`);
    const y = finite(element.y, `${id}.y`);
    const w = finite(element.width, `${id}.width`, 0, true);
    const h = finite(element.height, `${id}.height`, 0, true);

    if (kind === 'image') {
      if (element.pixelWidth === undefined || element.pixelHeight === undefined) {
        add('unknown-resolution', 'warning', 'Pixel size not supplied; resolution not checked', id);
      } else {
        const px = finite(element.pixelWidth, `${id}.pixelWidth`, 0, true);
        const py = finite(element.pixelHeight, `${id}.pixelHeight`, 0, true);
        const horizontal = px / (w / perInch);
        const vertical = py / (h / perInch);
        const dpi = Math.min(horizontal, vertical);
        effectiveDpi[id] = Math.round(dpi * 10) / 10;
        // Half a DPI of slack absorbs unit-conversion rounding.
        if (dpi < minDpi - 0.5) add('low-resolution', 'error', `${effectiveDpi[id]} DPI is below ${minDpi}`, id);
        if (Math.abs(horizontal / vertical - 1) > 0.01) add('aspect-mismatch', 'warning', 'Image is stretched to fit its box', id);
      }
    }

    if (kind === 'text' || element.critical === true) {
      if (x < safe - tolerance || y < safe - tolerance || x + w > width - safe + tolerance || y + h > height - safe + tolerance) {
        add('outside-safe-area', kind === 'text' ? 'error' : 'warning', 'Content extends outside the safe area', id);
      }
    } else if (bleed > 0) {
      const short = [
        x <= tolerance && x > -bleed + tolerance,
        y <= tolerance && y > -bleed + tolerance,
        x + w >= width - tolerance && x + w < width + bleed - tolerance,
        y + h >= height - tolerance && y + h < height + bleed - tolerance,
      ];
      if (short.some(Boolean)) add('insufficient-bleed', 'error', 'Reaches the trim edge but not the bleed edge', id);
    }
  }

  return {
    status: findings.length ? 'issues-found' : 'no-issues-found',
    printReadinessVerified: false,
    findings,
    effectiveDpi,
    notChecked: NOT_CHECKED,
  };
}
