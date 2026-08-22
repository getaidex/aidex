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

  it('every var(--aidex-...) reference has an explicit literal fallback value', () => {
    const noFallback = /var\(--aidex-[a-z0-9-]+\s*\)/.exec(styles);
    expect(noFallback).toBeNull();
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

  it('gives the table wrapper and metric cards a consistent card treatment (border + radius, matching .aidex-card)', () => {
    expect(styles).toMatch(/\.aidex-table-wrapper\s*\{[^}]*border-radius/s);
    expect(styles).toContain('min-height: 128px');
  });

  it('constrains shell content to a readable max width on wide viewports', () => {
    expect(styles).toMatch(/\.aidex-shell-content\s*\{[^}]*max-width/s);
  });
});
