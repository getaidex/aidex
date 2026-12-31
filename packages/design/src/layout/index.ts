/**
 * `@aidex/design/layout`: a typed print layout rendered to a static SVG.
 * Dependency-free, browser-safe and deterministic: the same document always
 * produces the same string. Output contains no script, style sheet, link,
 * animation or external reference.
 *
 * Text is not measured or wrapped, because font metrics differ between
 * machines. Break lines with "\n" and look at the rendered result.
 */

export class LayoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LayoutError';
  }
}

export type LayoutUnit = 'mm' | 'in' | 'pt';

/** Boxes are in document units, measured from the trim box's top-left corner. */
export interface LayoutBox {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  /** Keep inside the safe area (text always is checked). */
  readonly critical?: boolean;
}

export interface TextElement extends LayoutBox {
  readonly kind: 'text';
  readonly text: string;
  readonly fontSizePt: number;
  /** A font family name; `sans-serif` is appended as the fallback. */
  readonly fontFamily?: string;
  readonly fontWeight?: 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900;
  /** `#rgb` or `#rrggbb`. Default `#000000`. */
  readonly color?: string;
  readonly align?: 'left' | 'center' | 'right';
  /** Multiple of the font size. Default 1.25. */
  readonly lineHeight?: number;
  readonly letterSpacingPt?: number;
}

export interface RectElement extends LayoutBox {
  readonly kind: 'rect';
  readonly fill: string;
  readonly radius?: number;
}

export interface ImageElement extends LayoutBox {
  readonly kind: 'image';
  /** Embedded `data:image/png;base64,` or `data:image/jpeg;base64,` only. */
  readonly href: string;
  readonly pixelWidth: number;
  readonly pixelHeight: number;
}

export type LayoutElement = TextElement | RectElement | ImageElement;

export interface LayoutDocument {
  readonly unit: LayoutUnit;
  readonly trimWidth: number;
  readonly trimHeight: number;
  readonly bleed: number;
  readonly safeMargin: number;
  readonly background?: string;
  readonly title?: string;
  /** Painted in order; later elements are on top. */
  readonly elements: readonly LayoutElement[];
}

export interface SvgArtifact {
  readonly artifactType: 'rendered';
  readonly mimeType: 'image/svg+xml';
  readonly encoding: 'utf-8';
  readonly content: string;
  /** Full page size including bleed. */
  readonly width: number;
  readonly height: number;
  readonly unit: LayoutUnit;
}

const UNITS_PER_INCH: Record<LayoutUnit, number> = { mm: 25.4, in: 1, pt: 72 };
const MAX_ELEMENTS = 500;
const MAX_TEXT = 2_000;
const MAX_IMAGE = 7_000_000;
const MAX_SIZE = 100_000;

function number(value: unknown, name: string, min: number, max = MAX_SIZE): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    throw new LayoutError(`${name} must be a number from ${min} to ${max}`);
  }
  return value;
}

const fmt = (value: number): string => String(Math.round(value * 10_000) / 10_000 || 0);

function color(value: unknown, name: string): string {
  if (typeof value !== 'string' || !/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value)) {
    throw new LayoutError(`${name} must be #rgb or #rrggbb`);
  }
  return value.toLowerCase();
}

