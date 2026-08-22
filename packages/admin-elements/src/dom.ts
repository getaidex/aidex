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
 * rules genuinely specific to one element's own markup (e.g. a metric-card
 * grid), which don't belong in the shared foundation every element pays
 * the cost of (see baseStyle's own doc comment on why component-specific
 * classes stay out of it). Omitting `extra` behaves exactly as before this
 * parameter existed.
 */
export function styleSheet(extra?: string): HTMLStyleElement {
  return el('style', { text: extra ? `${baseStyle}\n${extra}` : baseStyle });
}
