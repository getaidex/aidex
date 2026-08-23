// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { icon, ICON_NAMES } from './icons.js';

const EXPECTED_NAMES = [
  'layout-dashboard',
  'activity',
  'route',
  'shield',
  'plug',
  'server',
  'sliders-horizontal',
  'eye',
  'check',
  'x',
] as const;

// One shape-count per icon, transcribed from the verified lucide-static@1.33.0
// source in docs/superpowers/specs/2026-08-23-admin-elements-shell-redesign-design.md §1 —
// catches a transcription error (a dropped or duplicated <path>/<rect>/<circle>/<line>).
const EXPECTED_SHAPE_COUNT: Record<(typeof EXPECTED_NAMES)[number], number> = {
  'layout-dashboard': 4,
  activity: 1,
  route: 3,
  shield: 1,
  plug: 4,
  server: 4,
  'sliders-horizontal': 9,
  eye: 2,
  check: 1,
  x: 2,
};

describe('icons', () => {
  it('exports exactly the 10 approved icon names, no more, no fewer', () => {
    expect([...ICON_NAMES].sort()).toEqual([...EXPECTED_NAMES].sort());
  });

  it('every approved icon name renders without throwing', () => {
    for (const name of ICON_NAMES) {
      expect(() => icon(name)).not.toThrow();
    }
  });

  it.each(ICON_NAMES)('%s renders the expected number of shape elements', (name) => {
    const svg = icon(name);
    expect(svg.children.length).toBe(EXPECTED_SHAPE_COUNT[name]);
  });

  it('every icon uses the shared Lucide-standard wrapper attributes', () => {
    for (const name of ICON_NAMES) {
      const svg = icon(name);
      expect(svg.getAttribute('viewBox')).toBe('0 0 24 24');
      expect(svg.getAttribute('fill')).toBe('none');
      expect(svg.getAttribute('stroke')).toBe('currentColor');
      expect(svg.getAttribute('stroke-width')).toBe('2');
      expect(svg.getAttribute('stroke-linecap')).toBe('round');
      expect(svg.getAttribute('stroke-linejoin')).toBe('round');
    }
  });

  it('is decorative (aria-hidden) by default, everywhere this phase uses it', () => {
    const svg = icon('check');
    expect(svg.getAttribute('aria-hidden')).toBe('true');
  });

  it('a decorative:false icon has no aria-hidden (reserved for a future icon-only control)', () => {
    const svg = icon('check', { decorative: false });
    expect(svg.getAttribute('aria-hidden')).toBeNull();
  });

  it('sizes via the Phase A --aidex-icon-size token, not a literal pixel value', () => {
    const svg = icon('check');
    expect(svg.getAttribute('style')).toContain('var(--aidex-icon-size');
  });
});