/** Escapes for XML text and attributes; rejects characters XML 1.0 cannot carry. */
function xml(value: unknown, name: string): string {
  if (typeof value !== 'string' || value.length > MAX_TEXT) throw new LayoutError(`${name} must be a string of at most ${MAX_TEXT} characters`);
  for (const char of value) {
    const code = char.codePointAt(0)!;
    if ((code < 0x20 && code !== 0x09) || (code >= 0xd800 && code <= 0xdfff) || code === 0xfffe || code === 0xffff) {
      throw new LayoutError(`${name} contains a character that is not allowed`);
    }
  }
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function checkDocument(document: LayoutDocument): void {
  if (!document || !Object.hasOwn(UNITS_PER_INCH, document.unit)) throw new LayoutError('unit must be "mm", "in" or "pt"');
  number(document.trimWidth, 'trimWidth', Number.MIN_VALUE);
  number(document.trimHeight, 'trimHeight', Number.MIN_VALUE);
  number(document.bleed, 'bleed', 0);
  number(document.safeMargin, 'safeMargin', 0);
  if (!Array.isArray(document.elements) || document.elements.length > MAX_ELEMENTS) {
    throw new LayoutError(`elements must be an array of at most ${MAX_ELEMENTS}`);
  }
  const ids = new Set<string>();
  for (const element of document.elements) {
    if (!element || typeof element.id !== 'string' || !element.id || ids.has(element.id)) {
      throw new LayoutError('Every element needs a unique, non-empty id');
    }
    ids.add(element.id);
    number(element.x, `${element.id}.x`, -MAX_SIZE);
    number(element.y, `${element.id}.y`, -MAX_SIZE);
    number(element.width, `${element.id}.width`, Number.MIN_VALUE);
    number(element.height, `${element.id}.height`, Number.MIN_VALUE);
  }
}

function renderText(element: TextElement, pointsToUnits: number): string {
  const { id } = element;
  const size = number(element.fontSizePt, `${id}.fontSizePt`, 1, 2_000) * pointsToUnits;
  const lineHeight = number(element.lineHeight ?? 1.25, `${id}.lineHeight`, 0.5, 4) * size;
  const spacing = number(element.letterSpacingPt ?? 0, `${id}.letterSpacingPt`, -10, 100) * pointsToUnits;
  const weight = element.fontWeight ?? 400;
  if (![100, 200, 300, 400, 500, 600, 700, 800, 900].includes(weight)) throw new LayoutError(`${id}.fontWeight is not supported`);
  const family = element.fontFamily;
  if (family !== undefined && (typeof family !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9 _-]{0,63}$/.test(family))) {
    throw new LayoutError(`${id}.fontFamily may use letters, digits, spaces, "_" and "-"`);
  }
  const align = element.align ?? 'left';
  if (!['left', 'center', 'right'].includes(align)) throw new LayoutError(`${id}.align is not supported`);
  if (typeof element.text !== 'string' || element.text.length > MAX_TEXT) throw new LayoutError(`${id}.text must be a string of at most ${MAX_TEXT} characters`);
  const lines = element.text.split(/\r?\n/);
  if ((lines.length - 1) * lineHeight + size > element.height + 1e-6) {
    throw new LayoutError(`${id}: ${lines.length} line(s) do not fit the box height`);
  }
  const x = align === 'left' ? element.x : align === 'center' ? element.x + element.width / 2 : element.x + element.width;
  const anchor = align === 'left' ? 'start' : align === 'center' ? 'middle' : 'end';
  const spans = lines.map((line, i) =>
    `<tspan x="${fmt(x)}" y="${fmt(element.y + size * 0.8 + i * lineHeight)}">${xml(line, `${id}.text`)}</tspan>`).join('');
  const fonts = family ? `'${family}', sans-serif` : 'sans-serif';
  return `<text xml:space="preserve" font-family="${fonts}" font-size="${fmt(size)}" font-weight="${weight}" fill="${color(element.color ?? '#000000', `${id}.color`)}" text-anchor="${anchor}"${spacing ? ` letter-spacing="${fmt(spacing)}"` : ''}>${spans}</text>`;
}

function renderElement(element: LayoutElement, pointsToUnits: number): string {
  const box = `x="${fmt(element.x)}" y="${fmt(element.y)}" width="${fmt(element.width)}" height="${fmt(element.height)}"`;
  if (element.kind === 'text') return renderText(element, pointsToUnits);
  if (element.kind === 'rect') {
    const radius = number(element.radius ?? 0, `${element.id}.radius`, 0);
    return `<rect ${box}${radius ? ` rx="${fmt(radius)}"` : ''} fill="${color(element.fill, `${element.id}.fill`)}"/>`;
  }
  if (element.kind === 'image') {
    const { href, id } = element;
    // Raster data only: an embedded SVG or a remote URL could carry script or leak requests.
    const match = typeof href === 'string' && href.length <= MAX_IMAGE
      ? /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(href) : null;
    if (!match || !match[2].startsWith(match[1] === 'png' ? 'iVBORw0KGgo' : '/9j/')) {
      throw new LayoutError(`${id}.href must be an embedded base64 PNG or JPEG`);
    }
    number(element.pixelWidth, `${id}.pixelWidth`, 1);
    number(element.pixelHeight, `${id}.pixelHeight`, 1);
    return `<image ${box} preserveAspectRatio="xMidYMid meet" href="${href}"/>`;
  }
  throw new LayoutError('Unknown element kind');
}

export function renderLayoutSvg(document: LayoutDocument): SvgArtifact {
  checkDocument(document);
  const { unit, bleed } = document;
  const width = document.trimWidth + 2 * bleed;
  const height = document.trimHeight + 2 * bleed;
  const pointsToUnits = UNITS_PER_INCH[unit] / 72;
  const body = document.elements.map((element) => renderElement(element, pointsToUnits));
  const content = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${fmt(width)}${unit}" height="${fmt(height)}${unit}" viewBox="${fmt(-bleed)} ${fmt(-bleed)} ${fmt(width)} ${fmt(height)}">`,
    ...(document.title === undefined ? [] : [`<title>${xml(document.title, 'title')}</title>`]),
    ...(document.background === undefined ? []
      : [`<rect x="${fmt(-bleed)}" y="${fmt(-bleed)}" width="${fmt(width)}" height="${fmt(height)}" fill="${color(document.background, 'background')}"/>`]),
    ...body,
    '</svg>',
  ].join('\n');
  return { artifactType: 'rendered', mimeType: 'image/svg+xml', encoding: 'utf-8', content, width, height, unit };
}

