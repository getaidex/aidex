import type { AdminSnapshot } from '@aidex/admin';
import { AidexElement } from '../AidexElement.js';
import { el, styleSheet } from '../dom.js';
import { icon } from '../icons.js';
import type { IconName } from '../icons.js';
import { AidexOverviewElement } from './AidexOverviewElement.js';
import { AidexRecentExecutionsElement } from './AidexRecentExecutionsElement.js';
import { AidexExecutionInspectorElement } from './AidexExecutionInspectorElement.js';
import { AidexRoutingActivityElement } from './AidexRoutingActivityElement.js';
import { AidexGuardrailActivityElement } from './AidexGuardrailActivityElement.js';
import { AidexConnectionsGridElement } from './AidexConnectionsGridElement.js';
import { AidexProvidersGridElement } from './AidexProvidersGridElement.js';
import { AidexAIControlPanelElement } from './AidexAIControlPanelElement.js';
import { AidexObservabilityPanelElement } from './AidexObservabilityPanelElement.js';

export type ControlCenterSection =
  | 'overview'
  | 'executions'
  | 'routing'
  | 'guardrails'
  | 'connections'
  | 'providers'
  | 'ai-control'
  | 'observability';

interface NavItem {
  readonly section: ControlCenterSection;
  readonly label: string;
  readonly icon: IconName;
}
interface NavGroup {
  readonly label: string | null;
  readonly items: readonly NavItem[];
}

/** The product's navigation information architecture. Grouping/labels chosen to match existing admin-elements terminology (Connections/Providers/AI Control/Observability already name real elements). */
const NAV_GROUPS: readonly NavGroup[] = [
  { label: null, items: [{ section: 'overview', label: 'Overview', icon: 'layout-dashboard' }] },
  {
    label: 'Operations',
    items: [
      { section: 'executions', label: 'Executions', icon: 'activity' },
      { section: 'routing', label: 'Routing', icon: 'route' },
      { section: 'guardrails', label: 'Guardrails', icon: 'shield' },
    ],
  },
  {
    label: 'Configuration',
    items: [
      { section: 'connections', label: 'Connections', icon: 'plug' },
      { section: 'providers', label: 'Providers', icon: 'server' },
      { section: 'ai-control', label: 'AI Control', icon: 'sliders-horizontal' },
    ],
  },
  { label: 'Observability', items: [{ section: 'observability', label: 'Observability', icon: 'eye' }] },
];

/** Sections with a real, composed content surface. Everything else gets the honest placeholder — never a fabricated dashboard. */
const IMPLEMENTED_SECTIONS: ReadonlySet<ControlCenterSection> = new Set([
  'overview',
  'executions',
  'routing',
  'guardrails',
  'connections',
  'providers',
  'ai-control',
  'observability',
]);

const ALL_ITEMS: readonly NavItem[] = NAV_GROUPS.flatMap((group) => group.items);

function labelFor(section: ControlCenterSection): string {
  return ALL_ITEMS.find((item) => item.section === section)?.label ?? section;
}

