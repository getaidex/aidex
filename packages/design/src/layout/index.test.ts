import { describe, expect, it } from 'vitest';
import { preflightPrint } from '../../../media/src/inspect/index.js';
import { businessCardLayout, LayoutError, renderLayoutSvg, toPrintPreflight, type LayoutDocument, type LayoutElement } from './index.js';

const card = businessCardLayout({
  name: 'Asha Rao', role: 'Print Designer', organisation: 'Example Studio',
  contact: ['+91 00000 00000', 'asha@example.com', 'example.com'],
});
const doc = (...elements: LayoutElement[]): LayoutDocument => ({ unit: 'mm', trimWidth: 50, trimHeight: 30, bleed: 2, safeMargin: 3, elements });
const text = (extra: object = {}) => ({ id: 't', kind: 'text', text: 'Hi', x: 5, y: 5, width: 20, height: 8, fontSizePt: 10, ...extra }) as LayoutElement;

describe('renderLayoutSvg', () => {
  it('renders a deterministic SVG at the physical page size', () => {
    const first = renderLayoutSvg(card);
    expect(renderLayoutSvg(card).content).toBe(first.content);
    expect(first).toMatchObject({ artifactType: 'rendered', mimeType: 'image/svg+xml', width: 96, height: 60 });
    expect(first.content).toContain('width="96mm" height="60mm" viewBox="-3 -3 96 60"');
    expect(first.content).toMatchSnapshot();
  });

  it('passes print preflight', () => {
    const { spec, layout } = toPrintPreflight(card);
    expect(preflightPrint(spec, layout).findings).toEqual([]);
  });

  it('escapes hostile text', () => {
    const svg = renderLayoutSvg(doc(text({ text: '</tspan><script>x()</script>"&' }))).content;
    expect(svg).not.toContain('<script');
    expect(svg).toContain('&lt;script&gt;x()&lt;/script&gt;&quot;&amp;');
  });

  it.each<[string, () => unknown]>([
    ['CSS colour functions', () => renderLayoutSvg(doc(text({ color: 'url(#a)' })))],
    ['font names with quotes', () => renderLayoutSvg(doc(text({ fontFamily: "a' onload='x" })))],
    ['control characters', () => renderLayoutSvg(doc(text({ text: 'a\u0000' })))],
    ['lone surrogates', () => renderLayoutSvg(doc(text({ text: '\ud800' })))],
    ['text taller than its box', () => renderLayoutSvg(doc(text({ text: 'a\nb\nc\nd' })))],
    ['remote images', () => renderLayoutSvg(doc({ id: 'i', kind: 'image', href: 'https://x.test/a.png', x: 0, y: 0, width: 5, height: 5, pixelWidth: 1, pixelHeight: 1 }))],
    ['embedded SVG images', () => renderLayoutSvg(doc({ id: 'i', kind: 'image', href: 'data:image/svg+xml;base64,PHN2Zy8+', x: 0, y: 0, width: 5, height: 5, pixelWidth: 1, pixelHeight: 1 }))],
    ['unknown kinds', () => renderLayoutSvg(doc({ ...text(), kind: 'foreignObject' } as never))],
    ['non-finite numbers', () => renderLayoutSvg(doc(text({ x: Number.POSITIVE_INFINITY })))],
    ['duplicate ids', () => renderLayoutSvg(doc(text(), text()))],
    ['a card without a name', () => businessCardLayout({ name: ' ' })],
    ['five contact lines', () => businessCardLayout({ name: 'A', contact: ['1', '2', '3', '4', '5'] })],
  ])('rejects %s', (_name, call) => {
    expect(call).toThrow(LayoutError);
  });

  it('accepts an embedded PNG and reports its fitted resolution', () => {
    const image: LayoutElement = { id: 'logo', kind: 'image', href: 'data:image/png;base64,iVBORw0KGgoAAAA=', x: 5, y: 5, width: 20, height: 10, pixelWidth: 100, pixelHeight: 100 };
    expect(renderLayoutSvg(doc(image)).content).toContain('<image ');
    const { spec, layout } = toPrintPreflight(doc(image));
    expect(preflightPrint(spec, layout).findings.map((f) => f.code)).toEqual(['low-resolution']);
  });

  it('keeps a portrait card inside the safe area with legible type', () => {
    const tag = businessCardLayout({ name: 'Asha Rao', role: 'Designer', contact: ['asha@example.com'] },
      { size: { unit: 'mm', width: 55, height: 90, bleed: 3, safeMargin: 4 } });
    const { spec, layout } = toPrintPreflight(tag);
    expect(preflightPrint(spec, layout).findings).toEqual([]);
    expect(Math.min(...tag.elements.flatMap((e) => e.kind === 'text' ? [e.fontSizePt] : []))).toBeGreaterThanOrEqual(6);
  });

  it('scales the card to another size and unit', () => {
    const other = businessCardLayout({ name: 'A' }, { size: { unit: 'in', width: 3.5, height: 2, bleed: 0.125, safeMargin: 0.125 } });
    expect(renderLayoutSvg(other).content).toContain('width="3.75in" height="2.25in"');
    const { spec, layout } = toPrintPreflight(other);
    expect(preflightPrint(spec, layout).findings).toEqual([]);
  });
});
