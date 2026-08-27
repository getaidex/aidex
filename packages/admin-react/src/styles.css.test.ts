import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ADMIN_THEME_TOKENS } from '@aidex/admin-theme';

const stylesPath = fileURLToPath(new URL('./styles.css', import.meta.url));
const styles = readFileSync(stylesPath, 'utf8');

/** Every `var(--aidex-...)` reference actually used in styles.css, deduped — mirrors admin-elements' dom.theme.test.ts for the same file-level guarantee on this package's own stylesheet. */
function referencedTokens(): string[] {
  const matches = [...styles.matchAll(/var\((--aidex-[a-z0-9-]+)/g)].map((m) => m[1]);
  return [...new Set(matches)];
}

describe('styles.css — token contract (Row 14K visual polish)', () => {
  it('references only real tokens published by @aidex/admin-theme (no typos/invented names)', () => {
    const unknown = referencedTokens().filter((t) => !(ADMIN_THEME_TOKENS as readonly string[]).includes(t));
    expect(unknown).toEqual([]);
  });

  it('never declares a bare hex/rgb color outside of a var() fallback position', () => {
    const withoutVarCalls = styles.replace(/var\([^)]*\)/g, '');
    expect(withoutVarCalls).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(withoutVarCalls).not.toMatch(/rgba?\(/i);
  });

  it(
    'every var(--aidex-...) reference has an explicit literal fallback value, except the two Phase A control-height tokens that must not carry one (--aidex-control-height-sm/-md — see icons.tsx and this file\'s own comment header for why)',
    () => {
      const NO_FALLBACK_TOKENS = new Set(['--aidex-control-height-sm', '--aidex-control-height-md']);
      const withoutFallback = [...styles.matchAll(/var\((--aidex-[a-z0-9-]+)\s*\)/g)].map((m) => m[1]);
      const unexpected = withoutFallback.filter((token) => !NO_FALLBACK_TOKENS.has(token));
      expect(unexpected).toEqual([]);
    }
  );

  it('the two Phase A control-height tokens are genuinely consumed somewhere without a fallback (guards the exemption above against silently going stale)', () => {
    expect(styles).toMatch(/var\(--aidex-control-height-md\)/);
    expect(styles).not.toMatch(/var\(--aidex-control-height-md\s*,/);
  });

  it('scopes every rule under an explicit .aidex-* class — never a bare element selector that could leak onto the host page', () => {
    // A bare element selector would appear at the start of a line (after
    // only whitespace), immediately followed by `,`, `{`, `:`, or `::` —
    // e.g. "button {" or "table th,". A dot-prefixed selector like
    // ".aidex-table th," never matches, since `\s*` only consumes
    // whitespace, not the leading ".".
    const dangerousTags = ['button', 'table', 'input', 'select', 'ul', 'li', 'a', 'h1', 'h2', 'h3', 'p', 'span', 'div'];
    const pattern = new RegExp(`(^|\\n)[ \\t]*(${dangerousTags.join('|')})\\s*(,|\\{|:|::)`, 'i');
    expect(pattern.test(styles)).toBe(false);
  });

  it('reserves the accent color for the active navigation item, using existing accent tokens', () => {
    expect(styles).toContain("aidex-shell-nav-item[aria-current='page']");
    expect(styles).toContain('var(--aidex-accent-subtle');
    expect(styles).toContain('var(--aidex-accent,');
  });

  it('respects prefers-reduced-motion, scoped under .aidex-root so it never affects the host page', () => {
    expect(styles).toContain('prefers-reduced-motion: reduce');
    expect(styles).toMatch(/prefers-reduced-motion:\s*reduce\)\s*\{\s*\.aidex-root/);
  });

  it('production fix: the shell nav items and hamburger button get the same themed focus ring as .aidex-btn, scoped under their own .aidex-* selectors (the "no bare element selector" test above already guards against a page-leaking button:focus-visible rule)', () => {
    expect(styles).toMatch(
      /\.aidex-shell-nav-item:focus-visible,\s*\n\s*\.aidex-shell-menu-button:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--aidex-focus-ring,[^}]*\}/
    );
  });

  it('gives the table wrapper and metric cards a consistent card treatment (border + radius, matching .aidex-card)', () => {
    expect(styles).toMatch(/\.aidex-table-wrapper\s*\{[^}]*border-radius/s);
    expect(styles).toContain('min-height: 128px');
  });

  it('sizes the shell nav item via the Phase A control-height-md token, with no literal pixel fallback (Phase C)', () => {
    const block = /\.aidex-shell-nav-item\s*\{[^}]*\}/.exec(styles)?.[0] ?? '';
    expect(block).toContain('min-height: var(--aidex-control-height-md);');
    expect(block).not.toMatch(/min-height:\s*var\(--aidex-control-height-md\s*,/);
  });

  it('colors nav icons muted by default and accent when the item is active (Phase C)', () => {
    expect(styles).toMatch(/\.aidex-shell-nav-item svg\s*\{[^}]*color:\s*var\(--aidex-text-muted,/);
    expect(styles).toMatch(/\.aidex-shell-nav-item\[aria-current='page'\] svg\s*\{[^}]*color:\s*var\(--aidex-accent,/);
  });

  it('constrains shell content to a readable max width on wide viewports', () => {
    expect(styles).toMatch(/\.aidex-shell-content\s*\{[^}]*max-width/s);
  });

  it('sizes the signal-icon wrapper via the Phase A control-height-sm token, with no literal pixel fallback (Phase C)', () => {
    const block = /\.aidex-signal-icon\s*\{[^}]*\}/.exec(styles)?.[0] ?? '';
    expect(block).toContain('min-height: var(--aidex-control-height-sm);');
    expect(block).not.toMatch(/min-height:\s*var\(--aidex-control-height-sm\s*,/);
  });
});

describe('styles.css — responsive design-system consistency (Row 14O)', () => {
  it('establishes a named inline-size container on .aidex-shell-content, so descendant grids can query the actual sidebar-narrowed content width', () => {
    const contentBlock = /\.aidex-shell-content\s*\{[^}]*\}/.exec(styles)?.[0] ?? '';
    expect(contentBlock).toContain('container-type: inline-size');
    expect(contentBlock).toContain('container-name: aidex-content');
  });

  it('.aidex-metric-grid keeps its existing 4/2/1 viewport media queries (standalone usage) and adds matching @container overrides, ordered after them', () => {
    expect(styles).toMatch(/@media \(max-width: 900px\)\s*\{\s*\.aidex-metric-grid \{ grid-template-columns: repeat\(2, 1fr\); \}/);
    expect(styles).toMatch(/@media \(max-width: 480px\)\s*\{\s*\.aidex-metric-grid \{ grid-template-columns: 1fr; \}/);

    const mediaIndex = styles.indexOf('@media (max-width: 480px)');
    const containerIndex = styles.indexOf('@container aidex-content');
    expect(containerIndex).toBeGreaterThan(-1);
    expect(containerIndex).toBeGreaterThan(mediaIndex);
    expect(styles).toMatch(/@container aidex-content \(max-width: 927px\)\s*\{\s*\.aidex-metric-grid \{ grid-template-columns: repeat\(2, 1fr\); \}/);
    expect(styles).toMatch(/@container aidex-content \(max-width: 455px\)\s*\{\s*\.aidex-metric-grid \{ grid-template-columns: 1fr; \}/);
  });

  it('.aidex-card-grid relies solely on auto-fill/minmax — no media or container query breakpoint at all', () => {
    expect(styles).toContain('grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));');
    expect(styles).not.toMatch(/@media[^{]*\{\s*\.aidex-card-grid/);
    expect(styles).not.toMatch(/@container[^{]*\{\s*\.aidex-card-grid/);
  });

  it('preserves the existing 768px shell drawer breakpoint unchanged', () => {
    expect(styles).toContain('@media (max-width: 768px)');
    expect(styles).toMatch(/@media \(max-width: 768px\)[\s\S]*?\.aidex-shell-menu-button\s*\{\s*display: inline-flex;/);
  });

  it('preserves the existing 1024px execution workspace split breakpoint unchanged', () => {
    expect(styles).toContain('@media (min-width: 1024px)');
    expect(styles).toContain('grid-template-columns: minmax(0, 1fr) 380px;');
  });

  it('cross-framework parity: the same breakpoint thresholds (927px/455px container, 768px/1024px shell) used by @aidex/admin-elements appear here too', () => {
    for (const threshold of ['927px', '455px', '768px', '1024px', '900px', '480px']) {
      expect(styles).toContain(threshold);
    }
  });
});
