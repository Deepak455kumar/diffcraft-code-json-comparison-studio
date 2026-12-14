import React from 'react';
import { AlertIcon, BracesIcon, CheckCircleIcon } from './Icons.jsx';

const BADGE_LABELS = {
  added: { label: '+ Added', cls: 'json-badge-added' },
  removed: { label: '− Removed', cls: 'json-badge-removed' },
  changed: { label: '≠ Value Changed', cls: 'json-badge-changed' },
  'type-changed': { label: '⇄ Type Changed', cls: 'json-badge-type' }
};

export default function JsonStructuralPanel({ jsonResult }) {
  if (!jsonResult) return null;

  return (
    <section
      className="json-structural-card"
      aria-label="JSON structural comparison results"
      data-testid="json-structural-panel"
    >
      <header className="json-panel-header">
        <div className="json-panel-title-wrap">
          <span className="json-panel-icon">
            <BracesIcon size={18} />
          </span>
          <div>
            <h2 className="json-panel-title">JSON Structural Comparison</h2>
            <p className="json-panel-subtitle">
              Deterministic structural analysis · Object key order ignored · Array elements compared by index
            </p>
          </div>
        </div>
        {jsonResult.ok && (
          <span className="json-status-pill is-valid">
            Valid JSON · {jsonResult.stats.totalChanges}{' '}
            {jsonResult.stats.totalChanges === 1 ? 'difference' : 'differences'}
          </span>
        )}
      </header>

      {!jsonResult.ok ? (
        <div className="json-error-banner" role="alert" data-testid="json-error-alert">
          <AlertIcon size={20} />
          <div className="json-error-text">
            <strong>Invalid JSON Document</strong>
            <p>{jsonResult.error}</p>
          </div>
        </div>
      ) : jsonResult.changes.length === 0 ? (
        <div className="json-identical-banner" role="status" data-testid="json-identical-status">
          <CheckCircleIcon size={20} />
          <div>
            <strong>No structural JSON differences detected</strong>
            <p>
              Both JSON documents represent identical structures and values across{' '}
              {jsonResult.stats.originalUnits} compared unit
              {jsonResult.stats.originalUnits === 1 ? '' : 's'} (100% structural similarity).
            </p>
          </div>
        </div>
      ) : (
        <div className="json-changes-table-wrap" role="region" aria-label="JSON path differences" tabIndex={0}>
          <table className="json-changes-table">
            <thead>
              <tr>
                <th scope="col">Change Type</th>
                <th scope="col">JSON Path</th>
                <th scope="col">Original Value</th>
                <th scope="col">Modified Value</th>
              </tr>
            </thead>
            <tbody>
              {jsonResult.changes.map((item, idx) => {
                const badge = BADGE_LABELS[item.kind] || BADGE_LABELS.changed;
                return (
                  <tr key={`${item.path}-${item.kind}-${idx}`} data-testid="json-change-row">
                    <td>
                      <span className={`json-change-badge ${badge.cls}`}>{badge.label}</span>
                    </td>
                    <td className="json-path-cell">
                      <code>{item.path}</code>
                    </td>
                    <td className="json-val-cell is-before">
                      {item.beforePreview !== null ? (
                        <>
                          <code>{item.beforePreview}</code>
                          {item.kind === 'type-changed' && (
                            <span className="json-type-tag">{item.beforeType}</span>
                          )}
                        </>
                      ) : (
                        <span className="json-val-none">—</span>
                      )}
                    </td>
                    <td className="json-val-cell is-after">
                      {item.afterPreview !== null ? (
                        <>
                          <code>{item.afterPreview}</code>
                          {item.kind === 'type-changed' && (
                            <span className="json-type-tag">{item.afterType}</span>
                          )}
                        </>
                      ) : (
                        <span className="json-val-none">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
