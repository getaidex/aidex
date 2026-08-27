import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { AdminController } from '@aidex/admin';
import { Overview } from './Overview.js';
import { RecentExecutions } from './RecentExecutions.js';
import { ExecutionInspector } from './ExecutionInspector.js';
import { RoutingDetail } from './RoutingDetail.js';
import { GuardrailActivity } from './GuardrailActivity.js';
import { ConnectionsGrid } from './ConnectionsGrid.js';
import { ProvidersGrid } from './ProvidersGrid.js';
import { AIControlPanel } from './AIControlPanel.js';
import { ObservabilityPanel } from './ObservabilityPanel.js';
import { Icon } from '../icons.js';
import type { IconName } from '../icons.js';

export type ControlCenterSection =
  | 'overview'
  | 'executions'
  | 'routing'
  | 'guardrails'
  | 'connections'
  | 'providers'
  | 'ai-control'
  | 'observability';

export interface ControlCenterProps {
  controller: AdminController;
  className?: string;
  /** Controlled active section. Omit to let ControlCenter manage its own state (uncontrolled, starting at `defaultActiveSection`). */
  activeSection?: ControlCenterSection;
  /** Initial section for uncontrolled usage. Ignored when `activeSection` is supplied. Defaults to 'overview'. */
  defaultActiveSection?: ControlCenterSection;
  /** Fired whenever the user navigates, whether controlled or uncontrolled. */
  onSectionChange?: (section: ControlCenterSection) => void;
}

interface NavItem {
  readonly section: ControlCenterSection;
  readonly label: string;
  readonly icon: IconName;
}
interface NavGroup {
  readonly label: string | null;
  readonly items: readonly NavItem[];
}

/** Same navigation information architecture as `@aidex/admin-elements`' `<aidex-control-center>` — kept in sync deliberately, not shared, since these are independent framework packages by this repo's own architecture. */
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

const ALL_ITEMS: readonly NavItem[] = NAV_GROUPS.flatMap((group) => group.items);

function labelFor(section: ControlCenterSection): string {
  return ALL_ITEMS.find((item) => item.section === section)?.label ?? section;
}

/**
 * Wraps whichever list (`Overview` or `RecentExecutions`) with the shared
 * `.aidex-executions-workspace` two-column layout and the `ExecutionInspector`
 * itself — reused identically by both the Overview and Executions sections
 * so "Inspect" behaves the same way regardless of which screen the user
 * started from. `selectedExecutionId` is a single piece of state owned by
 * `ControlCenter` (see below), not duplicated per section.
 */
function ExecutionsWorkspace({
  controller,
  selectedExecutionId,
  onCloseInspection,
  children,
}: {
  controller: AdminController;
  selectedExecutionId: string | undefined;
  onCloseInspection: () => void;
  children: ReactNode;
}) {
  return (
    <div className="aidex-executions-workspace" data-has-selection={selectedExecutionId !== undefined}>
      {children}
      {selectedExecutionId !== undefined && (
        <ExecutionInspector controller={controller} executionId={selectedExecutionId} onClose={onCloseInspection} />
      )}
    </div>
  );
}

function SectionContent({
  section,
  controller,
  selectedExecutionId,
  onInspectExecution,
  onCloseInspection,
  onNavigateToExecution,
}: {
  section: ControlCenterSection;
  controller: AdminController;
  selectedExecutionId: string | undefined;
  onInspectExecution: (executionId: string) => void;
  onCloseInspection: () => void;
  /** Routing/Guardrails' own action (Row 14Q): always selects the execution AND switches the active section to Executions — distinct from `onInspectExecution`'s toggle-in-place behavior, since Routing/Guardrails have no inline inspector of their own. */
  onNavigateToExecution: (executionId: string) => void;
}) {
  switch (section) {
    case 'overview':
      return (
        <ExecutionsWorkspace controller={controller} selectedExecutionId={selectedExecutionId} onCloseInspection={onCloseInspection}>
          <Overview controller={controller} selectedExecutionId={selectedExecutionId} onInspectExecution={onInspectExecution} />
        </ExecutionsWorkspace>
      );
    case 'executions':
      return (
        <ExecutionsWorkspace controller={controller} selectedExecutionId={selectedExecutionId} onCloseInspection={onCloseInspection}>
          <RecentExecutions controller={controller} selectedExecutionId={selectedExecutionId} onInspectExecution={onInspectExecution} />
        </ExecutionsWorkspace>
      );
    case 'routing':
      return <RoutingDetail controller={controller} onInspectExecution={onNavigateToExecution} />;
    case 'guardrails':
      return <GuardrailActivity controller={controller} onInspectExecution={onNavigateToExecution} />;
    case 'connections':
      return <ConnectionsGrid controller={controller} />;
    case 'providers':
      return <ProvidersGrid controller={controller} />;
    case 'ai-control':
      return <AIControlPanel controller={controller} />;
    case 'observability':
      return <ObservabilityPanel controller={controller} />;
    default:
      return (
        <div className="aidex-panel-muted" data-testid="control-center-placeholder">
          <p data-testid="control-center-placeholder-title">{labelFor(section)}</p>
          <p>This section is not available yet.</p>
        </div>
      );
  }
}

