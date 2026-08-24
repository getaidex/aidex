/**
 * Minimal DOM-construction helper shared by every `aidex-*` element's
 * `render()`. Exists purely to avoid repeating `createElement`/
 * `setAttribute`/`addEventListener` boilerplate across ~7 elements — not a
 * templating engine, no diffing, no JSX. Every element still fully
 * re-renders (`shadow.replaceChildren(...)`) on each snapshot change, the
 * simplest correct thing for the update frequency an admin panel has.
 */
export interface ElOptions {
  text?: string;
  className?: string;
  attrs?: Record<string, string>;
  onClick?: () => void;
}

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  options?: ElOptions,
  children?: readonly (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (options?.className) {
    node.className = options.className;
  }
  if (options?.text !== undefined) {
    node.textContent = options.text;
  }
  if (options?.attrs) {
    for (const [name, value] of Object.entries(options.attrs)) {
      node.setAttribute(name, value);
    }
  }
  if (options?.onClick) {
    node.addEventListener('click', options.onClick);
  }
  if (children) {
    for (const child of children) {
      node.append(typeof child === 'string' ? document.createTextNode(child) : child);
    }
  }
  return node;
}

/**
 * `el()`'s SVG counterpart — `document.createElement` cannot build SVG
 * elements (`<svg>`, `<path>`, `<polyline>`, ...); they require
 * `document.createElementNS`. Attribute-only: this codebase's two SVG
 * consumers (icons.ts's static icon geometry, AidexOverviewElement's
 * sparkline) are both attribute-driven leaf/near-leaf nodes with no text
 * content and no click handlers, so `el()`'s `text`/`onClick` options have
 * no SVG equivalent here.
 */
export function svgEl<K extends keyof SVGElementTagNameMap>(tag: K, attrs?: Record<string, string>): SVGElementTagNameMap[K] {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag) as SVGElementTagNameMap[K];
  if (attrs) {
    for (const [name, value] of Object.entries(attrs)) {
      node.setAttribute(name, value);
    }
  }
  return node;
}

/**
 * The base stylesheet every element's shadow root gets. Every color/
 * spacing/typography/radius/shadow value below is a `var(--aidex-*, ...)`
 * reference into @aidex/admin-theme's token contract — this file never
 * redefines a token, it only consumes one (see that package's tokens.css
 * for the actual `:root`/light/dark/system definitions). CSS custom
 * properties inherit through open Shadow DOM roots by default, at any
 * nesting depth (confirmed by AidexAdminDashboardElement.test.ts, which
 * nests `aidex-*` elements inside `<aidex-admin>`'s own shadow root) — so
 * this package takes no runtime dependency on @aidex/admin-theme and does
 * nothing to "load" it; the host application is responsible for including
 * @aidex/admin-theme/tokens.css once, globally, exactly as it's already
 * responsible for setting `data-theme="light"|"dark"` to override system
 * preference (see AidexElement's own doc comment). Every rule below
 * includes a literal fallback value (the `var()` second argument) so an
 * element still renders sensibly even before a host wires the theme in.
 *
 * `:host` styling is deliberately typography/color only — no default
 * padding, border, or background — because not every element is a "card"
 * (e.g. `<aidex-health>` is a small inline badge; forcing card chrome onto
 * it would look wrong). `.aidex-surface`/`.aidex-surface-elevated` below
 * are the reusable, opt-in primitives a future card-shaped component
 * applies to its own wrapper — establishing them here is this milestone's
 * job; using them on an existing element's markup is not (that would be a
 * structural change, not a styling upgrade).
 */
