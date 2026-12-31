/**
 * `@aidex/design/checks`: deterministic, dependency-free checks over values the
 * caller has already measured. Passing them is not an accessibility or design
 * quality certification; rendered output still needs to be looked at.
 */

export class DesignCheckError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DesignCheckError';
  }
}

export interface DesignFinding {
  readonly code: 'low-contrast' | 'small-text' | 'tight-line-height' | 'off-type-scale' | 'off-spacing-scale' | 'off-token';
  readonly id: string;
  readonly actual: number | string;
  readonly expected: number | string;
}

export interface TextStyle {
  readonly id: string;
  readonly fontSizePx: number;
  readonly fontWeight?: number;
  readonly lineHeightPx?: number;
  /** `#rgb`, `#rrggbb`, `#rrggbbaa`, `rgb()` or `rgba()` with comma-separated values. */
  readonly color?: string;
  /** Solid colour actually behind the text. Gradients and images cannot be checked. */
  readonly background?: string;
  readonly role?: 'body' | 'other';
}

export interface TypographyRules {
  /** House rules, not accessibility standards. */
  readonly minFontSizePx?: number;
  readonly minBodyLineHeight?: number;
  readonly typeScalePx?: readonly number[];
  /** WCAG 2.2 success criterion 1.4.3 (AA, default) or 1.4.6 (AAA). */
  readonly contrastLevel?: 'AA' | 'AAA';
}

export interface SpacingValue { readonly id: string; readonly px: number; }
export interface ColorUse { readonly id: string; readonly color: string; }

type Rgba = readonly [number, number, number, number];

const MAX_ITEMS = 10_000;

function parseColor(value: unknown): Rgba {
  if (typeof value === 'string' && value.length <= 64) {
    const text = value.trim().toLowerCase();
    const hex = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(text)?.[1];
    if (hex) {
      const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex;
      const at = (i: number) => parseInt(full.slice(i, i + 2), 16);
      return [at(0), at(2), at(4), full.length === 8 ? at(6) / 255 : 1];
    }
    const parts = /^rgba?\(([^()]*)\)$/.exec(text)?.[1].split(',').map((p) => p.trim());
    if (parts && (parts.length === 3 || parts.length === 4) && parts.every((p) => /^(\d+(\.\d+)?|\.\d+)$/.test(p))) {
      const [r, g, b, a = 1] = parts.map(Number);
      if (r <= 255 && g <= 255 && b <= 255 && a <= 1) return [r, g, b, a];
    }
  }
  throw new DesignCheckError(`Unsupported colour: ${String(value).slice(0, 64)}`);
}