/**
 * React port of `@aidex/admin-elements`' `<aidex-control-center>`: an
 * application shell — sidebar navigation plus a content region — composing
 * the already-proven `Overview`/`RecentExecutions`/`RoutingDetail`/
 * `GuardrailActivity` components rather than reimplementing their markup.
 * Sections without an implemented surface yet (Connections/Providers/
 * AI Control/Observability) get an honest "not available yet" placeholder.
 *
 * A new, additive component — `AdminOverview`/`AIControl`/`ConnectionList`/
 * `ObservabilitySummary`/`Overview`/`RecentExecutions`/`RoutingDetail`/
 * `GuardrailActivity` all remain independently usable without this shell.
 *
 * Unlike the Web Component version (which mounts all four section elements
 * simultaneously and toggles their `.hidden` property, to avoid rebuild
 * churn against `AidexElement`'s connect/subscribe lifecycle), this
 * component conditionally renders only the active section — the standard,
 * idiomatic React pattern. `useAdmin()`'s subscription is set up on mount
 * and torn down on unmount (already proven elsewhere in this package), so
 * switching sections mounts a fresh subscription to the same `controller`
 * and reads the current snapshot immediately — no functional difference,
 * just each framework's own natural idiom.
 *
 * Navigation is internal UI state only — no routing framework, no history/
 * URL changes. Supports both uncontrolled usage (internal `useState`,
 * defaulting to `defaultActiveSection ?? 'overview'`) and controlled usage
 * (`activeSection` + `onSectionChange`), the same pattern as a native
 * `<input value=... onChange=.../>`.
 */
