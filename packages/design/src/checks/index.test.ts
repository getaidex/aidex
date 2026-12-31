import { describe, expect, it } from 'vitest';
import { checkColorTokens, checkSpacing, checkTypography, contrastRatio, DesignCheckError } from './index.js';

describe('contrastRatio', () => {
  it('matches the WCAG extremes and supports rgb() and alpha', () => {
    expect(contrastRatio('#000', '#fff')).toBeCloseTo(21, 5);
    expect(contrastRatio('rgb(255, 255, 255)', '#ffffff')).toBe(1);
    expect(contrastRatio('rgba(0,0,0,0)', '#fff')).toBe(1);
  });

  it.each(['red', '#12', 'rgb(300,0,0)', 'rgb(0,0)', ''])('rejects %s', (color) => {
    expect(() => contrastRatio(color, '#fff')).toThrow(DesignCheckError);
  });

  it('rejects a translucent background', () => {
    expect(() => contrastRatio('#000', '#ffffff80')).toThrow('opaque');
  });
});

describe('checkTypography', () => {
  const codes = (...args: Parameters<typeof checkTypography>) => checkTypography(...args).map((f) => f.code);

  it('applies the large-text threshold', () => {
    const grey = { color: '#888888', background: '#ffffff' }; // about 3.5:1
    expect(codes([{ id: 'a', fontSizePx: 16, ...grey }])).toEqual(['low-contrast']);
    expect(codes([{ id: 'b', fontSizePx: 24, ...grey }])).toEqual([]);
    expect(codes([{ id: 'c', fontSizePx: 19, fontWeight: 700, ...grey }])).toEqual([]);
    expect(codes([{ id: 'd', fontSizePx: 24, ...grey }], { contrastLevel: 'AAA' })).toEqual(['low-contrast']);
  });

  it('applies house rules', () => {
    expect(codes([{ id: 'a', fontSizePx: 11, lineHeightPx: 12, role: 'body' }], { typeScalePx: [12, 16] }))
      .toEqual(['small-text', 'off-type-scale', 'tight-line-height']);
    expect(codes([{ id: 'b', fontSizePx: 12, lineHeightPx: 13 }])).toEqual([]);
  });

  it('rejects incomplete or invalid input', () => {
    expect(() => checkTypography([{ id: 'a', fontSizePx: 16, color: '#000' }])).toThrow('together');
    expect(() => checkTypography([{ id: 'a', fontSizePx: 0 }])).toThrow(DesignCheckError);
    expect(() => checkTypography([null as never])).toThrow(DesignCheckError);
  });
});

describe('spacing and tokens', () => {
  it('allows zero, negatives on the grid and exact scale steps', () => {
    const values = [{ id: 'a', px: 0 }, { id: 'b', px: -8 }, { id: 'c', px: 10 }];
    expect(checkSpacing(values, { basePx: 4 }).map((f) => f.id)).toEqual(['c']);
    expect(checkSpacing(values, { scalePx: [10] }).map((f) => f.id)).toEqual(['b']);
    expect(() => checkSpacing(values, { basePx: 0 })).toThrow(DesignCheckError);
  });

  it('matches equivalent colour notations and reports drift', () => {
    const tokens = { ink: '#000000', brand: '#0a84ff' };
    expect(checkColorTokens([{ id: 'a', color: 'rgb(0,0,0)' }, { id: 'b', color: '#0a85ff' }], tokens))
      .toEqual([{ code: 'off-token', id: 'b', actual: '#0a85ff', expected: 'a design token colour' }]);
    expect(() => checkColorTokens([], {})).toThrow(DesignCheckError);
  });
});
