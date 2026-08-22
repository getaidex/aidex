// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { ADMIN_THEME_TOKENS } from '@aidex/admin-theme';
import { AdminController } from '@aidex/admin';
import { ConnectionManager } from '@aidex/connections';
import { InMemoryAIFeatureControl } from '@aidex/ai-control';
import { baseStyle, styleSheet } from './dom.js';
import { AidexAdminDashboardElement } from './elements/AidexAdminDashboardElement.js';

/** Every `var(--aidex-...)` reference actually used in baseStyle, deduped. */
function referencedTokens(): string[] {
  const matches = [...baseStyle.matchAll(/var\((--aidex-[a-z0-9-]+)/g)].map((m) => m[1]);
  return [...new Set(matches)];
}

function makeController(): AdminController {
  return new AdminController({
    connectionManager: new ConnectionManager(),
    aiControl: new InMemoryAIFeatureControl(),
  });
}

describe('baseStyle — token contract (Row 14E.1)', () => {
  it('references only real tokens published by @aidex/admin-theme (no typos/invented names)', () => {
    const unknown = referencedTokens().filter((t) => !(ADMIN_THEME_TOKENS as readonly string[]).includes(t));
    expect(unknown).toEqual([]);
  });

  it('references a meaningful number of distinct tokens, not just one or two', () => {
    expect(referencedTokens().length).toBeGreaterThan(15);
  });

  it('every var(--aidex-...) reference has an explicit literal fallback value', () => {
    // Matches `var(--aidex-x` NOT immediately followed by `)` (i.e. no
    // second argument) — every real usage in this file supplies one.
    const noFallback = /var\(--aidex-[a-z0-9-]+\s*\)/.exec(baseStyle);
    expect(noFallback).toBeNull();
  });

  it('never declares a bare hex/rgb color outside of a var() fallback position', () => {
    // Strip every var(--aidex-x, <fallback>) call entirely (fallback
    // colors are expected and fine), then check what's left for a raw
    // color literal — that would mean a rule bypassing the token system.
    const withoutVarCalls = baseStyle.replace(/var\([^)]*\)/g, '');
    expect(withoutVarCalls).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(withoutVarCalls).not.toMatch(/rgba?\(/i);
  });

  it('defines :focus-visible styling', () => {
    expect(baseStyle).toContain(':focus-visible');
    expect(baseStyle).toContain('var(--aidex-focus-ring');
  });

  it('defines semantic [data-status] badges for success/warning/danger/info/neutral', () => {
    for (const state of ['success', 'warning', 'danger', 'info', 'neutral']) {
      expect(baseStyle).toContain(`[data-status='${state}']`);
    }
  });

  it("preserves the existing [data-health] attribute contract, now token-backed", () => {
    expect(baseStyle).toContain("[data-health='ok']");
    expect(baseStyle).toContain("[data-health='ai-disabled']");
    expect(baseStyle).toContain('var(--aidex-success');
    expect(baseStyle).toContain('var(--aidex-warning');
  });

  it('defines a table overflow wrapper primitive', () => {
    expect(baseStyle).toContain('.aidex-table-wrapper');
    expect(baseStyle).toContain('overflow-x: auto');
  });

  it('defines opt-in surface primitives without applying them to :host directly', () => {
    expect(baseStyle).toContain('.aidex-surface-elevated');
    expect(baseStyle).not.toMatch(/:host\s*\{[^}]*box-shadow/);
  });

  it(':host styling stays typography/color only (no forced padding/border, so a badge-shaped element like <aidex-health> is not broken)', () => {
    const hostMatch = /:host\s*\{([^}]*)\}/.exec(baseStyle);
    expect(hostMatch).not.toBeNull();
    const hostBody = hostMatch?.[1] ?? '';
    expect(hostBody).not.toMatch(/(^|\s)padding(-\w+)?\s*:/);
    // box-sizing: border-box is a reset property, not a visual border — a
    // real `border:`/`border-*:` declaration is what would break a
    // badge-shaped element.
    expect(hostBody).not.toMatch(/(^|\s)border(-\w+)?\s*:/);
    expect(hostBody).not.toMatch(/(^|\s)box-shadow\s*:/);
  });
});

