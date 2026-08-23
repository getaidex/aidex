import type { Framework, FrameworkSignal } from '../detect/types.js';

interface FrameworkAdapter {
  readonly adapterPackage: string;
  readonly adapterReason: string;
}

// Copy reflects what each adapter actually ships today (per its own
// package.json description) — never more.
export const ADAPTERS: Readonly<Record<Framework, FrameworkAdapter>> = {
  react: {
    adapterPackage: '@aidex/admin-react',
    adapterReason:
      '@aidex/admin-react provides useAdmin() and the AI Control Center components (Overview, RecentExecutions, RoutingDetail, GuardrailActivity, and more) for React.',
  },
  angular: {
    adapterPackage: '@aidex/admin-angular',
    adapterReason:
      '@aidex/admin-angular wraps AdminController in an Angular Signal via AdminService. It ships no UI components.',
  },
  vue: {
    adapterPackage: '@aidex/admin-vue',
    adapterReason:
      '@aidex/admin-vue wraps AdminController in a Vue ref via a useAdmin() composable. It ships no UI components.',
  },
  'web-components': {
    adapterPackage: '@aidex/admin-elements',
    adapterReason:
      '@aidex/admin-elements ships the AI Control Center as native Web Components, usable from any framework or vanilla JS.',
  },
};

export const THEME_PACKAGE = '@aidex/admin-theme';
export const THEME_REASON =
  '@aidex/admin-theme supplies the CSS design tokens the AI Control Center components render with.';

export const BASE_ADMIN_PACKAGE = '@aidex/admin';

export function baseAdminReason(adapterPackage: string): string {
  return `${adapterPackage} already depends on ${BASE_ADMIN_PACKAGE} — it installs automatically and does not need to be added separately.`;
}

export function frameworkSignalSummary(signals: readonly FrameworkSignal[]): string {
  return signals.map((signal) => `${signal.package} (${signal.source})`).join(', ');
}
