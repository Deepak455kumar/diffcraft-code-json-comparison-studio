import React from 'react';
import { LANGUAGE_OPTIONS } from '../data/samples.js';
import {
  BracesIcon,
  CodeTagsIcon,
  DownloadIcon,
  FileTextIcon,
  PlayIcon
} from './Icons.jsx';

const MODES = [
  { id: 'text', label: 'Text', Icon: FileTextIcon },
  { id: 'code', label: 'Code', Icon: CodeTagsIcon },
  { id: 'json', label: 'JSON', Icon: BracesIcon }
];

export default function Toolbar({
  mode,
  onModeChange,
  language,
  onLanguageChange,
  sideBySide,
  onToggleSideBySide,
  ignoreWhitespace,
  onToggleIgnoreWhitespace,
  onLoadSample,
  onCompare
}) {
  const effectiveLangValue =
    mode === 'json' ? 'json' : mode === 'text' ? 'plaintext' : language;

  const activeLangMeta =
    LANGUAGE_OPTIONS.find((item) => item.value === effectiveLangValue) || LANGUAGE_OPTIONS[0];

  return (
    <section className="toolbar-card" aria-label="Comparison controls">
      <div className="toolbar-group mode-group">
        <span className="toolbar-label" id="compare-mode-label">
          Compare:
        </span>
        <div className="segmented-control" role="group" aria-labelledby="compare-mode-label">
          {MODES.map(({ id, label, Icon }) => {
            const active = mode === id;
            return (
              <button
                key={id}
                type="button"
                className={`segment-btn ${active ? 'is-active' : ''}`}
                aria-pressed={active}
                onClick={() => onModeChange(id)}
                data-testid={`mode-${id}`}
              >
                <Icon size={15} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <span className="toolbar-divider" aria-hidden="true" />

      <div className="toolbar-group lang-group">
        <label className="toolbar-label" htmlFor="language-select">
          Language:
        </label>
        <div className="lang-select-wrapper">
          <span
            className="lang-short-badge"
            style={{
              backgroundColor: activeLangMeta.color,
              color: activeLangMeta.textColor
            }}
            aria-hidden="true"
          >
            {activeLangMeta.short}
          </span>
          <select
            id="language-select"
            className="lang-select"
            value={effectiveLangValue}
            onChange={(e) => onLanguageChange(e.target.value)}
            disabled={mode !== 'code'}
            aria-label="Syntax highlighting language"
            title={
              mode === 'code'
                ? 'Choose syntax highlighting language (does not execute or semantically analyze code)'
                : `Language fixed to ${activeLangMeta.label} in ${mode.toUpperCase()} mode`
            }
            data-testid="language-select"
          >
            {LANGUAGE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <span className="toolbar-divider" aria-hidden="true" />

      <div className="toolbar-group switches-group">
        <button
          type="button"
          role="switch"
          aria-checked={sideBySide}
          className={`switch-control ${sideBySide ? 'is-on' : ''}`}
          onClick={onToggleSideBySide}
          data-testid="toggle-side-by-side"
        >
          <span className="switch-track" aria-hidden="true">
            <span className="switch-thumb" />
          </span>
          <span className="switch-label">Side by Side</span>
        </button>

        <button
          type="button"
          role="switch"
          aria-checked={ignoreWhitespace}
          className={`switch-control ${ignoreWhitespace ? 'is-on' : ''}`}
          onClick={onToggleIgnoreWhitespace}
          disabled={mode === 'json'}
          title={
            mode === 'json'
              ? 'JSON structural mode already ignores formatting whitespace outside string literals'
              : 'Ignore leading/trailing spaces and normalize horizontal whitespace per line'
          }
          data-testid="toggle-ignore-whitespace"
        >
          <span className="switch-track" aria-hidden="true">
            <span className="switch-thumb" />
          </span>
          <span className="switch-label">Ignore Whitespace</span>
        </button>
      </div>

      <div className="toolbar-actions">
        <button
          type="button"
          className="btn-outline-purple"
          onClick={onLoadSample}
          data-testid="toolbar-load-sample"
        >
          <DownloadIcon size={15} />
          <span>Load Sample</span>
        </button>

        <button
          type="button"
          className="btn-gradient-compare"
          onClick={onCompare}
          data-testid="compare-button"
        >
          <PlayIcon size={14} />
          <span>Compare</span>
        </button>
      </div>
    </section>
  );
}
