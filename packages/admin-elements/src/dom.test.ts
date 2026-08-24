// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { baseStyle } from './dom.js';

/**
 * jsdom does not resolve real CSS cascade/specificity, so it cannot
 * observe this bug directly: `:host { display: block; ... }` is an
 * ordinary author rule, and an ordinary author rule always beats the UA
 * stylesheet's `[hidden] { display: none }` — regardless of specificity.
 * Every `aidex-*` leaf element (Routing, Guardrails, Connections,
 * Providers, AI Control, Observability, Execution Inspector, ...)
 * injects `baseStyle` into its own shadow root, so without an explicit
 * `:host([hidden])` override, setting `.hidden = true` on any of these
 * elements from `<aidex-control-center>` left them visibly `display:
 * block` in a real browser (confirmed via Playwright/Chromium) even
 * though `.hidden` read back as `true`. This is a style-text assertion,
 * not a rendered-layout assertion, because jsdom cannot make the
 * stronger claim — see AidexControlCenterElement.test.ts's own
 * `.aidex-executions-workspace[hidden]` test for the same pattern
 * applied to a plain-div wrapper (a structurally different fix — that
 * one is not a :host rule and is not superseded by this one).
 */
describe('baseStyle — visibility contract', () => {
  it('every aidex-* leaf element actually collapses when hidden — :host([hidden]) overrides the base :host { display: block }, not merely the DOM property', () => {
    expect(baseStyle).toContain(':host([hidden]) { display: none; }');
  });
});