const EXTRA_STYLE = `
  .aidex-shell { display: flex; flex-direction: column; min-height: 100%; }
  .aidex-shell-topbar {
    display: flex;
    align-items: center;
    gap: var(--aidex-space-3, 12px);
    padding: var(--aidex-space-3, 12px) var(--aidex-space-4, 16px);
    border-bottom: var(--aidex-border-width, 1px) solid var(--aidex-border, #e2e4e9);
  }
  .aidex-shell-topbar p, .aidex-shell-topbar h1 { margin: 0; }
  .aidex-shell-topbar-section {
    font-weight: 500;
    color: var(--aidex-text, #16181d);
  }
  .aidex-shell-body {
    display: flex;
    flex: 1;
    min-height: 0;
    position: relative;
  }
  .aidex-shell-sidebar {
    width: 220px;
    flex: none;
    padding: var(--aidex-space-4, 16px) var(--aidex-space-3, 12px);
    border-right: var(--aidex-border-width, 1px) solid var(--aidex-border, #e2e4e9);
    display: flex;
    flex-direction: column;
    gap: var(--aidex-space-1, 4px);
  }
  .aidex-shell-nav-group-label {
    margin: var(--aidex-space-4, 16px) 0 var(--aidex-space-1, 4px);
    padding: 0 var(--aidex-space-3, 12px);
  }
  .aidex-shell-nav-group-label:first-child { margin-top: 0; }
  /* border-left reserves the accent-bar's 3px on every row (not just the
     active one) so the active state never shifts sibling rows sideways. */
  .aidex-shell-nav-item {
    display: flex;
    align-items: center;
    gap: var(--aidex-space-2, 8px);
    /* No fallback on this one — @aidex/admin-theme's tokens.css is a
       documented, required global import for any consumer of this package
       (see this package's README), not merely a graceful-degradation
       convenience. */
    min-height: var(--aidex-control-height-md);
    width: 100%;
    text-align: left;
    margin: 0;
    padding: var(--aidex-space-2, 8px) var(--aidex-space-3, 12px);
    border: none;
    border-left: 3px solid transparent;
    border-radius: 0 var(--aidex-radius-sm, 4px) var(--aidex-radius-sm, 4px) 0;
    background: transparent;
    color: var(--aidex-text-secondary, #4b515c);
    font: inherit;
    cursor: pointer;
    transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
  }
  .aidex-shell-nav-item svg {
    flex: none;
    color: var(--aidex-text-muted, #7a828e);
  }
  .aidex-shell-nav-item[aria-current='page'] svg {
    color: var(--aidex-accent, #4f46e5);
  }
  .aidex-shell-nav-item:hover {
    background: var(--aidex-surface-muted, #f1f2f5);
    color: var(--aidex-text, #16181d);
  }
  /* The active item gets the same accent used for [data-status='info'] and
     button[data-variant='primary'] elsewhere — the one place in the shell
     an accent color is used, deliberately reserved for "you are here". */
  .aidex-shell-nav-item[aria-current='page'] {
    background: var(--aidex-accent-subtle, #eef0fd);
    border-left-color: var(--aidex-accent, #4f46e5);
    color: var(--aidex-accent, #4f46e5);
    font-weight: 600;
  }
  /* container-name/container-type (Row 14O): the actual, already-sidebar-
     narrowed available width for anything rendered inside this shell —
     baseStyle's .aidex-metric-grid queries this by name so its 4/2/1
     column count reflects real available space instead of raw viewport
     width, which the persistent sidebar makes an unreliable proxy for it
     (see baseStyle's own comment on the resulting 900-1180px squeeze this
     fixes). Container queries traverse the flat tree, crossing shadow
     boundaries the same way inherited --aidex-* custom properties already
     do, so no plumbing is needed beyond this one declaration. */
  .aidex-shell-content {
    flex: 1;
    min-width: 0;
    max-width: 1280px;
    margin: 0 auto;
    padding: var(--aidex-space-5, 24px);
    overflow-x: auto;
    container-type: inline-size;
    container-name: aidex-content;
  }
  .aidex-shell-placeholder {
    padding: var(--aidex-space-5, 24px);
    text-align: center;
    color: var(--aidex-text-muted, #7a828e);
    background: var(--aidex-surface-muted, #f1f2f5);
    border-radius: var(--aidex-radius-md, 8px);
  }
  .aidex-shell-placeholder p:first-child {
    color: var(--aidex-text-secondary, #4b515c);
    font-weight: 500;
    margin-bottom: var(--aidex-space-1, 4px);
  }
  /* Executions + Execution Inspector, side by side once something is
     selected, stacked on narrow viewports (CSS only — no JS viewport
     detection). */
  .aidex-executions-workspace {
    display: grid;
    grid-template-columns: 1fr;
    gap: var(--aidex-space-4, 16px);
    align-items: start;
  }
  /* An ordinary author rule always beats the UA stylesheet's
     [hidden] { display: none }, regardless of specificity — so without
     this override, setting .hidden = true on the Overview/Executions
     workspace wrapper left it visibly display:grid in a real browser.
     [hidden] combined with the class raises specificity above the bare
     class rule above, so this correctly wins once the element is hidden. */
  .aidex-executions-workspace[hidden] { display: none; }
  @media (min-width: 1024px) {
    .aidex-executions-workspace[data-has-selection='true'] {
      grid-template-columns: minmax(0, 1fr) 380px;
    }
  }
  .aidex-shell-menu-button {
    display: none;
    align-items: center;
    justify-content: center;
    width: 2rem;
    height: 2rem;
    padding: 0;
    background: transparent;
    border: var(--aidex-border-width, 1px) solid var(--aidex-border, #e2e4e9);
    border-radius: var(--aidex-radius-sm, 4px);
  }
  .aidex-shell-hamburger,
  .aidex-shell-hamburger::before,
  .aidex-shell-hamburger::after {
    display: block;
    width: 16px;
    height: 2px;
    background: var(--aidex-text, #16181d);
    position: relative;
  }
  .aidex-shell-hamburger::before,
  .aidex-shell-hamburger::after { content: ''; position: absolute; left: 0; }
  .aidex-shell-hamburger::before { top: -5px; }
  .aidex-shell-hamburger::after { top: 5px; }
  .aidex-shell-backdrop { display: none; }

  @media (max-width: 768px) {
    .aidex-shell-menu-button { display: inline-flex; }
    .aidex-shell-sidebar {
      position: fixed;
      top: 0;
      left: 0;
      bottom: 0;
      width: 240px;
      background: var(--aidex-surface-elevated, #ffffff);
      box-shadow: var(--aidex-shadow-md, 0 4px 12px rgb(0 0 0 / 0.08));
      transform: translateX(-100%);
      transition: transform 0.2s ease;
      z-index: 2;
    }
    .aidex-shell-sidebar[data-open='true'] { transform: translateX(0); }
    .aidex-shell-backdrop[data-open='true'] {
      display: block;
      position: fixed;
      inset: 0;
      background: var(--aidex-scrim, rgb(0 0 0 / 0.3));
      z-index: 1;
    }
  }
`;