function luminance([r, g, b]: Rgba): number {
  const channel = (value: number) => {
    const s = value / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** WCAG contrast ratio (1 to 21). A translucent foreground is composited over the background. */
export function contrastRatio(foreground: string, background: string): number {
  const back = parseColor(background);
  if (back[3] !== 1) throw new DesignCheckError('Background colour must be opaque');
  const front = parseColor(foreground);
  const mix = (i: 0 | 1 | 2) => front[i] * front[3] + back[i] * (1 - front[3]);
  const a = luminance([mix(0), mix(1), mix(2), 1]);
  const b = luminance(back);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function positive(value: unknown, name: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) throw new DesignCheckError(`${name} must be a positive number`);
  return value;
}

function list<T>(value: readonly T[], name: string): readonly T[] {
  if (!Array.isArray(value) || value.length > MAX_ITEMS) throw new DesignCheckError(`${name} must be an array of at most ${MAX_ITEMS}`);
  if (value.some((item) => item === null || item === undefined)) throw new DesignCheckError(`${name} contains an empty item`);
  return value;
}

const near = (value: number, scale: readonly number[]) => scale.some((step) => Math.abs(step - value) < 0.01);

export function checkTypography(styles: readonly TextStyle[], rules: TypographyRules = {}): DesignFinding[] {
  const minSize = positive(rules.minFontSizePx ?? 12, 'minFontSizePx');
  const minLine = positive(rules.minBodyLineHeight ?? 1.3, 'minBodyLineHeight');
  const scale = rules.typeScalePx && list(rules.typeScalePx, 'typeScalePx').map((v) => positive(v, 'typeScalePx'));
  const level = rules.contrastLevel ?? 'AA';
  if (level !== 'AA' && level !== 'AAA') throw new DesignCheckError('contrastLevel must be "AA" or "AAA"');

  return list(styles, 'styles').flatMap((style) => {
    const { id } = style;
    const size = positive(style.fontSizePx, `${id}.fontSizePx`);
    const weight = positive(style.fontWeight ?? 400, `${id}.fontWeight`);
    const findings: DesignFinding[] = [];
    if (size < minSize) findings.push({ code: 'small-text', id, actual: size, expected: minSize });
    if (scale && !near(size, scale)) findings.push({ code: 'off-type-scale', id, actual: size, expected: scale.join(', ') });
    if (style.lineHeightPx !== undefined && style.role === 'body') {
      const ratio = positive(style.lineHeightPx, `${id}.lineHeightPx`) / size;
      if (ratio < minLine - 0.001) findings.push({ code: 'tight-line-height', id, actual: Math.round(ratio * 100) / 100, expected: minLine });
    }
    if ((style.color === undefined) !== (style.background === undefined)) {
      throw new DesignCheckError(`${id}: color and background must be supplied together`);
    }
    if (style.color !== undefined && style.background !== undefined) {
      // WCAG "large text": 18pt (24px), or 14pt (18.66px) when bold.
      const large = size >= 24 || (size >= 18.66 && weight >= 700);
      const required = level === 'AA' ? (large ? 3 : 4.5) : (large ? 4.5 : 7);
      const ratio = contrastRatio(style.color, style.background);
      // WCAG does not allow rounding up to the threshold.
      if (ratio < required) findings.push({ code: 'low-contrast', id, actual: Math.floor(ratio * 100) / 100, expected: required });
    }
    return findings;
  });
}

/** Flags spacing that is neither on the explicit scale nor a multiple of the base unit. Zero is allowed. */
export function checkSpacing(
  values: readonly SpacingValue[],
  rule: { readonly basePx: number } | { readonly scalePx: readonly number[] },
): DesignFinding[] {
  if (!rule || typeof rule !== 'object') throw new DesignCheckError('Supply basePx or scalePx');
  const scale = 'scalePx' in rule ? list(rule.scalePx, 'scalePx').map((v) => positive(v, 'scalePx')) : undefined;
  const base = 'basePx' in rule ? positive(rule.basePx, 'basePx') : undefined;
  return list(values, 'values').flatMap(({ id, px }) => {
    if (typeof px !== 'number' || !Number.isFinite(px)) throw new DesignCheckError(`${id}.px must be a finite number`);
    const size = Math.abs(px);
    const ok = size === 0 || (scale ? near(size, scale) : Math.abs(size / base! - Math.round(size / base!)) < 0.001);
    return ok ? [] : [{ code: 'off-spacing-scale' as const, id, actual: px, expected: scale ? scale.join(', ') : `multiple of ${base}` }];
  });
}

const canonical = (value: string) => parseColor(value).join(',');

/** Flags colours that are not exactly one of the design tokens (token drift). */
export function checkColorTokens(uses: readonly ColorUse[], tokens: Readonly<Record<string, string>>): DesignFinding[] {
  if (!tokens || typeof tokens !== 'object') throw new DesignCheckError('tokens must define at least one colour');
  const entries = Object.entries(tokens);
  if (!entries.length || entries.length > MAX_ITEMS) throw new DesignCheckError('tokens must define at least one colour');
  const known = new Set(entries.map(([, value]) => canonical(value)));
  return list(uses, 'uses').flatMap(({ id, color }) => known.has(canonical(color))
    ? [] : [{ code: 'off-token' as const, id, actual: color, expected: 'a design token colour' }]);
}