describe('baseStyle — responsive grids (Row 14O)', () => {
  it('defines the base .aidex-metric-grid rule (display:grid) exactly once, shared by every component that used to carry its own copy', () => {
    expect(baseStyle.match(/\.aidex-metric-grid \{\s*display: grid;/g)?.length).toBe(1);
  });

  it('.aidex-metric-grid keeps the existing 4/2/1 discrete column states via viewport media queries, for standalone usage outside <aidex-control-center>', () => {
    expect(baseStyle).toMatch(/@media \(max-width: 900px\)\s*\{\s*\.aidex-metric-grid \{ grid-template-columns: repeat\(2, 1fr\); \}/);
    expect(baseStyle).toMatch(/@media \(max-width: 480px\)\s*\{\s*\.aidex-metric-grid \{ grid-template-columns: 1fr; \}/);
  });

  it('.aidex-metric-grid additionally responds to the shell\'s actual content width via a named @container query, ordered after the viewport media queries', () => {
    const mediaIndex = baseStyle.indexOf('@media (max-width: 480px)');
    const containerIndex = baseStyle.indexOf('@container aidex-content');
    expect(containerIndex).toBeGreaterThan(-1);
    expect(containerIndex).toBeGreaterThan(mediaIndex);
    expect(baseStyle).toMatch(/@container aidex-content \(max-width: 927px\)\s*\{\s*\.aidex-metric-grid \{ grid-template-columns: repeat\(2, 1fr\); \}/);
    expect(baseStyle).toMatch(/@container aidex-content \(max-width: 455px\)\s*\{\s*\.aidex-metric-grid \{ grid-template-columns: 1fr; \}/);
  });

  it('.aidex-card-grid relies solely on auto-fill/minmax — no breakpoint of any kind needed, since it already recomputes its own column count from its own rendered width', () => {
    expect(baseStyle).toContain('grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));');
    const cardGridBlock = /\.aidex-card-grid\s*\{[^}]*\}/.exec(baseStyle)?.[0] ?? '';
    expect(cardGridBlock).not.toContain('@media');
    expect(cardGridBlock).not.toContain('@container');
  });

  it('never applies a media or container query to .aidex-card-grid anywhere in baseStyle', () => {
    expect(baseStyle).not.toMatch(/@media[^{]*\{\s*\.aidex-card-grid/);
    expect(baseStyle).not.toMatch(/@container[^{]*\{\s*\.aidex-card-grid/);
  });
});

describe('styleSheet() — structural content (jsdom cannot resolve inherited custom properties, see below)', () => {
  it('returns a <style> element whose textContent is exactly baseStyle', () => {
    const style = styleSheet();
    expect(style.tagName).toBe('STYLE');
    expect(style.textContent).toBe(baseStyle);
  });

  it(
    'jsdom does not resolve var() inheritance through Shadow DOM (empirically verified — getComputedStyle ' +
      'ignores an inherited custom property entirely), so correctness here is verified structurally: every ' +
      'level of a nested dashboard gets its own <style> element carrying the token references, not by ' +
      'asserting a computed color value jsdom cannot actually produce',
    () => {
      const dashboard = new AidexAdminDashboardElement();
      document.body.append(dashboard);
      dashboard.controller = makeController();

      const dashboardStyle = dashboard.shadowRoot?.querySelector('style');
      expect(dashboardStyle?.textContent).toContain('var(--aidex-');

      const childHealthElement = dashboard.shadowRoot?.querySelector('aidex-health');
      const childStyle = childHealthElement?.shadowRoot?.querySelector('style');
      expect(childStyle?.textContent).toContain('var(--aidex-');
      expect(childStyle?.textContent).toBe(baseStyle);

      dashboard.remove();
    }
  );
});