/**
 * The same layout as arguments for `preflightPrint` from `@aidex/media/inspect`.
 * Text boxes are the declared boxes, not measured glyphs.
 */
export function toPrintPreflight(document: LayoutDocument) {
  checkDocument(document);
  const { unit, trimWidth, trimHeight, bleed, safeMargin } = document;
  return {
    spec: { unit, trimWidth, trimHeight, bleed, safeMargin },
    layout: {
      pageWidth: trimWidth + 2 * bleed,
      pageHeight: trimHeight + 2 * bleed,
      elements: document.elements.map((element) => {
        const { id, x, y, width, height, critical } = element;
        const box = { id, x, y, width, height, ...(critical === undefined ? {} : { critical }) };
        if (element.kind !== 'image') return { ...box, kind: element.kind === 'text' ? 'text' as const : 'shape' as const };
        // The image is fitted inside its box without cropping or stretching.
        const scale = Math.min(width / element.pixelWidth, height / element.pixelHeight);
        const drawnWidth = element.pixelWidth * scale;
        const drawnHeight = element.pixelHeight * scale;
        return {
          ...box, kind: 'image' as const,
          x: x + (width - drawnWidth) / 2, y: y + (height - drawnHeight) / 2, width: drawnWidth, height: drawnHeight,
          pixelWidth: element.pixelWidth, pixelHeight: element.pixelHeight,
        };
      }),
    },
  };
}

export interface BusinessCardContent {
  readonly name: string;
  readonly role?: string;
  readonly organisation?: string;
  /** Up to four lines, such as phone, email and website. */
  readonly contact?: readonly string[];
}

export interface BusinessCardStyle {
  readonly accent?: string;
  readonly ink?: string;
  readonly paper?: string;
  readonly fontFamily?: string;
  /** Default: 90 x 54 mm with 3 mm bleed and 4 mm safe margin. */
  readonly size?: { readonly unit: LayoutUnit; readonly width: number; readonly height: number; readonly bleed: number; readonly safeMargin: number };
}

/** A one-sided card. Other products (labels, flyers) build their own `LayoutDocument`. */
export function businessCardLayout(content: BusinessCardContent, style: BusinessCardStyle = {}): LayoutDocument {
  if (!content || typeof content.name !== 'string' || !content.name.trim()) throw new LayoutError('A card needs a name');
  const contact = content.contact ?? [];
  if (!Array.isArray(contact) || contact.length > 4) throw new LayoutError('contact may have up to four lines');
  const size = style.size ?? { unit: 'mm' as const, width: 90, height: 54, bleed: 3, safeMargin: 4 };
  const { width, height, bleed } = size;
  number(width, 'size.width', Number.MIN_VALUE);
  number(height, 'size.height', Number.MIN_VALUE);
  const ink = style.ink ?? '#111827';
  const font = style.fontFamily === undefined ? {} : { fontFamily: style.fontFamily };
  // Positions and type scale with the card; the defaults are for 90 x 54 mm.
  const sx = width / 90;
  const sy = height / 54;
  // Narrow cards keep type legible as long as the height allows it.
  const pt = Math.min(sy, Math.max(Math.min(sx, sy), 0.8)) * (UNITS_PER_INCH.mm / UNITS_PER_INCH[size.unit]);
  number(size.safeMargin, 'size.safeMargin', 0);
  const left = Math.max(8 * sx, size.safeMargin);
  const right = Math.max(6 * sx, size.safeMargin);
  const text = (id: string, value: string, y: number, boxHeight: number, fontSizePt: number, extra: Partial<TextElement> = {}): TextElement => ({
    id, kind: 'text', text: value, x: left, y: y * sy, width: width - left - right, height: boxHeight * sy,
    fontSizePt: Math.round(fontSizePt * pt * 100) / 100, color: ink, ...font, ...extra,
  });
  return {
    unit: size.unit, trimWidth: width, trimHeight: height, bleed, safeMargin: size.safeMargin,
    background: style.paper ?? '#ffffff', title: `Business card: ${content.name}`,
    elements: [
      { id: 'accent', kind: 'rect', x: -bleed, y: -bleed, width: bleed + 3 * sx, height: height + 2 * bleed, fill: style.accent ?? '#1d4ed8' },
      text('name', content.name, 8, 7, 15, { fontWeight: 700 }),
      ...(content.role ? [text('role', content.role, 16, 4.5, 8.5)] : []),
      ...(content.organisation ? [text('organisation', content.organisation, 21, 4.5, 8.5, { fontWeight: 600 })] : []),
      ...(contact.length ? [text('contact', contact.join('\n'), 32, 17, 7.5, { lineHeight: 1.35 })] : []),
    ],
  };
}
