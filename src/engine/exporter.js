import { createTwoFilesPatch } from 'diff';

/**
 * Sanitizes a base filename so downloaded exports never contain unsafe path characters.
 * @param {string} rawName
 * @returns {string}
 */
export function sanitizeExportFilename(rawName) {
  const cleaned = String(rawName || 'diffcraft-report')
    .replace(/\.\.+/g, '-')
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^[.-]+|[.-]+$/g, '')
    .slice(0, 80);
  return cleaned || 'diffcraft-report';
}

/**
 * Builds an export payload for the active comparison.
 * - For `text` and `code` modes: produces a unified `.diff` report with metadata header comments
 *   and standard unified hunks (note: when Ignore Whitespace is enabled, notes that patch hunks
 *   are generated from raw lines or normalized comparison statistics).
 * - For `json` mode: produces a `.json` structural comparison report with comparison mode,
 *   structural statistics, and exact JSONPath change entries.
 *
 * @param {{
 *   mode: 'text' | 'code' | 'json',
 *   language: string,
 *   ignoreWhitespace: boolean,
 *   originalText: string,
 *   modifiedText: string,
 *   originalLabel?: string,
 *   modifiedLabel?: string,
 *   lineResult?: ReturnType<import('./lineDiff.js').compareLines>,
 *   jsonResult?: ReturnType<import('./jsonDiff.js').compareJsonDocuments>
 * }} params
 * @returns {{ filename: string, mimeType: string, content: string, warning: string }}
 */
export function buildExportArtifact({
  mode,
  language = 'javascript',
  ignoreWhitespace = false,
  originalText = '',
  modifiedText = '',
  originalLabel = 'original',
  modifiedLabel = 'modified',
  lineResult,
  jsonResult
}) {
  const warning =
    'Security Notice: Exported diff reports contain fragments of your compared text, code, or JSON. Review exported files for secrets or credentials before sharing.';

  if (mode === 'json') {
    const filename = sanitizeExportFilename('diffcraft-json-structural-report.json');
    const report = {
      tool: 'DiffCraft Code & JSON Comparison Studio',
      version: '0.1.0',
      securityNotice: warning,
      mode: 'json',
      comparisonSemantics: {
        objectKeyOrderIgnored: true,
        arrayComparison: 'by-index',
        similarityMetric: '2 * matchedStructuralUnits / (originalUnits + modifiedUnits) * 100'
      },
      valid: Boolean(jsonResult?.ok),
      error: jsonResult?.error || null,
      statistics: jsonResult?.stats || {
        totalChanges: 0,
        addedCount: 0,
        removedCount: 0,
        changedCount: 0,
        typeChangedCount: 0,
        nestedChangeCount: 0,
        arrayChangeCount: 0,
        similarity: 0,
        similarityKind: 'structural'
      },
      changes: (jsonResult?.changes || []).map((change) => ({
        kind: change.kind,
        path: change.path,
        beforeType: change.beforeType,
        afterType: change.afterType,
        beforeValue: change.beforePreview,
        afterValue: change.afterPreview
      }))
    };

    return {
      filename,
      mimeType: 'application/json;charset=utf-8',
      content: `${JSON.stringify(report, null, 2)}\n`,
      warning
    };
  }

  const safeOrigLabel = sanitizeExportFilename(originalLabel || 'original');
  const safeModLabel = sanitizeExportFilename(modifiedLabel || 'modified');
  const filename = sanitizeExportFilename(`diffcraft-${mode}-${language}.diff`);

  const normOriginal = String(originalText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const normModified = String(modifiedText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  const stats = lineResult?.stats || {
    linesChanged: 0,
    addedLines: 0,
    removedLines: 0,
    unchangedLines: 0,
    similarity: 100
  };

  const patchBody = createTwoFilesPatch(
    `a/${safeOrigLabel}`,
    `b/${safeModLabel}`,
    normOriginal,
    normModified,
    'Original',
    'Modified',
    { context: 3 }
  );

  const headerLines = [
    '# DiffCraft v0.1.0 — Unified Comparison Report',
    `# Security Notice: ${warning}`,
    `# Mode: ${mode.toUpperCase()}${mode === 'code' ? ` (${language})` : ''}`,
    `# Ignore Whitespace Setting: ${ignoreWhitespace ? 'ENABLED (statistics reflect normalized horizontal whitespace; unified hunks show exact source text)' : 'DISABLED (exact line comparison)'}`,
    `# Statistics: ${stats.linesChanged} lines changed (+${stats.addedLines} added, -${stats.removedLines} removed, ${stats.unchangedLines} unchanged)`,
    `# Textual Similarity: ${stats.similarity}%`,
    normOriginal === normModified ? '# Result: No textual differences between Original and Modified.' : '# Note: Informational diff report. Verify trailing newline conventions before applying with patch tools.',
    ''
  ];

  return {
    filename,
    mimeType: 'text/plain;charset=utf-8',
    content: `${headerLines.join('\n')}${patchBody}`,
    warning
  };
}

/**
 * Triggers a local browser file download using a temporary Blob URL.
 * Performs zero network requests.
 * @param {{ filename: string, mimeType: string, content: string }} artifact
 */
export function triggerLocalDownload(artifact) {
  const blob = new Blob([artifact.content], { type: artifact.mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = sanitizeExportFilename(artifact.filename);
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
