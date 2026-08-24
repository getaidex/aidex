// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { Icon, ICON_NAMES } from './icons.js';
import type { IconName } from './icons.js';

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

// One shape-count per icon, transcribed from admin-elements/src/icons.ts —
// catches a transcription error (a dropped or duplicated
// <path>/<rect>/<circle>/<line>). Byte-identical to admin-elements'
// own icons.test.ts fixture, since the geometry must match exactly.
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

function renderIcon(name: IconName, decorative?: boolean, className?: string) {
  const { container, unmount } = render(React.createElement(Icon, { name, decorative, className }));
  const svg = container.querySelector('svg')!;
  return { svg, unmount };
}

describe('Icon', () => {
  it('exports exactly the 10 approved icon names, no more, no fewer', () => {
    expect([...ICON_NAMES].sort()).toEqual([...EXPECTED_NAMES].sort());
  });

  it.each(ICON_NAMES)('%s renders the expected number of shape elements', (name) => {
    const { svg, unmount } = renderIcon(name);
    expect(svg.children.length).toBe(EXPECTED_SHAPE_COUNT[name]);
    unmount();
  });

  it('every icon uses the shared Lucide-standard wrapper attributes', () => {
    for (const name of ICON_NAMES) {
      const { svg, unmount } = renderIcon(name);
      expect(svg.getAttribute('viewBox')).toBe('0 0 24 24');
      expect(svg.getAttribute('fill')).toBe('none');
      expect(svg.getAttribute('stroke')).toBe('currentColor');
      expect(svg.getAttribute('stroke-width')).toBe('2');
      expect(svg.getAttribute('stroke-linecap')).toBe('round');
      expect(svg.getAttribute('stroke-linejoin')).toBe('round');
      unmount();
    }
  });

  it('is decorative (aria-hidden) by default', () => {
    const { svg } = renderIcon('check');
    expect(svg.getAttribute('aria-hidden')).toBe('true');
  });

  it('a decorative:false icon has no aria-hidden (reserved for a future icon-only control)', () => {
    const { svg } = renderIcon('check', false);
    expect(svg.getAttribute('aria-hidden')).toBeNull();
  });

  it('sizes via the Phase A --aidex-icon-size token, with no literal pixel fallback', () => {
    const { svg } = renderIcon('check');
    expect(svg.style.width).toBe('var(--aidex-icon-size)');
    expect(svg.style.height).toBe('var(--aidex-icon-size)');
  });

  it('applies a caller-supplied className to the svg element, alongside its default rendering', () => {
    const { svg } = renderIcon('check', undefined, 'aidex-signal-icon-glyph');
    expect(svg).toHaveClass('aidex-signal-icon-glyph');
  });

  it('omits the class attribute entirely when no className is supplied', () => {
    const { svg } = renderIcon('check');
    expect(svg.getAttribute('class')).toBeNull();
  });
});
