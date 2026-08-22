import type { AdminController } from '@aidex/admin';
import { useAdmin } from '../useAdmin.js';

export interface AIControlPanelProps {
  controller: AdminController;
  className?: string;
}

/**
 * React port of `@aidex/admin-elements`' `<aidex-ai-control-panel>`: a
 * read-only presentation of `AdminSnapshot.aiControl`. A new, additive
 * component — `AIControl` (the interactive global-toggle + per-feature-
 * checkbox surface) remains unchanged and still exported/usable
 * standalone. This panel is deliberately read-only: `AIControlState`
 * (`{ enabled, features }`) has no "pending change" concept, so there is
 * nothing honest to make interactive here beyond what `AIControl` already
 * does.
 *
 * `features` (`Readonly<Record<string, boolean>>`) holds only *overrides*
 * — a feature id present here has been explicitly set, true or false; a
 * feature with no override simply has no entry. Each entry is rendered as
 * "Enabled (override)"/"Disabled (override)" rather than bare "Enabled"/
 * "Disabled" so it's never confused with the separate, derived "effective"
 * state `AIControl` computes for its own checkboxes — this panel shows
 * exactly the stored override value, nothing derived or invented. (Row
 * 14P: reworded from the earlier "Override: Enabled"/"Override: Disabled"
 * — same meaning, more natural phrasing; still never implies runtime
 * health, since `AIControlState` carries no such concept.)
 */
export function AIControlPanel({ controller, className }: AIControlPanelProps) {
  const snapshot = useAdmin(controller);
  const { aiControl } = snapshot;
  const featureIds = Object.keys(aiControl.features);
  const rootClassName = ['aidex-root', className].filter(Boolean).join(' ');

  return (
    <section className={rootClassName} data-testid="ai-control-panel">
      <h2 className="aidex-h2">AI Control</h2>

      <div className="aidex-card">
        <p className="aidex-eyebrow">Global AI Control</p>
        <p>
          <span data-status={aiControl.enabled ? 'success' : 'neutral'} data-testid="ai-control-panel-global-value">
            {aiControl.enabled ? 'Enabled' : 'Disabled'}
          </span>
        </p>
        <p className="aidex-text-muted">Reflects the current global AI enable/disable state observed by Admin.</p>
      </div>

      <h3 className="aidex-h3">Feature Overrides</h3>

      {featureIds.length === 0 ? (
        <div className="aidex-panel-muted" data-testid="ai-control-panel-features-empty">
          <p>No feature overrides configured</p>
          <p>All features currently follow the global AI setting.</p>
        </div>
      ) : (
        <ul className="aidex-feature-list" data-testid="ai-control-panel-features">
          {featureIds.map((featureId) => (
            <li key={featureId} className="aidex-feature-row" data-testid={`ai-control-panel-feature-${featureId}`}>
              <span className="aidex-mono">{featureId}</span>
              <span data-status={aiControl.features[featureId] ? 'success' : 'neutral'}>
                {aiControl.features[featureId] ? 'Enabled (override)' : 'Disabled (override)'}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
