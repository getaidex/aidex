import type { AdminSnapshot, ProviderSummary } from '@aidex/admin';
import { AidexElement } from '../AidexElement.js';
import { el, styleSheet } from '../dom.js';

const EXTRA_STYLE = `
  .aidex-providers-grid-empty {
    padding: var(--aidex-space-5, 24px);
    text-align: center;
    color: var(--aidex-text-muted, #7a828e);
    background: var(--aidex-surface-muted, #f1f2f5);
    border-radius: var(--aidex-radius-md, 8px);
  }
  .aidex-providers-grid-empty p:first-child {
    color: var(--aidex-text-secondary, #4b515c);
    font-weight: 500;
    margin-bottom: var(--aidex-space-1, 4px);
  }
  .aidex-card-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    gap: var(--aidex-space-4, 16px);
  }
  @media (max-width: 900px) {
    .aidex-card-grid { grid-template-columns: repeat(2, 1fr); }
  }
  @media (max-width: 480px) {
    .aidex-card-grid { grid-template-columns: 1fr; }
  }
  .aidex-provider-card { display: flex; flex-direction: column; gap: var(--aidex-space-2, 8px); }
  .aidex-provider-card .aidex-mono { overflow-wrap: anywhere; }
  .aidex-capability-list {
    display: flex;
    flex-wrap: wrap;
    gap: var(--aidex-space-2, 8px);
  }
  .aidex-capability-chip {
    display: inline-flex;
    align-items: center;
    padding: var(--aidex-space-1, 4px) var(--aidex-space-3, 12px);
    background: var(--aidex-surface-muted, #f1f2f5);
    border: var(--aidex-border-width, 1px) solid var(--aidex-border, #e2e4e9);
    border-radius: var(--aidex-radius-sm, 4px);
    font-size: var(--aidex-font-size-sm, 0.8125rem);
    overflow-wrap: anywhere;
  }
`;

/**
 * Every true `ProviderCapability` key, as individual chips — never
 * `JSON.stringify(provider.capabilities)`. `ProviderCapabilities` always
 * has every key present (`createProviderCapabilities` guarantees it), so
 * filtering to `true` entries is exhaustive and honest: an unsupported
 * capability is simply absent, not shown as "false".
 */
function capabilityList(provider: ProviderSummary): HTMLElement {
  const supported = provider.capabilities
    ? Object.entries(provider.capabilities)
        .filter(([, isSupported]) => isSupported)
        .map(([capability]) => capability)
    : [];

  if (supported.length === 0) {
    return el('p', { className: 'aidex-text-muted', text: 'No capabilities reported.' });
  }

  return el(
    'div',
    { className: 'aidex-capability-list', attrs: { 'data-testid': `aidex-providers-grid-capabilities-${provider.connectionId}` } },
    supported.map((capability) => el('span', { className: 'aidex-capability-chip', text: capability }))
  );
}

/**
 * `resolutionError` (`ProviderSummary`) is `error.name` only, set by
 * `AdminController.summarizeProviders()` exactly when `capabilities` is
 * absent (the two are mutually exclusive) — displayed as a resolution
 * issue, never reinterpreted as a health/status signal; `ProviderSummary`
 * has no health field at all.
 */
function providerCard(provider: ProviderSummary): HTMLDivElement {
  const children: (Node | string)[] = [
    el('p', { className: 'aidex-eyebrow', text: 'Provider' }),
    el('p', { className: 'aidex-mono', text: provider.connectionId }),
    el('p', { className: 'aidex-text-muted', text: provider.providerType }),
    el('span', {
      text: provider.enabled ? 'Enabled' : 'Disabled',
      attrs: { 'data-status': provider.enabled ? 'success' : 'neutral' },
    }),
  ];

  if (provider.resolutionError) {
    children.push(
      el('p', {}, [
        el('span', {
          text: `Resolution issue: ${provider.resolutionError}`,
          attrs: { 'data-status': 'danger', 'data-testid': `aidex-providers-grid-error-${provider.connectionId}` },
        }),
      ])
    );
  } else {
    children.push(capabilityList(provider));
  }

  return el(
    'div',
    { className: 'aidex-surface-elevated aidex-provider-card', attrs: { 'data-testid': `aidex-providers-grid-item-${provider.connectionId}` } },
    children
  );
}

function emptyState(): HTMLDivElement {
  return el('div', { className: 'aidex-providers-grid-empty' }, [
    el('p', { text: 'No providers to display' }),
    el('p', { text: 'Providers appear here once a connection is registered.' }),
  ]);
}

/**
 * `<aidex-providers-grid>` — a polished, read-only card presentation of
 * `AdminSnapshot.providers`, for composition inside `<aidex-control-center>`.
 * A new, additive element — `<aidex-providers>` (compact list markup)
 * remains unchanged and still exported/usable standalone. Read-only, same
 * as `<aidex-providers>`: capability discovery has no commands.
 */
export class AidexProvidersGridElement extends AidexElement {
  protected render(snapshot: AdminSnapshot): void {
    const heading = el('h2', { text: 'Providers' });

    if (snapshot.providers.length === 0) {
      this.shadow.replaceChildren(styleSheet(EXTRA_STYLE), heading, emptyState());
      return;
    }

    const grid = el(
      'div',
      { className: 'aidex-card-grid', attrs: { 'data-testid': 'aidex-providers-grid' } },
      snapshot.providers.map(providerCard)
    );

    this.shadow.replaceChildren(styleSheet(EXTRA_STYLE), heading, grid);
  }
}

if (!customElements.get('aidex-providers-grid')) {
  customElements.define('aidex-providers-grid', AidexProvidersGridElement);
}