export function ControlCenter({
  controller,
  className,
  activeSection: controlledSection,
  defaultActiveSection = 'overview',
  onSectionChange,
}: ControlCenterProps) {
  const [uncontrolledSection, setUncontrolledSection] = useState<ControlCenterSection>(defaultActiveSection);
  const active = controlledSection ?? uncontrolledSection;

  // Single piece of state, shared by Overview's and Executions' embedded
  // Recent Executions tables (see ExecutionsWorkspace/SectionContent
  // above) — not a second store, just where the two sections' shared
  // "which execution is currently inspected" concern actually lives.
  const [selectedExecutionId, setSelectedExecutionId] = useState<string | undefined>(undefined);
  function toggleInspect(executionId: string) {
    setSelectedExecutionId((current) => (current === executionId ? undefined : executionId));
  }
  function closeInspection() {
    setSelectedExecutionId(undefined);
  }

  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const sidebarId = useId();

  function selectSection(section: ControlCenterSection) {
    if (controlledSection === undefined) {
      setUncontrolledSection(section);
    }
    onSectionChange?.(section);
    // Only the mobile drawer needs its trigger refocused on close — on
    // desktop the drawer was never open, so this stays a no-op there,
    // matching the Web Component's identical `#closeMenu()` early-return
    // guard (`if (!this.#menuOpen) return;`).
    const wasOpen = menuOpen;
    setMenuOpen(false);
    if (wasOpen) {
      menuButtonRef.current?.focus();
    }
  }

  /**
   * Row 14Q: Routing/Guardrails' own "Inspect" action. Unlike
   * `toggleInspect` (Overview/Executions' in-place toggle), this always
   * sets the selection — inspecting from Routing/Guardrails is a one-way
   * "take me to this execution" action, not a toggle — and reuses the
   * exact same section-switching mechanism every sidebar nav click
   * already goes through (`selectSection`), landing the user on the
   * existing Executions inspection workspace with the real execution
   * that initiated the action already selected.
   */
  function navigateToExecution(executionId: string) {
    setSelectedExecutionId(executionId);
    selectSection('executions');
  }

  function closeMenu() {
    setMenuOpen(false);
    menuButtonRef.current?.focus();
  }

  // Moves focus into the drawer's first nav item the moment it opens —
  // only runs on the false->true transition, since the effect dependency
  // is `menuOpen` itself, not on every unrelated re-render while it stays
  // open. Matches the Web Component's `#openMenu()` doing the same via
  // `this.#sidebarEl?.querySelector('.aidex-shell-nav-item')?.focus()`.
  useEffect(() => {
    if (!menuOpen) return;
    const firstItem = sidebarRef.current?.querySelector<HTMLButtonElement>('.aidex-shell-nav-item');
    firstItem?.focus();
  }, [menuOpen]);

  // Escape closes the drawer (and returns focus to the trigger, via
  // closeMenu). Tab/Shift+Tab are contained to the drawer's own nav
  // buttons while it's open — a minimal local focus trap (wrap-around at
  // the first/last focusable item), not a third-party dependency. Both
  // only engage while `menuOpen` is true, so ordinary desktop keyboard
  // navigation (where the drawer is never open) is entirely unaffected.
  useEffect(() => {
    if (!menuOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        closeMenu();
        return;
      }
      if (event.key === 'Tab') {
        const nav = sidebarRef.current;
        if (!nav) return;
        const focusable = Array.from(nav.querySelectorAll<HTMLButtonElement>('.aidex-shell-nav-item'));
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const rootClassName = ['aidex-root aidex-shell', className].filter(Boolean).join(' ');

  return (
    <div className={rootClassName} data-testid="control-center">
      <header className="aidex-shell-topbar">
        <button
          ref={menuButtonRef}
          type="button"
          className="aidex-shell-menu-button"
          aria-expanded={menuOpen}
          aria-controls={sidebarId}
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          data-testid="control-center-menu-button"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span className="aidex-shell-hamburger" aria-hidden="true" />
        </button>
        {/* The shell's one persistent h1 — present regardless of active section. Overview's own former h1 was demoted to h2 (Row 14N) so exactly one h1 exists per rendered state. */}
        <h1 className="aidex-eyebrow">AI Control Center</h1>
        <span className="aidex-shell-topbar-section aidex-text-muted" data-testid="control-center-current-section">
          {labelFor(active)}
        </span>
      </header>

      <div className="aidex-shell-body">
        <nav
          ref={sidebarRef}
          id={sidebarId}
          className="aidex-shell-sidebar"
          aria-label="AI Control Center navigation"
          data-open={menuOpen}
        >
          {NAV_GROUPS.map((group, i) => (
            <div key={group.label ?? `group-${i}`}>
              {group.label && <p className="aidex-eyebrow aidex-shell-nav-group-label">{group.label}</p>}
              {group.items.map((item) => (
                <button
                  key={item.section}
                  type="button"
                  className="aidex-shell-nav-item"
                  data-testid={`control-center-nav-${item.section}`}
                  aria-current={active === item.section ? 'page' : undefined}
                  onClick={() => selectSection(item.section)}
                >
                  <Icon name={item.icon} />
                  {item.label}
                </button>
              ))}
            </div>
          ))}
        </nav>

        {menuOpen && (
          <div
            className="aidex-shell-backdrop"
            data-open={menuOpen}
            data-testid="control-center-backdrop"
            aria-hidden="true"
            onClick={closeMenu}
          />
        )}

        <main className="aidex-shell-content" data-testid="control-center-content">
          <SectionContent
            section={active}
            controller={controller}
            selectedExecutionId={selectedExecutionId}
            onInspectExecution={toggleInspect}
            onCloseInspection={closeInspection}
            onNavigateToExecution={navigateToExecution}
          />
        </main>
      </div>
    </div>
  );
}
