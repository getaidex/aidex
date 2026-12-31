import { describe, expect, it } from 'vitest';
import { preflightPrint, PrintPreflightError, type PrintElement, type PrintSpec } from './index.js';

const spec: PrintSpec = { unit: 'mm', trimWidth: 100, trimHeight: 150, bleed: 3, safeMargin: 5 };
const page = { pageWidth: 106, pageHeight: 156 };
const run = (...elements: PrintElement[]) => preflightPrint(spec, { ...page, elements });
const codes = (...elements: PrintElement[]) => run(...elements).findings.map((f) => f.code);
const box = { x: 10, y: 10, width: 50.8, height: 25.4 };

describe('preflightPrint', () => {
  it('passes a clean layout without claiming print readiness', () => {
    const report = run(
      { id: 'bg', kind: 'image', x: -3, y: -3, width: 106, height: 156, pixelWidth: 1252, pixelHeight: 1843 },
      { id: 'title', kind: 'text', x: 5, y: 5, width: 90, height: 20 },
    );
    expect(report.status).toBe('no-issues-found');
    expect(report.printReadinessVerified).toBe(false);
    expect(report.notChecked.length).toBeGreaterThan(0);
  });

  it('computes effective DPI at the boundary', () => {
    const ok = run({ id: 'a', kind: 'image', ...box, pixelWidth: 600, pixelHeight: 300 });
    expect(ok.effectiveDpi.a).toBe(300);
    expect(ok.findings).toEqual([]);
    expect(codes({ id: 'a', kind: 'image', ...box, pixelWidth: 590, pixelHeight: 295 })).toEqual(['low-resolution']);
  });

  it('flags stretched and unmeasured images', () => {
    expect(codes({ id: 'a', kind: 'image', ...box, pixelWidth: 900, pixelHeight: 300 })).toEqual(['aspect-mismatch']);
    expect(codes({ id: 'b', kind: 'image', ...box })).toEqual(['unknown-resolution']);
  });

  it('flags missing bleed and unsafe content', () => {
    expect(codes({ id: 's', kind: 'shape', x: 0, y: 20, width: 40, height: 20 })).toEqual(['insufficient-bleed']);
    expect(codes({ id: 's', kind: 'shape', x: 60, y: 20, width: 41, height: 20 })).toEqual(['insufficient-bleed']);
    expect(codes({ id: 't', kind: 'text', x: 4, y: 20, width: 40, height: 20 })).toEqual(['outside-safe-area']);
    expect(run({ id: 'logo', kind: 'shape', critical: true, x: 4, y: 20, width: 10, height: 10 }).findings[0].severity).toBe('warning');
  });

  it('checks the page size in any unit', () => {
    const report = preflightPrint(
      { unit: 'in', trimWidth: 3.5, trimHeight: 2, bleed: 0.125, safeMargin: 0.125 },
      { pageWidth: 3.5, pageHeight: 2, elements: [] },
    );
    expect(report.findings.map((f) => f.code)).toEqual(['page-size-mismatch']);
  });

  it.each<[string, () => unknown]>([
    ['bad unit', () => preflightPrint({ ...spec, unit: 'cm' as never }, { ...page, elements: [] })],
    ['negative bleed', () => preflightPrint({ ...spec, bleed: -1 }, { ...page, elements: [] })],
    ['no safe area', () => preflightPrint({ ...spec, safeMargin: 50 }, { ...page, elements: [] })],
    ['NaN size', () => run({ id: 'a', kind: 'shape', x: Number.NaN, y: 0, width: 1, height: 1 })],
    ['duplicate id', () => run({ id: 'a', kind: 'shape', ...box }, { id: 'a', kind: 'shape', ...box })],
    ['rotation', () => run({ id: 'a', kind: 'shape', ...box, rotation: 45 } as never)],
    ['too many', () => preflightPrint(spec, { ...page, elements: new Array(10_001).fill(null) })],
  ])('rejects %s', (_name, call) => {
    expect(call).toThrow(PrintPreflightError);
  });
});
