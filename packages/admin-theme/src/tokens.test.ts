import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ADMIN_THEME_TOKENS } from './index.js';

const TOKENS_CSS_PATH = fileURLToPath(new URL('./tokens.css', import.meta.url));
const PACKAGE_JSON_PATH = fileURLToPath(new URL('../package.json', import.meta.url));

const rawCss = readFileSync(TOKENS_CSS_PATH, 'utf8');
// Comments are stripped before any positional search below — the file's
// own header doc comment describes the selectors it documents in prose
// (e.g. the literal text "@media (prefers-color-scheme: dark)"), which
// would otherwise be indistinguishable from the real rule to a plain
// string search.
const css = rawCss.replace(/\/\*[\s\S]*?\*\//g, '');

const packageJson = JSON.parse(readFileSync(PACKAGE_JSON_PATH, 'utf8')) as {
  dependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  files?: string[];
  exports?: Record<string, unknown>;
};

/** Extracts the contents of one `{ ... }` rule body, by its exact selector text (not a general CSS parser — sufficient for this file's fixed, hand-authored structure). */
function ruleBody(selector: string): string {
  const start = css.indexOf(selector);
  if (start === -1) {
    throw new Error(`selector not found in tokens.css: ${selector}`);
  }
  const openBrace = css.indexOf('{', start);
  let depth = 0;
  for (let i = openBrace; i < css.length; i++) {
    if (css[i] === '{') depth++;
    if (css[i] === '}') {
      depth--;
      if (depth === 0) {
        return css.slice(openBrace + 1, i);
      }
    }
  }
  throw new Error(`unterminated rule body for selector: ${selector}`);
}

/**
 * Typography/spacing/radius/border-width/shadow tokens are deliberately
 * theme-independent — declared once in the base `:root` block and never
 * redeclared in a theme override block. That's correct, working CSS
 * cascade (a property left undeclared in a more specific `:root[...]`
 * selector simply keeps inheriting the base `:root` declaration for that
 * same element) — repeating an identical value in four places would be
 * pure duplication with no behavioral effect. Only tokens whose *value*
 * actually differs between light and dark are expected to appear in every
 * theme block.
 */
const STRUCTURAL_TOKENS = new Set([
  '--aidex-font-sans',
  '--aidex-font-mono',
  '--aidex-font-size-sm',
  '--aidex-font-size-base',
  '--aidex-font-size-lg',
  '--aidex-line-height-base',
  '--aidex-space-1',
  '--aidex-space-2',
  '--aidex-space-3',
  '--aidex-space-4',
  '--aidex-space-5',
  '--aidex-space-6',
  '--aidex-radius-sm',
  '--aidex-radius-md',
  '--aidex-radius-lg',
  '--aidex-border-width',
  '--aidex-icon-size',
  '--aidex-control-height-sm',
  '--aidex-control-height-md',
  '--aidex-shadow-sm',
  '--aidex-shadow-md',
  '--aidex-shadow-lg',
  '--aidex-scrim',
]);

const COLOR_TOKENS = ADMIN_THEME_TOKENS.filter((t) => !STRUCTURAL_TOKENS.has(t));

describe('@aidex/admin-theme package manifest', () => {
  it('exports ./tokens.css pointing at the built CSS asset', () => {
    expect(packageJson.exports?.['./tokens.css']).toBe('./dist/tokens.css');
  });

  it('lists dist in files, so the CSS asset is included when published', () => {
    expect(packageJson.files).toContain('dist');
  });

  it('has zero runtime dependencies', () => {
    expect(packageJson.dependencies ?? {}).toEqual({});
  });

  it('has no framework peerDependency (React/Angular/Vue)', () => {
    const peers = Object.keys(packageJson.peerDependencies ?? {});
    expect(peers).toEqual([]);
  });
});

describe('tokens.css — theme selector structure', () => {
  it('defines a bare :root block (light, the default)', () => {
    expect(css).toContain(':root {');
  });

  it('defines the system-dark media query, guarded against an explicit light override', () => {
    expect(css).toContain('@media (prefers-color-scheme: dark)');
    expect(css).toContain(":root:not([data-theme='light'])");
  });

  it('the guarded selector is nested directly inside the media query body, not merely present elsewhere in the file', () => {
    const body = ruleBody('@media (prefers-color-scheme: dark) {').trimStart();
    expect(body.startsWith(":root:not([data-theme='light'])")).toBe(true);
  });

  it('defines an explicit dark override selector', () => {
    expect(css).toContain(":root[data-theme='dark']");
  });

  it('defines an explicit light override selector', () => {
    expect(css).toContain(":root[data-theme='light']");
  });
});

describe('tokens.css — color/semantic token coverage (theme-dependent)', () => {
  it('COLOR_TOKENS is non-empty', () => {
    expect(COLOR_TOKENS.length).toBeGreaterThan(15);
  });

  it.each(COLOR_TOKENS)('%s is defined in the base :root (light) block', (token) => {
    const body = ruleBody(':root {');
    expect(body).toContain(`${token}:`);
  });

  it.each(COLOR_TOKENS)('%s is defined in the system-dark block', (token) => {
    const body = ruleBody(":root:not([data-theme='light']) {");
    expect(body).toContain(`${token}:`);
  });

  it.each(COLOR_TOKENS)('%s is defined in the explicit dark override block', (token) => {
    const body = ruleBody(":root[data-theme='dark'] {");
    expect(body).toContain(`${token}:`);
  });

  it.each(COLOR_TOKENS)('%s is defined in the explicit light override block', (token) => {
    const body = ruleBody(":root[data-theme='light'] {");
    expect(body).toContain(`${token}:`);
  });

  it('no color token is accidentally defined in only one theme (light/dark parity)', () => {
    const lightBody = ruleBody(':root {');
    const darkBody = ruleBody(":root:not([data-theme='light']) {");

    const lightOnly = COLOR_TOKENS.filter((t) => lightBody.includes(`${t}:`) && !darkBody.includes(`${t}:`));
    const darkOnly = COLOR_TOKENS.filter((t) => !lightBody.includes(`${t}:`) && darkBody.includes(`${t}:`));

    expect(lightOnly).toEqual([]);
    expect(darkOnly).toEqual([]);
  });

  it('every color token actually differs between light and dark (not a copy-paste no-op)', () => {
    const lightBody = ruleBody(':root {');
    const darkBody = ruleBody(":root:not([data-theme='light']) {");

    function valueFor(body: string, token: string): string {
      const match = new RegExp(`${token}:\\s*([^;]+);`).exec(body);
      if (!match) throw new Error(`no value found for ${token}`);
      return match[1].trim();
    }

    const unchanged = COLOR_TOKENS.filter((t) => valueFor(lightBody, t) === valueFor(darkBody, t));
    expect(unchanged).toEqual([]);
  });
});

describe('tokens.css — structural token coverage (theme-independent)', () => {
  it.each([...STRUCTURAL_TOKENS])('%s is defined exactly once, in the base :root block only', (token) => {
    const lightBody = ruleBody(':root {');
    const darkMediaBody = ruleBody(":root:not([data-theme='light']) {");
    const darkOverrideBody = ruleBody(":root[data-theme='dark'] {");
    const lightOverrideBody = ruleBody(":root[data-theme='light'] {");

    expect(lightBody).toContain(`${token}:`);
    expect(darkMediaBody).not.toContain(`${token}:`);
    expect(darkOverrideBody).not.toContain(`${token}:`);
    expect(lightOverrideBody).not.toContain(`${token}:`);
  });
});

describe('tokens.css — naming discipline', () => {
  it('every token name follows the --aidex- namespace convention', () => {
    for (const token of ADMIN_THEME_TOKENS) {
      expect(token).toMatch(/^--aidex-[a-z0-9-]+$/);
    }
  });

  it('no token name encodes a component name (surface/text/border/semantic vocabulary only)', () => {
    const componentLike = /card|table|button|badge|modal|dialog|tab|nav|sidebar|chart|routing|execution|guardrail/i;
    for (const token of ADMIN_THEME_TOKENS) {
      expect(token).not.toMatch(componentLike);
    }
  });
});

describe('tokens.css — semantic categories required by this milestone', () => {
  const required = [
    '--aidex-surface',
    '--aidex-text',
    '--aidex-border',
    '--aidex-accent',
    '--aidex-success',
    '--aidex-warning',
    '--aidex-danger',
    '--aidex-info',
    '--aidex-focus-ring',
  ];

  it.each(required)('%s exists as a required semantic token', (token) => {
    expect(ADMIN_THEME_TOKENS).toContain(token);
  });
});

/**
 * Row 14P evaluated whether the type scale needed a fourth font-size
 * token (something around 18-20px, between --aidex-font-size-lg's 16px
 * and the *computed* 32px metric-value size) and concluded no: nothing
 * in the shipped UI actually needs an intermediate size — h1/h2/h3 are
 * already clearly differentiated by a combination of size, weight, and
 * DOM position (a section's own top heading vs. a nested subsection),
 * and the entire design brief is "restrained"/"minimal," which a fourth
 * size step would work against rather than for. This test pins the
 * scale at exactly three sizes so a future addition is a deliberate,
 * reviewed decision rather than an accidental one.
 */
describe('tokens.css — typography scale (Row 14P evaluation)', () => {
  it('has exactly three font-size tokens — sm/base/lg — the scale was evaluated and found adequate, not expanded', () => {
    const fontSizeTokens = ADMIN_THEME_TOKENS.filter((token) => token.startsWith('--aidex-font-size-'));
    expect(fontSizeTokens).toEqual(['--aidex-font-size-sm', '--aidex-font-size-base', '--aidex-font-size-lg']);
  });
});
