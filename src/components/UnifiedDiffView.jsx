import React, { useState } from 'react';
import CodeEditorPanel from './CodeEditorPanel.jsx';
import { CodeTagsIcon, FileTextIcon } from './Icons.jsx';

export default function UnifiedDiffView({
  lineResult,
  originalText,
  modifiedText,
  onOriginalChange,
  onModifiedChange,
  onClearOriginal,
  onClearModified,
  originalBadge,
  modifiedBadge,
  mode,
  language
}) {
  const [showEditors, setShowEditors] = useState(false);

  const rows = lineResult?.unifiedRows || [];

  return (
    <section className="unified-workspace" data-testid="unified-diff-view" aria-label="Unified difference view">
      <div className="unified-card">
        <header className="editor-card-header unified-header">
          <div className="editor-card-title-group">
            <span className="editor-file-icon">
              <CodeTagsIcon size={16} />
            </span>
            <h2 className="editor-card-title">Unified Diff</h2>
            <span className="editor-file-badge">
              {originalBadge} → {modifiedBadge}
            </span>
          </div>

          <div className="editor-card-meta">
            <button
              type="button"
              className="unified-edit-toggle-btn"
              onClick={() => setShowEditors((prev) => !prev)}
              aria-expanded={showEditors}
              data-testid="unified-edit-inputs-toggle"
            >
              <FileTextIcon size={14} />
              <span>{showEditors ? 'Hide Source Editors' : 'Edit Source Inputs'}</span>
            </button>
            <span className="editor-line-count">
              {rows.length} {rows.length === 1 ? 'row' : 'rows'}
            </span>
          </div>
        </header>

        {showEditors && (
          <div className="unified-inline-editors">
            <CodeEditorPanel
              title="Original"
              badge={originalBadge}
              value={originalText}
              onChange={onOriginalChange}
              onClear={onClearOriginal}
              mode={mode}
              language={language}
              lineCount={lineResult?.originalLineCount ?? 0}
              lineMap={lineResult?.originalLineMap}
              spacers={[]}
              showSpacers={false}
              ariaLabel="Original editor"
              testId="original-editor"
            />
            <CodeEditorPanel
              title="Modified"
              badge={modifiedBadge}
              value={modifiedText}
              onChange={onModifiedChange}
              onClear={onClearModified}
              mode={mode}
              language={language}
              lineCount={lineResult?.modifiedLineCount ?? 0}
              lineMap={lineResult?.modifiedLineMap}
              spacers={[]}
              showSpacers={false}
              ariaLabel="Modified editor"
              testId="modified-editor"
            />
          </div>
        )}

        {!lineResult?.ok ? (
          <div className="unified-empty-state is-error" role="alert">
            {lineResult?.error || 'Unable to compute unified diff.'}
          </div>
        ) : rows.length === 0 ? (
          <div className="unified-empty-state">
            Both Original and Modified are currently empty. Click <strong>Edit Source Inputs</strong> or{' '}
            <strong>Load Sample</strong> to compare lines.
          </div>
        ) : (
          <div className="unified-table-scroll" role="region" aria-label="Unified diff lines" tabIndex={0}>
            <table className="unified-diff-table">
              <thead>
                <tr>
                  <th scope="col" className="u-col-num">Orig</th>
                  <th scope="col" className="u-col-num">Mod</th>
                  <th scope="col" className="u-col-sign">Diff</th>
                  <th scope="col" className="u-col-code">Content</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, idx) => (
                  <tr
                    key={`${row.type}-${row.originalLineNumber ?? 'n'}-${row.modifiedLineNumber ?? 'n'}-${idx}`}
                    className={`u-row u-row-${row.type}`}
                  >
                    <td className="u-cell-num">{row.originalLineNumber ?? ''}</td>
                    <td className="u-cell-num">{row.modifiedLineNumber ?? ''}</td>
                    <td className="u-cell-sign">
                      {row.type === 'added' && (
                        <span className="cm-diff-sign cm-diff-sign-added" aria-label="Added line">
                          +
                        </span>
                      )}
                      {row.type === 'removed' && (
                        <span className="cm-diff-sign cm-diff-sign-removed" aria-label="Removed line">
                          −
                        </span>
                      )}
                      {row.type === 'unchanged' && <span className="u-sign-neutral" aria-hidden="true">·</span>}
                    </td>
                    <td className="u-cell-code">
                      <code>{row.content === '' ? ' ' : row.content}</code>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
