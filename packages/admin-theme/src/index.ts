/**
 * @aidex/admin-theme — shared design tokens for the future AI Control
 * Center UI (see tokens.css, this package's actual deliverable). CSS-first
 * by design: this module exists only because a consumer that needs to
 * read/set a token programmatically (e.g. `element.style.setProperty(name,
 * value)`, or building a `var(${name})` string) would otherwise have to
 * hardcode the token-name spelling itself. There is no runtime theme
 * manager here — no `setTheme()`/`getTheme()`, no media-query listener, no
 * localStorage. Choosing/persisting a theme (light/dark/system) is an
 * application-level concern for a later milestone; this package only
 * supplies the CSS custom properties the `data-theme` attribute selects
 * between (see tokens.css's own doc comment for the three-state model).
 */

/**
 * Every `--aidex-*` custom property tokens.css defines, kept in sync with
 * that file by this package's own tests (a parity check, not a duplicate
 * source of truth to trust blindly). Order matches tokens.css's own
 * category grouping.
 */
export const ADMIN_THEME_TOKENS = [
  // Surfaces
  '--aidex-surface',
  '--aidex-surface-elevated',
  '--aidex-surface-muted',
  '--aidex-surface-input',
  // Text
  '--aidex-text',
  '--aidex-text-secondary',
  '--aidex-text-muted',
  '--aidex-text-inverse',
  // Borders
  '--aidex-border',
  '--aidex-border-subtle',
  '--aidex-border-strong',
  // Brand / accent
  '--aidex-accent',
  '--aidex-accent-hover',
  '--aidex-accent-subtle',
  // Semantic states
  '--aidex-success',
  '--aidex-success-subtle',
  '--aidex-warning',
  '--aidex-warning-subtle',
  '--aidex-danger',
  '--aidex-danger-subtle',
  '--aidex-info',
  '--aidex-info-subtle',
  // Focus
  '--aidex-focus-ring',
  // Operational status
  '--aidex-neutral',
  '--aidex-active',
  // Typography
  '--aidex-font-sans',
  '--aidex-font-mono',
  '--aidex-font-size-sm',
  '--aidex-font-size-base',
  '--aidex-font-size-lg',
  '--aidex-line-height-base',
  // Spacing
  '--aidex-space-1',
  '--aidex-space-2',
  '--aidex-space-3',
  '--aidex-space-4',
  '--aidex-space-5',
  '--aidex-space-6',
  // Radius / border width
  '--aidex-radius-sm',
  '--aidex-radius-md',
  '--aidex-radius-lg',
  '--aidex-border-width',
  // Icons & controls
  '--aidex-icon-size',
  '--aidex-control-height-sm',
  '--aidex-control-height-md',
  // Elevation
  '--aidex-shadow-sm',
  '--aidex-shadow-md',
  '--aidex-shadow-lg',
  // Overlay
  '--aidex-scrim',
] as const;

export type AdminThemeToken = (typeof ADMIN_THEME_TOKENS)[number];
