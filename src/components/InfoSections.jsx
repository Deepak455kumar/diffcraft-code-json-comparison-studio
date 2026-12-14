import React from 'react';
import { EXTRA_EXAMPLES } from '../data/samples.js';
import {
  BracesIcon,
  CodeTagsIcon,
  LayersIcon,
  PlayIcon,
  ShieldCheckIcon
} from './Icons.jsx';

export default function InfoSections({ onSelectExample }) {
  return (
    <div className="info-sections-container">
      <section id="features-section" className="info-card" aria-labelledby="features-heading">
        <div className="info-section-head">
          <span className="info-badge">
            <LayersIcon size={15} />
            <span>Capabilities</span>
          </span>
          <h2 id="features-heading" className="info-heading">
            Built for Accurate Local Diff Inspection
          </h2>
          <p className="info-lead">
            Every comparison executes deterministically in browser memory—combining Myers shortest-edit-script line diffs with prototype-safe JSON structural traversal.
          </p>
        </div>

        <div className="features-grid">
          <article className="feature-tile">
            <span className="feature-icon is-purple">
              <CodeTagsIcon size={18} />
            </span>
            <h3>Myers Line-by-Line Engine</h3>
            <p>
              Identifies added, removed, unchanged, and replaced blocks without naive line-index drift. Supports Side-by-Side alignment spacers and Unified view.
            </p>
          </article>

          <article className="feature-tile">
            <span className="feature-icon is-teal">
              <BracesIcon size={18} />
            </span>
            <h3>Structural JSON Analysis</h3>
            <p>
              Parses JSON safely into Map-backed trees, normalizes object property ordering, tracks array index edits, and reports exact JSONPaths and value type changes.
            </p>
          </article>

          <article className="feature-tile">
            <span className="feature-icon is-pink">
              <ShieldCheckIcon size={18} />
            </span>
            <h3>Zero-Upload Privacy</h3>
            <p>
              No backend, no telemetry, no external AI APIs, and no persistence of your code in localStorage. Only your Light/Dark theme preference is stored locally.
            </p>
          </article>
        </div>
      </section>

      <section id="examples-section" className="info-card" aria-labelledby="examples-heading">
        <div className="info-section-head">
          <span className="info-badge">
            <CodeTagsIcon size={15} />
            <span>Interactive Presets</span>
          </span>
          <h2 id="examples-heading" className="info-heading">
            Ready-to-Run Comparison Examples
          </h2>
          <p className="info-lead">
            Load synthetic, secret-free examples across JavaScript, JSON configurations, Plain Text checklists, and Python to explore DiffCraft modes.
          </p>
        </div>

        <div className="examples-grid">
          {EXTRA_EXAMPLES.map((example) => (
            <article key={example.id} className="example-tile">
              <div className="example-tile-top">
                <span className="example-lang-pill">{example.badge}</span>
                <span className="example-mode-tag">{example.mode.toUpperCase()}</span>
              </div>
              <h3>{example.title}</h3>
              <p>{example.subtitle}</p>
              <button
                type="button"
                className="btn-outline-purple example-load-btn"
                onClick={() => onSelectExample(example)}
                data-testid={`load-${example.id}`}
              >
                <PlayIcon size={13} />
                <span>Load in Studio</span>
              </button>
            </article>
          ))}
        </div>
      </section>

      <section id="about-section" className="info-card" aria-labelledby="about-heading">
        <div className="info-section-head">
          <span className="info-badge">
            <ShieldCheckIcon size={15} />
            <span>About DiffCraft v0.1.0</span>
          </span>
          <h2 id="about-heading" className="info-heading">
            Transparent Metrics &amp; Security Guarantees
          </h2>
        </div>

        <div className="about-columns">
          <div className="about-box">
            <h3>Similarity &amp; Whitespace Semantics</h3>
            <p>
              Text and Code modes calculate textual similarity as{' '}
              <code>(2 × matched unchanged lines) / (original + modified lines) × 100</code>. When{' '}
              <strong>Ignore Whitespace</strong> is active, leading/trailing horizontal spaces are trimmed and internal runs of spaces or tabs collapse to a single space per line while preserving raw editor text.
            </p>
          </div>
          <div className="about-box">
            <h3>Honest Scope &amp; Safety</h3>
            <p>
              Syntax highlighting improves readability and never executes pasted source code. Textual and JSON structural comparisons measure structural edits rather than runtime program equivalence. Each editor enforces a 200 KiB browser-safety cap.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