let instanceCount = 0;

/**
 * `<aidex-control-center>` — the AI Control Center's application shell: a
 * sidebar exposing the full navigation information architecture, and a
 * content region that composes the already-proven section elements
 * (`<aidex-overview>`, `<aidex-recent-executions>`, `<aidex-routing-activity>`,
 * `<aidex-guardrail-activity>`, `<aidex-connections-grid>`,
 * `<aidex-providers-grid>`, `<aidex-ai-control-panel>`,
 * `<aidex-observability-panel>`) rather than reimplementing any of their
 * markup. Every navigation destination now has a real, implemented
 * surface — the placeholder machinery remains as an honest fallback for
 * any future, not-yet-implemented section.
 *
 * A new, additive composition surface, not a replacement for `<aidex-admin>`
 * (which remains the unchanged, flat "everything at once" dashboard with no
 * navigation) or `<aidex-overview>` (which remains usable standalone,
 * without a shell around it). Uses the same controller the caller already
 * constructed — no second `AdminController`, no separate state store.
 *
 * Navigation is internal UI state only (`activeSection`), not a routing
 * framework — no history/URL changes, no route matching. `activeSection`
 * is a plain settable property (same pattern as `AidexRoutingActivityElement
 * .executionId`); selecting a sidebar item also dispatches a bubbling,
 * composed `aidex-section-change` CustomEvent (`detail: { section }`) for a
 * host that wants to observe or externally control the active section —
 * mirroring `AidexRecentExecutionsElement`'s `aidex-view-routing`/
 * `aidex-view-guardrail` event precedent.
 *
 * The eight section elements (plus `<aidex-execution-inspector>`, nested
 * inside the Executions section) are built once and mounted
 * simultaneously (same "build once, reuse" pattern as
 * `AidexAdminDashboardElement`); switching sections toggles their native
 * `.hidden` property rather than detaching/reattaching them, so each
 * keeps its own live subscription and there's no rebuild flicker when
 * navigating back to a previously visited section.
 *
 * Row 14L/14N: both the Overview and Executions sections wrap their list
 * (`<aidex-overview>` / `<aidex-recent-executions>`) in an identical
 * `.aidex-executions-workspace` wrapper (a two-column split once
 * something is selected, on wide viewports; stacked on narrow ones — CSS
 * only). One `#selectedExecutionId` and one `<aidex-execution-inspector>`
 * instance are shared between them — the inspector is relocated (see
 * `#relocateInspector`) into whichever workspace is currently active
 * rather than duplicated, so "Inspect" behaves identically no matter
 * which section the user started from. Driven entirely by the existing
 * `aidex-inspect-execution`/`aidex-close-inspection` CustomEvents both
 * elements already dispatch — no new store, no router.
 *
 * View-routing/View-guardrail: `<aidex-recent-executions>` (and, inside
 * it, `<aidex-overview>`) still dispatch `aidex-view-routing`/
 * `aidex-view-guardrail` for any independent consumer that wants them —
 * this shell deliberately does not listen for either, since
 * `<aidex-execution-inspector>` already shows the same routing/guardrail
 * detail as part of "Inspect," and wiring a second, redundant control
 * here would mean two affordances for the same data.
 */
