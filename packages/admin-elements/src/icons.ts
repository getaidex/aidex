/**
 * Icon geometry from Lucide (lucide-static@1.33.0), ISC License,
 * Copyright (c) 2026 Lucide Icons and Contributors — https://lucide.dev
 *
 * Exactly 10 icons, deliberately not an open-ended icon registry — see
 * docs/superpowers/specs/2026-08-23-admin-elements-shell-redesign-design.md §1
 * for why each one was chosen and where each is used. No `lucide`/`lucide-static`
 * runtime dependency: this file holds a static, verified transcription of
 * exactly the geometry this package's UI actually needs.
 */
import { svgEl } from './dom.js';

export type IconName =
  | 'layout-dashboard'
  | 'activity'
  | 'route'
  | 'shield'
  | 'plug'
  | 'server'
  | 'sliders-horizontal'
  | 'eye'
  | 'check'
  | 'x';

interface IconShape {
  readonly tag: 'path' | 'rect' | 'circle' | 'line';
  readonly attrs: Record<string, string>;
}

const ICONS: Record<IconName, readonly IconShape[]> = {
  'layout-dashboard': [
    { tag: 'rect', attrs: { width: '7', height: '9', x: '3', y: '3', rx: '1' } },
    { tag: 'rect', attrs: { width: '7', height: '5', x: '14', y: '3', rx: '1' } },
    { tag: 'rect', attrs: { width: '7', height: '9', x: '14', y: '12', rx: '1' } },
    { tag: 'rect', attrs: { width: '7', height: '5', x: '3', y: '16', rx: '1' } },
  ],
  activity: [
    {
      tag: 'path',
      attrs: {
        d: 'M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2',
      },
    },
  ],
  route: [
    { tag: 'circle', attrs: { cx: '6', cy: '19', r: '3' } },
    { tag: 'path', attrs: { d: 'M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15' } },
    { tag: 'circle', attrs: { cx: '18', cy: '5', r: '3' } },
  ],
  shield: [
    {
      tag: 'path',
      attrs: {
        d: 'M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z',
      },
    },
  ],
  plug: [
    { tag: 'path', attrs: { d: 'M12 22v-5' } },
    { tag: 'path', attrs: { d: 'M15 8V2' } },
    { tag: 'path', attrs: { d: 'M17 8a1 1 0 0 1 1 1v4a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1z' } },
    { tag: 'path', attrs: { d: 'M9 8V2' } },
  ],
  server: [
    { tag: 'rect', attrs: { width: '20', height: '8', x: '2', y: '2', rx: '2', ry: '2' } },
    { tag: 'rect', attrs: { width: '20', height: '8', x: '2', y: '14', rx: '2', ry: '2' } },
    { tag: 'line', attrs: { x1: '6', x2: '6.01', y1: '6', y2: '6' } },
    { tag: 'line', attrs: { x1: '6', x2: '6.01', y1: '18', y2: '18' } },
  ],
  'sliders-horizontal': [
    { tag: 'path', attrs: { d: 'M10 5H3' } },
    { tag: 'path', attrs: { d: 'M12 19H3' } },
    { tag: 'path', attrs: { d: 'M14 3v4' } },
    { tag: 'path', attrs: { d: 'M16 17v4' } },
    { tag: 'path', attrs: { d: 'M21 12h-9' } },
    { tag: 'path', attrs: { d: 'M21 19h-5' } },
    { tag: 'path', attrs: { d: 'M21 5h-7' } },
    { tag: 'path', attrs: { d: 'M8 10v4' } },
    { tag: 'path', attrs: { d: 'M8 12H3' } },
  ],
  eye: [
    {
      tag: 'path',
      attrs: { d: 'M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0' },
    },
    { tag: 'circle', attrs: { cx: '12', cy: '12', r: '3' } },
  ],
  check: [{ tag: 'path', attrs: { d: 'M20 6 9 17l-5-5' } }],
  x: [{ tag: 'path', attrs: { d: 'M18 6 6 18' } }, { tag: 'path', attrs: { d: 'm6 6 12 12' } }],
};

/** The authoritative list of every icon this module actually defines — derived from `ICONS`, not maintained by hand, so it can never drift from the record above. */
export const ICON_NAMES: readonly IconName[] = Object.keys(ICONS) as IconName[];

/**
 * Sized via the Phase A `--aidex-icon-size` token (SVG `width`/`height`
 * presentation attributes do not accept `var()`; the `style` attribute
 * does). `decorative` defaults to `true` because every current call site
 * (nav labels, status badges) places the icon next to visible text that
 * already carries the accessible name — set `false` only for a genuine
 * future icon-only control, which must then also set its own `role="img"`
 * plus an accessible name at the call site (not this function's job).
 */
export function icon(name: IconName, options: { decorative?: boolean } = {}): SVGSVGElement {
  const { decorative = true } = options;
  const svg = svgEl('svg', {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '2',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    // Deliberately no pixel fallback (see this package's README: tokens.css
    // is a required global import). Unlike min-height, this one fails loudly
    // if skipped — a viewBox-only <svg> with no numeric width/height falls
    // back to the browser's default replaced-element size (~150-300px), not
    // a graceful "just unstyled" state.
    style: 'width: var(--aidex-icon-size); height: var(--aidex-icon-size);',
  });
  if (decorative) {
    svg.setAttribute('aria-hidden', 'true');
  }
  for (const shape of ICONS[name]) {
    svg.append(svgEl(shape.tag, shape.attrs));
  }
  return svg;
}
