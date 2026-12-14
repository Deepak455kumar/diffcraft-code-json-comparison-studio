import React from 'react';
import {
  CodeTagsIcon,
  DownloadIcon,
  MinusCircleIcon,
  PlusCircleIcon
} from './Icons.jsx';

export default function StatsBar({ mode, lineResult, jsonResult, onExport }) {
  const isJson = mode === 'json';

  let changedValue = 0;
  let addedValue = 0;
  let removedValue = 0;
  let similarity = 0;
  let valid = true;

  if (isJson) {
    valid = Boolean(jsonResult?.ok);
    changedValue = jsonResult?.stats?.totalChanges ?? 0;
    addedValue = jsonResult?.stats?.addedCount ?? 0;
    removedValue = jsonResult?.stats?.removedCount ?? 0;
    similarity = jsonResult?.stats?.similarity ?? 0;
  } else {
    valid = Boolean(lineResult?.ok);
    changedValue = lineResult?.stats?.linesChanged ?? 0;
    addedValue = lineResult?.stats?.addedLines ?? 0;
    removedValue = lineResult?.stats?.removedLines ?? 0;
    similarity = lineResult?.stats?.similarity ?? 0;
  }

  const radius = 20;
  const circumference = 2 * Math.PI * radius;
  const clampedSim = valid ? Math.max(0, Math.min(100, similarity)) : 0;
  const dashOffset = circumference - (clampedSim / 100) * circumference;

  return (
    <section className="stats-bar-card" aria-label="Difference statistics">
      <div className="stats-cards-group">
        <div className="stat-mini-card is-purple">
          <span className="stat-icon-circle is-purple">
            <CodeTagsIcon size={18} />
          </span>
          <div className="stat-copy">
            <strong className="stat-number" data-testid="stat-changed">
              {valid ? changedValue : '—'}
            </strong>
            <span className="stat-caption">
              {isJson ? 'Structural Changes' : 'Lines Changed'}
            </span>
          </div>
        </div>

        <div className="stat-mini-card is-mint">
          <span className="stat-icon-circle is-mint">
            <PlusCircleIcon size={20} />
          </span>
          <div className="stat-copy">
            <strong className="stat-number is-mint-text" data-testid="stat-added">
              {valid ? `+${addedValue}` : '—'}
            </strong>
            <span className="stat-caption">{isJson ? 'Added Paths' : 'Added'}</span>
          </div>
        </div>

        <div className="stat-mini-card is-coral">
          <span className="stat-icon-circle is-coral">
            <MinusCircleIcon size={20} />
          </span>
          <div className="stat-copy">
            <strong className="stat-number is-coral-text" data-testid="stat-removed">
              {valid ? `−${removedValue}` : '—'}
            </strong>
            <span className="stat-caption">{isJson ? 'Removed Paths' : 'Removed'}</span>
          </div>
        </div>
      </div>

      <span className="stats-vertical-divider" aria-hidden="true" />

      <div className="similarity-Export-group">
        <div
          className="similarity-gauge-wrap"
          title={
            isJson
              ? 'Deterministic structural node similarity (not runtime equivalence)'
              : 'Deterministic textual line similarity (not functional code equivalence)'
          }
        >
          <svg className="similarity-ring" width="54" height="54" viewBox="0 0 54 54" aria-hidden="true">
            <defs>
              <linearGradient id="sim-ring-grad" x1="0" y1="0" x2="54" y2="54" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#14b8a6" />
                <stop offset="65%" stopColor="#6366f1" />
                <stop offset="100%" stopColor="#a855f7" />
              </linearGradient>
            </defs>
            <circle
              className="similarity-ring-track"
              cx="27"
              cy="27"
              r={radius}
              fill="none"
              strokeWidth="5.5"
            />
            <circle
              className="similarity-ring-fill"
              cx="27"
              cy="27"
              r={radius}
              fill="none"
              stroke="url(#sim-ring-grad)"
              strokeWidth="5.5"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              transform="rotate(-90 27 27)"
            />
          </svg>
          <div className="similarity-text">
            <span className="similarity-label">
              Similarity{' '}
              <em className="similarity-kind-tag">
                ({isJson ? 'Structural' : 'Textual'})
              </em>
            </span>
            <strong className="similarity-value" data-testid="stat-similarity">
              {valid ? `${clampedSim}%` : 'N/A'}
            </strong>
          </div>
        </div>

        <button
          type="button"
          className="btn-outline-purple export-diff-btn"
          onClick={onExport}
          disabled={!valid}
          data-testid="export-diff-button"
        >
          <DownloadIcon size={15} />
          <span>Export Diff</span>
        </button>
      </div>
    </section>
  );
}