export class AidexControlCenterElement extends AidexElement {
  readonly #overview = new AidexOverviewElement();
  readonly #executions = new AidexRecentExecutionsElement();
  readonly #executionInspector = new AidexExecutionInspectorElement();
  readonly #routing = new AidexRoutingActivityElement();
  readonly #guardrails = new AidexGuardrailActivityElement();
  readonly #connections = new AidexConnectionsGridElement();
  readonly #providers = new AidexProvidersGridElement();
  readonly #aiControl = new AidexAIControlPanelElement();
  readonly #observability = new AidexObservabilityPanelElement();
  readonly #sidebarId = `aidex-control-center-sidebar-${++instanceCount}`;

  #active: ControlCenterSection = 'overview';
  #menuOpen = false;
  #built = false;
  #drawerKeydownListener?: (event: KeyboardEvent) => void;
  #selectedExecutionId?: string;

  #sidebarEl?: HTMLElement;
  #backdropEl?: HTMLElement;
  #menuButtonEl?: HTMLButtonElement;
  #placeholderEl?: HTMLElement;
  #placeholderTitleEl?: HTMLElement;
  #currentSectionEl?: HTMLElement;
  #executionsWorkspaceEl?: HTMLElement;
  #overviewWorkspaceEl?: HTMLElement;

  get activeSection(): ControlCenterSection {
    return this.#active;
  }

