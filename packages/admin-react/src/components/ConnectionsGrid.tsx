import type { AdminController, Connection } from '@aidex/admin';
import { useAdmin } from '../useAdmin.js';

export interface ConnectionsGridProps {
  controller: AdminController;
  className?: string;
}

/**
 * Every field rendered here comes straight from `Connection` (`id`/
 * `providerType`/`enabled`) — `Connection.metadata` is deliberately never
 * rendered: its type is `Record<string, unknown>`, application-supplied
 * with no safety guarantee, unlike the narrow, Admin-controlled shapes
 * (`AdminGuardrailDenial`, `ExecutionRecord.errorCode`) this package
 * already renders elsewhere. `config` (which may hold secrets) was never
 * reachable from `Connection` in the first place.
 */
function ConnectionCard({ connection }: { connection: Connection }) {
  return (
    <div className="aidex-card aidex-connection-card" data-testid={`connections-grid-item-${connection.id}`}>
      <p className="aidex-eyebrow">Connection</p>
      <p className="aidex-mono">{connection.id}</p>
      <p className="aidex-text-muted">{connection.providerType}</p>
      <span data-status={connection.enabled ? 'success' : 'neutral'}>{connection.enabled ? 'Enabled' : 'Disabled'}</span>
    </div>
  );
}

/**
 * React port of `@aidex/admin-elements`' `<aidex-connections-grid>`: a
 * polished, read-only card presentation of `AdminSnapshot.connections`,
 * for composition inside `ControlCenter`. A new, additive component —
 * `ConnectionList` (list markup with enable/disable/remove commands)
 * remains unchanged and still exported/usable standalone; this component
 * deliberately has no commands — connection mutation UI is out of scope.
 * Status is always labeled "Enabled"/"Disabled" — never "Healthy",
 * "Online", "Connected", or "Operational", since no such state exists on
 * `Connection`.
 */
export function ConnectionsGrid({ controller, className }: ConnectionsGridProps) {
  const snapshot = useAdmin(controller);
  const rootClassName = ['aidex-root', className].filter(Boolean).join(' ');

  if (snapshot.connections.length === 0) {
    return (
      <section className={rootClassName} data-testid="connections-grid">
        <h2 className="aidex-h2">Connections</h2>
        <div className="aidex-panel-muted" data-testid="connections-grid-empty">
          <p>No connections registered yet</p>
          <p>Connections will appear here once registered.</p>
        </div>
      </section>
    );
  }

  return (
    <section className={rootClassName} data-testid="connections-grid">
      <h2 className="aidex-h2">Connections</h2>
      <div className="aidex-card-grid">
        {snapshot.connections.map((connection) => (
          <ConnectionCard key={connection.id} connection={connection} />
        ))}
      </div>
    </section>
  );
}
