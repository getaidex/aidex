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

/** The base stylesheet every element's shadow root gets — layout/typography only, no colors/branding (host application owns theming via `::part()`/CSS custom properties, not implemented in this first pass). */
export const baseStyle = `
  :host { display: block; font-family: system-ui, sans-serif; font-size: 14px; }
  ul { list-style: none; margin: 0; padding: 0; }
  li { padding: 4px 0; }
  button { margin-left: 8px; cursor: pointer; }
  table { border-collapse: collapse; width: 100%; }
  th, td { text-align: left; padding: 4px 8px; border-bottom: 1px solid #ddd; }
  h2, h3 { margin: 0 0 8px; font-size: 1em; }
  [data-health="ok"] { color: #1a7f37; }
  [data-health="ai-disabled"], [data-health="no-enabled-connections"] { color: #b35900; }
`;

export function styleSheet(): HTMLStyleElement {
  return el('style', { text: baseStyle });
}