  set activeSection(value: ControlCenterSection) {
    if (value === this.#active) return;
    this.#active = value;
    if (this.controller) {
      this.render(this.controller.getSnapshot());
    }
    this.dispatchEvent(new CustomEvent('aidex-section-change', { detail: { section: value }, bubbles: true, composed: true }));
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    if (this.#drawerKeydownListener) {
      document.removeEventListener('keydown', this.#drawerKeydownListener);
      this.#drawerKeydownListener = undefined;
    }
    this.#menuOpen = false;
  }

  protected render(_snapshot: AdminSnapshot): void {
    const controller = this.controller;
    if (!controller) {
      this.shadow.replaceChildren();
      this.#built = false;
      return;
    }

    if (!this.#built) {
      this.#buildOnce();
      this.#built = true;
    }

    this.#syncNavState();
    this.#syncContentVisibility();

    for (const child of [
      this.#overview,
      this.#executions,
      this.#executionInspector,
      this.#routing,
      this.#guardrails,
      this.#connections,
      this.#providers,
      this.#aiControl,
      this.#observability,
    ]) {
      if (child.controller !== controller) {
        child.controller = controller;
      }
    }
  }

  #buildOnce(): void {
    const menuButton = el(
      'button',
      {
        className: 'aidex-shell-menu-button',
        attrs: {
          type: 'button',
          'aria-expanded': 'false',
          'aria-controls': this.#sidebarId,
          'aria-label': 'Open navigation menu',
          'data-testid': 'aidex-control-center-menu-button',
        },
      },
      [el('span', { className: 'aidex-shell-hamburger', attrs: { 'aria-hidden': 'true' } })]
    );
    menuButton.addEventListener('click', () => this.#toggleMenu());

    const currentSectionEl = el('span', {
      className: 'aidex-shell-topbar-section aidex-text-muted',
      text: labelFor(this.#active),
      attrs: { 'data-testid': 'aidex-control-center-current-section' },
    });

    const topbar = el('header', { className: 'aidex-shell-topbar' }, [
      menuButton,
      // The shell's one persistent h1 (Row 14N) — present regardless of
      // active section. <aidex-overview>'s own former h1 was demoted to h2
      // so exactly one h1 exists per rendered state.
      el('h1', { className: 'aidex-eyebrow', text: 'AI Control Center' }),
      currentSectionEl,
    ]);

    const navChildren: (Node | string)[] = [];
    for (const group of NAV_GROUPS) {
      if (group.label) {
        navChildren.push(el('p', { className: 'aidex-eyebrow aidex-shell-nav-group-label', text: group.label }));
      }
      for (const item of group.items) {
        const button = el('button', {
          className: 'aidex-shell-nav-item',
          attrs: {
            type: 'button',
            'data-testid': `aidex-control-center-nav-${item.section}`,
            'data-section': item.section,
          },
        });
        button.append(icon(item.icon), document.createTextNode(item.label));
        button.addEventListener('click', () => this.#selectSection(item.section));
        navChildren.push(button);
      }
    }

    const sidebar = el(
      'nav',
      {
        className: 'aidex-shell-sidebar',
        attrs: { id: this.#sidebarId, 'aria-label': 'AI Control Center navigation', 'data-open': 'false' },
      },
      navChildren
    );

    const backdrop = el('div', {
      className: 'aidex-shell-backdrop',
      attrs: { 'data-open': 'false', 'data-testid': 'aidex-control-center-backdrop' },
    });
    backdrop.addEventListener('click', () => this.#closeMenu());

    const placeholderTitle = el('p', { attrs: { 'data-testid': 'aidex-control-center-placeholder-title' } });
    const placeholder = el(
      'div',
      { className: 'aidex-shell-placeholder', attrs: { 'data-testid': 'aidex-control-center-placeholder' } },
      [placeholderTitle, el('p', { text: 'This section is not available yet.' })]
    );
    placeholder.hidden = true;

    this.#routing.hidden = true;
    this.#guardrails.hidden = true;
    this.#connections.hidden = true;
    this.#providers.hidden = true;
    this.#aiControl.hidden = true;
    this.#observability.hidden = true;
    this.#executionInspector.hidden = true;

    // Overview and Executions each get the identical `.aidex-executions-
    // workspace` treatment (Row 14N) — a single execution can be inspected
    // from either entry point, and both wrappers share the exact same
    // selection state (`#selectedExecutionId`) and the one `#executionInspector`
    // instance, relocated (see #relocateInspector) into whichever workspace
    // is currently active rather than duplicated.
    const overviewWorkspace = el(
      'div',
      {
        className: 'aidex-executions-workspace',
        attrs: { 'data-testid': 'aidex-control-center-overview-workspace', 'data-has-selection': 'false' },
      },
      [this.#overview]
    );
    overviewWorkspace.hidden = true;

    const executionsWorkspace = el(
      'div',
      {
        className: 'aidex-executions-workspace',
        attrs: { 'data-testid': 'aidex-control-center-executions-workspace', 'data-has-selection': 'false' },
      },
      [this.#executions]
    );
    executionsWorkspace.hidden = true;

    const content = el(
      'main',
      { className: 'aidex-shell-content', attrs: { 'data-testid': 'aidex-control-center-content' } },
      [
        overviewWorkspace,
        executionsWorkspace,
        this.#routing,
        this.#guardrails,
        this.#connections,
        this.#providers,
        this.#aiControl,
        this.#observability,
        placeholder,
      ]
    );
    // A single pair of listeners on `content` catches `aidex-inspect-execution`/
    // `aidex-close-inspection` bubbling (composed:true) from either
    // <aidex-overview>'s or <aidex-recent-executions>' embedded Inspect
    // button — both dispatch the identical event, already established by
    // Row 14L; nothing new to add on the dispatching side.
    content.addEventListener('aidex-inspect-execution', (event) => {
      const { executionId } = (event as CustomEvent<{ executionId: string }>).detail;
      this.#selectedExecutionId = this.#selectedExecutionId === executionId ? undefined : executionId;
      this.#syncSelection();
    });
    content.addEventListener('aidex-close-inspection', () => {
      this.#selectedExecutionId = undefined;
      this.#syncSelection();
    });
    // Row 14Q: Routing/Guardrails' own action. A deliberately different
    // event from aidex-inspect-execution (see AidexRoutingActivityElement's
    // own doc comment for why) — this one always sets the selection (never
    // toggles) and switches the active section to Executions, reusing
    // #selectSection, the exact same section-switching mechanism every
    // sidebar nav click already goes through, landing the user on the
    // existing Executions inspection workspace with the real execution
    // that initiated the action already selected.
    content.addEventListener('aidex-navigate-to-execution', (event) => {
      const { executionId } = (event as CustomEvent<{ executionId: string }>).detail;
      this.#selectedExecutionId = executionId;
      this.activeSection = 'executions';
      this.#syncSelection();
    });

    const body = el('div', { className: 'aidex-shell-body' }, [sidebar, backdrop, content]);

    this.shadow.replaceChildren(styleSheet(EXTRA_STYLE), el('div', { className: 'aidex-shell' }, [topbar, body]));

    this.#sidebarEl = sidebar;
    this.#backdropEl = backdrop;
    this.#menuButtonEl = menuButton;
    this.#placeholderEl = placeholder;
    this.#placeholderTitleEl = placeholderTitle;
    this.#currentSectionEl = currentSectionEl;
    this.#executionsWorkspaceEl = executionsWorkspace;
    this.#overviewWorkspaceEl = overviewWorkspace;
  }

  /** Keeps `#overview`/`#executions`/`#executionInspector` and both workspaces' `data-has-selection` attribute (which drives the responsive split via CSS) in sync with `#selectedExecutionId`. */
  #syncSelection(): void {
    this.#overview.selectedExecutionId = this.#selectedExecutionId;
    this.#executions.selectedExecutionId = this.#selectedExecutionId;
    this.#executionInspector.executionId = this.#selectedExecutionId;
    this.#executionInspector.hidden = this.#selectedExecutionId === undefined;
    const hasSelection = String(this.#selectedExecutionId !== undefined);
    this.#overviewWorkspaceEl?.setAttribute('data-has-selection', hasSelection);
    this.#executionsWorkspaceEl?.setAttribute('data-has-selection', hasSelection);
    this.#relocateInspector();
  }

  /** The one `#executionInspector` instance lives in whichever workspace (Overview's or Executions') is currently active — `appendChild` on an already-connected node just moves it, it does not tear down/recreate its subscription. */
  #relocateInspector(): void {
    const target =
      this.#active === 'overview' ? this.#overviewWorkspaceEl : this.#active === 'executions' ? this.#executionsWorkspaceEl : undefined;
    if (target && this.#executionInspector.parentElement !== target) {
      target.append(this.#executionInspector);
    }
  }

  #syncNavState(): void {
    if (!this.#sidebarEl) return;
    const buttons = this.#sidebarEl.querySelectorAll<HTMLButtonElement>('.aidex-shell-nav-item');
    buttons.forEach((button) => {
      if (button.dataset.section === this.#active) {
        button.setAttribute('aria-current', 'page');
      } else {
        button.removeAttribute('aria-current');
      }
    });
    if (this.#currentSectionEl) {
      this.#currentSectionEl.textContent = labelFor(this.#active);
    }
  }

  #syncContentVisibility(): void {
    if (this.#overviewWorkspaceEl) {
      this.#overviewWorkspaceEl.hidden = this.#active !== 'overview';
    }
    if (this.#executionsWorkspaceEl) {
      this.#executionsWorkspaceEl.hidden = this.#active !== 'executions';
    }
    this.#routing.hidden = this.#active !== 'routing';
    this.#guardrails.hidden = this.#active !== 'guardrails';
    this.#connections.hidden = this.#active !== 'connections';
    this.#providers.hidden = this.#active !== 'providers';
    this.#aiControl.hidden = this.#active !== 'ai-control';
    this.#observability.hidden = this.#active !== 'observability';
    this.#relocateInspector();

    const implemented = IMPLEMENTED_SECTIONS.has(this.#active);
    if (this.#placeholderEl) {
      this.#placeholderEl.hidden = implemented;
    }
    if (!implemented && this.#placeholderTitleEl) {
      this.#placeholderTitleEl.textContent = labelFor(this.#active);
    }
  }

  #selectSection(section: ControlCenterSection): void {
    this.activeSection = section;
    this.#closeMenu();
  }

  #toggleMenu(): void {
    if (this.#menuOpen) {
      this.#closeMenu();
    } else {
      this.#openMenu();
    }
  }

  #openMenu(): void {
    this.#menuOpen = true;
    this.#sidebarEl?.setAttribute('data-open', 'true');
    this.#backdropEl?.setAttribute('data-open', 'true');
    this.#menuButtonEl?.setAttribute('aria-expanded', 'true');
    this.#menuButtonEl?.setAttribute('aria-label', 'Close navigation menu');
    // Escape closes the drawer (and returns focus to the trigger, via
    // #closeMenu). Tab/Shift+Tab are contained to the drawer's own nav
    // buttons while it's open — a minimal local focus trap (wrap-around
    // at the first/last focusable item), not a third-party dependency.
    this.#drawerKeydownListener = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        this.#closeMenu();
        return;
      }
      if (event.key === 'Tab') {
        this.#trapDrawerTab(event);
      }
    };
    document.addEventListener('keydown', this.#drawerKeydownListener);
    this.#sidebarEl?.querySelector<HTMLButtonElement>('.aidex-shell-nav-item')?.focus();
  }

  #trapDrawerTab(event: KeyboardEvent): void {
    const nav = this.#sidebarEl;
    if (!nav) return;
    const focusable = Array.from(nav.querySelectorAll<HTMLButtonElement>('.aidex-shell-nav-item'));
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    // `document.activeElement` retargets to the shadow HOST while focus is
    // inside an open shadow root — `this.shadow.activeElement` is the
    // actually-focused descendant within it.
    if (event.shiftKey && this.shadow.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && this.shadow.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  #closeMenu(): void {
    if (!this.#menuOpen) return;
    this.#menuOpen = false;
    this.#sidebarEl?.setAttribute('data-open', 'false');
    this.#backdropEl?.setAttribute('data-open', 'false');
    this.#menuButtonEl?.setAttribute('aria-expanded', 'false');
    this.#menuButtonEl?.setAttribute('aria-label', 'Open navigation menu');
    if (this.#drawerKeydownListener) {
      document.removeEventListener('keydown', this.#drawerKeydownListener);
      this.#drawerKeydownListener = undefined;
    }
    if (this.isConnected) {
      this.#menuButtonEl?.focus();
    }
  }
}

if (!customElements.get('aidex-control-center')) {
  customElements.define('aidex-control-center', AidexControlCenterElement);
}