export const baseStyle = `
  :host {
    display: block;
    box-sizing: border-box;
    font-family: var(--aidex-font-sans, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif);
    font-size: var(--aidex-font-size-base, 14px);
    line-height: var(--aidex-line-height-base, 1.5);
    color: var(--aidex-text, #16181d);
  }
  /* An ordinary author rule always beats the UA stylesheet's
     [hidden] { display: none }, regardless of specificity — so without
     this override, a caller (e.g. <aidex-control-center>) setting
     .hidden = true on any aidex-* leaf element left it visibly
     display:block in a real browser. */
  :host([hidden]) { display: none; }
  *, *::before, *::after { box-sizing: inherit; }

  /* --- Typography --------------------------------------------------- */
  h1, h2, h3 {
    margin: 0 0 var(--aidex-space-3, 12px);
    font-weight: 600;
    line-height: 1.25;
    color: var(--aidex-text, #16181d);
  }
  /* Row 14D's typography tokens deliberately stop at font-size-lg (a
     body-copy scale, not a full heading scale — see that package's own
     scope notes) — h1 is the one generic heading large enough to need
     more than that, so its size is derived from the existing scale via
     calc() rather than a new token or a bare literal. */
  h1 { font-size: calc(var(--aidex-font-size-lg, 1rem) * 1.75); }
  h2 { font-size: var(--aidex-font-size-lg, 1rem); }
  h3 { font-size: var(--aidex-font-size-base, 0.875rem); }
  p { margin: 0 0 var(--aidex-space-2, 8px); }
  .aidex-text-muted, [data-muted] {
    color: var(--aidex-text-muted, #7a828e);
    font-size: var(--aidex-font-size-sm, 0.8125rem);
  }
  code, kbd, .aidex-mono {
    font-family: var(--aidex-font-mono, ui-monospace, 'SF Mono', Menlo, Consolas, monospace);
    font-size: var(--aidex-font-size-sm, 0.8125rem);
  }
  /* Small-caps label utility — generic enough for any future component
     that needs an "eyebrow" heading above a primary value (not specific
     to any one card/dashboard). */
  .aidex-eyebrow {
    margin: 0 0 var(--aidex-space-1, 4px);
    font-size: var(--aidex-font-size-sm, 0.8125rem);
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--aidex-text-muted, #7a828e);
  }

  /* --- Surfaces (opt-in primitives for future card-shaped components,
     not applied to any existing element's markup this milestone) ---- */
  .aidex-surface {
    background: var(--aidex-surface, #f8f9fb);
  }
  .aidex-surface-elevated {
    background: var(--aidex-surface-elevated, #ffffff);
    border: var(--aidex-border-width, 1px) solid var(--aidex-border, #e2e4e9);
    border-radius: var(--aidex-radius-lg, 12px);
    box-shadow: var(--aidex-shadow-sm, 0 1px 2px rgb(0 0 0 / 0.06));
    padding: var(--aidex-space-4, 16px);
  }

  /* --- Grids (Row 14O) — hoisted here from four separate components
     (Overview, Observability, Connections, Providers) that each
     duplicated an identical .aidex-metric-grid or .aidex-card-grid block;
     one definition now, consumed by all four.

     .aidex-card-grid (Connections/Providers) needs no breakpoint at all:
     repeat(auto-fill, minmax(240px, 1fr)) already recomputes its own
     column count from its own rendered width, with no query of any kind
     — this is what "respond to actual available width" means when the
     layout only cares about "however many 240px-ish cards fit," which is
     exactly the case here. (A pair of viewport media queries used to
     override this down to a rigid 2/1 columns and were removed — they
     were redundant at best and actively fought auto-fill's own, more
     accurate sizing at worst.)

     .aidex-metric-grid (Overview/Observability) is different: it always
     holds exactly 4 or 5 fixed cards and needs real 4/2/1 discrete
     states, not a fluid card count, so auto-fill doesn't apply the same
     way. Its 900px/480px viewport media queries stay, unchanged, as the
     correct behavior for any component used standalone (outside
     <aidex-control-center>, with no sidebar to distort the relationship
     between viewport width and actual available width). Inside the
     shell, though, a persistent 220px sidebar means viewport width and
     actual content width diverge — between roughly 900-1180px viewport,
     content is already sidebar-narrowed to ~650-900px, well under what 4
     comfortable ~220px cards need, but the viewport media query alone
     never sees that. The @container rules below query
     <aidex-control-center>'s own .aidex-shell-content (the actual,
     already-sidebar-narrowed container — see that element's own
     container-type declaration), so inside the shell the *real*
     available width decides the column count instead. Container queries
     traverse the flat tree the same way inherited custom properties
     already do (see this file's own top-of-file note on --aidex-*
     inheriting through Shadow DOM) — no plumbing needed here beyond
     naming the container once, from the shell. Ordered after the media
     queries so that, on the rare device where a viewport-based rule
     could also match, the more accurate container-based rule (equal
     specificity, later in source order) wins. */
  .aidex-metric-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: var(--aidex-space-4, 16px);
  }
  @media (max-width: 900px) {
    .aidex-metric-grid { grid-template-columns: repeat(2, 1fr); }
  }
  @media (max-width: 480px) {
    .aidex-metric-grid { grid-template-columns: 1fr; }
  }
  @container aidex-content (max-width: 927px) {
    .aidex-metric-grid { grid-template-columns: repeat(2, 1fr); }
  }
  @container aidex-content (max-width: 455px) {
    .aidex-metric-grid { grid-template-columns: 1fr; }
  }
  .aidex-metric-card {
    margin: 0;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    min-height: 128px;
  }
  .aidex-metric-card p { margin: 0; }
  .aidex-metric-value {
    font-size: calc(var(--aidex-font-size-lg, 1rem) * 2);
    font-weight: 700;
    line-height: 1.2;
    margin: var(--aidex-space-1, 4px) 0;
  }
  .aidex-metric-value[data-tone='danger'] { color: var(--aidex-danger, #b91c1c); }
  .aidex-metric-value[data-tone='success'] { color: var(--aidex-success, #15803d); }
  .aidex-metric-context {
    color: var(--aidex-text-muted, #7a828e);
    font-size: var(--aidex-font-size-sm, 0.8125rem);
  }
  .aidex-card-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    gap: var(--aidex-space-4, 16px);
  }

  /* --- Lists ---------------------------------------------------------- */
  ul { list-style: none; margin: 0; padding: 0; }
  li {
    padding: var(--aidex-space-2, 8px) 0;
    border-bottom: var(--aidex-border-width, 1px) solid var(--aidex-border-subtle, #edeef1);
  }
  li:last-child { border-bottom: none; }

  /* --- Interactive controls: buttons --------------------------------- */
  button {
    font: inherit;
    cursor: pointer;
    margin-left: var(--aidex-space-2, 8px);
    padding: var(--aidex-space-1, 4px) var(--aidex-space-3, 12px);
    color: var(--aidex-text, #16181d);
    background: var(--aidex-surface-elevated, #ffffff);
    border: var(--aidex-border-width, 1px) solid var(--aidex-border, #e2e4e9);
    border-radius: var(--aidex-radius-sm, 4px);
    transition: background-color 0.15s ease, border-color 0.15s ease;
  }
  button:hover:not(:disabled) {
    background: var(--aidex-surface-muted, #f1f2f5);
    border-color: var(--aidex-border-strong, #c7cbd3);
  }
  button:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
  /* A future component opts into the accent-filled treatment with
     data-variant="primary" — generic, not tied to any specific action. */
  button[data-variant='primary'] {
    color: var(--aidex-text-inverse, #ffffff);
    background: var(--aidex-accent, #4f46e5);
    border-color: var(--aidex-accent, #4f46e5);
  }
  button[data-variant='primary']:hover:not(:disabled) {
    background: var(--aidex-accent-hover, #4338ca);
    border-color: var(--aidex-accent-hover, #4338ca);
  }

  /* --- Focus (keyboard-only, via :focus-visible — no visible ring on a
     mouse click, still fully visible for keyboard navigation) --------- */
  button:focus-visible,
  input:focus-visible,
  select:focus-visible,
  a:focus-visible {
    outline: 2px solid var(--aidex-focus-ring, #4f46e5);
    outline-offset: 2px;
  }

  /* --- Form controls (no existing element uses these yet — established
     for future components, per the theme-foundation milestone scope) -- */
  input, select {
    font: inherit;
    color: var(--aidex-text, #16181d);
    background: var(--aidex-surface-input, #ffffff);
    border: var(--aidex-border-width, 1px) solid var(--aidex-border, #e2e4e9);
    border-radius: var(--aidex-radius-sm, 4px);
    padding: var(--aidex-space-1, 4px) var(--aidex-space-2, 8px);
  }
  input:disabled, select:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  /* --- Status — generic semantic badges for future components. Text
     content is always the actual signal; color is additive, never the
     only cue (matches [data-health] below, unchanged in that respect). */
  [data-status] {
    display: inline-flex;
    align-items: center;
    gap: var(--aidex-space-1, 4px);
    padding: 2px var(--aidex-space-2, 8px);
    border-radius: var(--aidex-radius-sm, 4px);
    font-size: var(--aidex-font-size-sm, 0.8125rem);
    font-weight: 500;
  }
  [data-status='success'] { color: var(--aidex-success, #15803d); background: var(--aidex-success-subtle, #eafaf0); }
  [data-status='warning'] { color: var(--aidex-warning, #b45309); background: var(--aidex-warning-subtle, #fef6e7); }
  [data-status='danger']  { color: var(--aidex-danger, #b91c1c); background: var(--aidex-danger-subtle, #fdecec); }
  [data-status='info']    { color: var(--aidex-info, #1d4ed8); background: var(--aidex-info-subtle, #eaf2fe); }
  [data-status='neutral'] { color: var(--aidex-neutral, #9aa1ac); background: var(--aidex-surface-muted, #f1f2f5); }

  /* Existing health badge — same [data-health] attribute contract
     AidexHealthElement already renders (unchanged), only the color
     values now come from tokens instead of hardcoded hex. */
  [data-health='ok'] { color: var(--aidex-success, #1a7f37); }
  [data-health='ai-disabled'], [data-health='no-enabled-connections'] { color: var(--aidex-warning, #b35900); }

  /* --- Tables ---------------------------------------------------------- */
  /* A bordered, rounded, elevated wrapper — so a table reads as one card in
     the same visual system as .aidex-surface-elevated, not a bare HTML
     table floating on the page. overflow-x:auto still allows horizontal
     scroll on narrow viewports without ever scrolling the whole page. */
  .aidex-table-wrapper {
    overflow-x: auto;
    border: var(--aidex-border-width, 1px) solid var(--aidex-border, #e2e4e9);
    border-radius: var(--aidex-radius-lg, 12px);
    background: var(--aidex-surface-elevated, #ffffff);
  }
  table { border-collapse: collapse; width: 100%; }
  th, td {
    text-align: left;
    padding: var(--aidex-space-2, 8px) var(--aidex-space-3, 12px);
    border-bottom: var(--aidex-border-width, 1px) solid var(--aidex-border, #e2e4e9);
    white-space: nowrap;
  }
  tbody tr:last-child td { border-bottom: none; }
  th {
    font-weight: 600;
    color: var(--aidex-text-secondary, #4b515c);
    background: var(--aidex-surface-muted, #f1f2f5);
  }
  tbody tr {
    transition: background-color 0.15s ease;
  }
  tbody tr:hover {
    background: var(--aidex-surface-muted, #f1f2f5);
  }
  /* Selected state is never color-only — the row's own Inspect button
     text also switches to "Inspecting" (see AidexRecentExecutionsElement).
     Reuses the same accent tokens as the shell's active nav item. */
  tbody tr[aria-selected='true'] {
    background: var(--aidex-accent-subtle, #eef0fd);
  }
  tbody tr[aria-selected='true']:hover {
    background: var(--aidex-accent-subtle, #eef0fd);
  }

  /* --- Motion — respected globally; every transition above becomes
     effectively instant rather than removed outright, so state changes
     (hover/focus/active) remain visible without any perceptible motion. */
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
      transition-duration: 0.001ms !important;
      animation-duration: 0.001ms !important;
    }
  }
`;

/**
 * `extra` appends component-scoped CSS after the shared `baseStyle` — for
 * rules genuinely specific to one element's own markup (e.g. an empty
 * state's own copy/layout), which don't belong in the shared foundation
 * every element pays the cost of (see baseStyle's own doc comment on why
 * component-specific classes stay out of it). `.aidex-metric-grid`/
 * `.aidex-card-grid` moved the other direction in Row 14O — once four
 * separate components each carried an identical copy, "specific to one
 * element's own markup" was no longer true of them, so they graduated
 * into `baseStyle` itself. Omitting `extra` behaves exactly as before
 * this parameter existed.
 */
export function styleSheet(extra?: string): HTMLStyleElement {
  return el('style', { text: extra ? `${baseStyle}\n${extra}` : baseStyle });
}
