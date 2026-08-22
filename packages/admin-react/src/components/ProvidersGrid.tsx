import type { AdminController, ProviderSummary } from '@aidex/admin';
import { useAdmin } from '../useAdmin.js';

export interface ProvidersGridProps {
  controller: AdminController;
  className?: string;
}

/**
 * Every true `ProviderCapability` key, as individual chips — never
 * `JSON.stringify(provider.capabilities)`. `ProviderCapabilities` always
 * has every key present, so filtering to `true` entries is exhaustive and
 * honest: an unsupported capability is simply absent, not shown as "false".
 */
function CapabilityList({ provider }: { provider: ProviderSummary }) {
  const supported = provider.capabilities
    ? Object.entries(provider.capabilities)
        .filter(([, isSupported]) => isSupported)
        .map(([capability]) => capability)
    : [];

  if (supported.length === 0) {
    return <p className="aidex-text-muted">No capabilities reported.</p>;
  }

  return (
    <div className="aidex-capability-list" data-testid={`providers-grid-capabilities-${provider.connectionId}`}>
      {supported.map((capability) => (
        <span key={capability} className="aidex-capability-chip">
          {capability}
        </span>
      ))}
    </div>
  );
}

/**
 * `resolutionError` (`ProviderSummary`) is `error.name` only, set exactly
 * when `capabilities` is absent (the two are mutually exclusive) —
 * displayed as a resolution issue, never reinterpreted as a health/status
 * signal; `ProviderSummary` has no health field at all.
 */
function ProviderCard({ provider }: { provider: ProviderSummary }) {
  return (
    <div className="aidex-card aidex-provider-card" data-testid={`providers-grid-item-${provider.connectionId}`}>
      <p className="aidex-eyebrow">Provider</p>
      <p className="aidex-mono">{provider.connectionId}</p>
      <p className="aidex-text-muted">{provider.providerType}</p>
      <span data-status={provider.enabled ? 'success' : 'neutral'}>{provider.enabled ? 'Enabled' : 'Disabled'}</span>
      {provider.resolutionError ? (
        <p>
          <span data-status="danger" data-testid={`providers-grid-error-${provider.connectionId}`}>
            Resolution issue: {provider.resolutionError}
          </span>
        </p>
      ) : (
        <CapabilityList provider={provider} />
      )}
    </div>
  );
}

/**
 * React port of `@aidex/admin-elements`' `<aidex-providers-grid>`: a
 * polished, read-only card presentation of `AdminSnapshot.providers`, for
 * composition inside `ControlCenter`. Read-only — capability discovery has
 * no commands.
 */
export function ProvidersGrid({ controller, className }: ProvidersGridProps) {
  const snapshot = useAdmin(controller);
  const rootClassName = ['aidex-root', className].filter(Boolean).join(' ');

  if (snapshot.providers.length === 0) {
    return (
      <section className={rootClassName} data-testid="providers-grid">
        <h2 className="aidex-h2">Providers</h2>
        <div className="aidex-panel-muted" data-testid="providers-grid-empty">
          <p>No providers to display</p>
          <p>Providers appear here once a connection is registered.</p>
        </div>
      </section>
    );
  }

  return (
    <section className={rootClassName} data-testid="providers-grid">
      <h2 className="aidex-h2">Providers</h2>
      <div className="aidex-card-grid">
        {snapshot.providers.map((provider) => (
          <ProviderCard key={provider.connectionId} provider={provider} />
        ))}
      </div>
    </section>
  );
}
