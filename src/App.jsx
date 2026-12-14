import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Header from './components/Header.jsx';
import Toolbar from './components/Toolbar.jsx';
import CodeEditorPanel from './components/CodeEditorPanel.jsx';
import UnifiedDiffView from './components/UnifiedDiffView.jsx';
import JsonStructuralPanel from './components/JsonStructuralPanel.jsx';
import StatsBar from './components/StatsBar.jsx';
import ChangeInsights from './components/ChangeInsights.jsx';
import ConfirmModal from './components/ConfirmModal.jsx';
import InfoSections from './components/InfoSections.jsx';
import { AlertIcon, ShieldCheckIcon, SwapIcon } from './components/Icons.jsx';
import { LANGUAGE_OPTIONS, SAMPLE_DATASETS } from './data/samples.js';
import { compareLines } from './engine/lineDiff.js';
import { compareJsonDocuments } from './engine/jsonDiff.js';
import { generateChangeInsights } from './engine/insights.js';
import { buildExportArtifact, triggerLocalDownload } from './engine/exporter.js';
import { formatBytes, getByteLength, MAX_EDITOR_BYTES } from './engine/limits.js';

const THEME_STORAGE_KEY = 'diffcraft-theme';

function readInitialTheme() {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') {
      return saved;
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return 'light';
}

function getFileExtension(mode, language) {
  if (mode === 'json') return 'json';
  if (mode === 'text') return 'txt';
  const match = LANGUAGE_OPTIONS.find((opt) => opt.value === language);
  return match ? match.ext : 'txt';
}

export default function App() {
  const [theme, setTheme] = useState(readInitialTheme);
  const [activeNav, setActiveNav] = useState('home');

  const [mode, setMode] = useState('code');
  const [language, setLanguage] = useState('javascript');
  const [sideBySide, setSideBySide] = useState(true);
  const [ignoreWhitespace, setIgnoreWhitespace] = useState(false);

  const [originalText, setOriginalText] = useState(SAMPLE_DATASETS.code.original);
  const [modifiedText, setModifiedText] = useState(SAMPLE_DATASETS.code.modified);
  const [isDirty, setIsDirty] = useState(false);

  const [pendingSample, setPendingSample] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [exportNotice, setExportNotice] = useState(null);

  // Persist ONLY theme selection to localStorage (never persist comparison content)
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage write errors
    }
  }, [theme]);

  const effectiveIgnoreWs = mode === 'json' ? false : ignoreWhitespace;

  const lineResult = useMemo(
    () => compareLines(originalText, modifiedText, { ignoreWhitespace: effectiveIgnoreWs }),
    [originalText, modifiedText, effectiveIgnoreWs]
  );

  const jsonResult = useMemo(
    () => (mode === 'json' ? compareJsonDocuments(originalText, modifiedText) : null),
    [mode, originalText, modifiedText]
  );

  const insights = useMemo(
    () =>
      generateChangeInsights({
        mode,
        language,
        lineResult,
        jsonResult: jsonResult || undefined,
        rawIdentical: originalText === modifiedText
      }),
    [mode, language, lineResult, jsonResult, originalText, modifiedText]
  );

  const ext = getFileExtension(mode, language);
  const originalBadge = `v1.${ext}`;
  const modifiedBadge = `v2.${ext}`;

  const originalBytes = useMemo(() => getByteLength(originalText), [originalText]);
  const modifiedBytes = useMemo(() => getByteLength(modifiedText), [modifiedText]);

  const applySampleDataset = useCallback((dataset) => {
    setMode(dataset.mode);
    if (dataset.mode === 'code' && dataset.language) {
      setLanguage(dataset.language);
    }
    setOriginalText(dataset.original);
    setModifiedText(dataset.modified);
    setIsDirty(false);
    setExportNotice(null);
    setStatusMessage(`Loaded sample: ${dataset.title}.`);
  }, []);

  const requestLoadSample = useCallback(
    (customDataset = null) => {
      const target = customDataset || SAMPLE_DATASETS[mode] || SAMPLE_DATASETS.code;
      const hasContent = originalText.trim().length > 0 || modifiedText.trim().length > 0;

      if (isDirty && hasContent) {
        setPendingSample(target);
        return;
      }

      applySampleDataset(target);
    },
    [mode, isDirty, originalText, modifiedText, applySampleDataset]
  );

  const handleConfirmOverwrite = useCallback(() => {
    if (pendingSample) {
      applySampleDataset(pendingSample);
      setPendingSample(null);
      const studioEl = document.getElementById('home-studio');
      if (studioEl && typeof studioEl.scrollIntoView === 'function') {
        studioEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      setActiveNav('home');
    }
  }, [pendingSample, applySampleDataset]);

  const handleCancelOverwrite = useCallback(() => {
    setPendingSample(null);
  }, []);

  const handleOriginalChange = useCallback((nextValue) => {
    setOriginalText(nextValue);
    setIsDirty(true);
  }, []);

  const handleModifiedChange = useCallback((nextValue) => {
    setModifiedText(nextValue);
    setIsDirty(true);
  }, []);

  const handleClearOriginal = useCallback(() => {
    setOriginalText('');
    setIsDirty(true);
    setStatusMessage('Cleared Original editor.');
  }, []);

  const handleClearModified = useCallback(() => {
    setModifiedText('');
    setIsDirty(true);
    setStatusMessage('Cleared Modified editor.');
  }, []);

  const handleSwapEditors = useCallback(() => {
    setOriginalText(modifiedText);
    setModifiedText(originalText);
    setIsDirty(true);
    setStatusMessage('Swapped Original and Modified content.');
  }, [originalText, modifiedText]);

  const handleModeChange = useCallback((nextMode) => {
    // Preserve editor content when changing mode
    setMode(nextMode);
    setExportNotice(null);
    setStatusMessage(`Switched comparison mode to ${nextMode.toUpperCase()}. Content preserved.`);
  }, []);

  const handleLanguageChange = useCallback((nextLanguage) => {
    setLanguage(nextLanguage);
    setStatusMessage(`Syntax highlighting updated to ${nextLanguage}.`);
  }, []);

  const handleCompare = useCallback(() => {
    if (mode === 'json') {
      if (!jsonResult?.ok) {
        setStatusMessage(`Comparison blocked: ${jsonResult?.error || 'Invalid JSON'}`);
      } else {
        setStatusMessage(
          `JSON structural comparison complete: ${jsonResult.stats.totalChanges} structural changes, ${jsonResult.stats.similarity}% structural similarity.`
        );
      }
      return;
    }

    if (!lineResult.ok) {
      setStatusMessage(`Comparison blocked: ${lineResult.error}`);
      return;
    }

    setStatusMessage(
      `Comparison complete: ${lineResult.stats.linesChanged} lines changed (+${lineResult.stats.addedLines} added, −${lineResult.stats.removedLines} removed), ${lineResult.stats.similarity}% textual similarity.`
    );
  }, [mode, jsonResult, lineResult]);

  const handleExport = useCallback(() => {
    const artifact = buildExportArtifact({
      mode,
      language,
      ignoreWhitespace: effectiveIgnoreWs,
      originalText,
      modifiedText,
      originalLabel: originalBadge,
      modifiedLabel: modifiedBadge,
      lineResult,
      jsonResult: jsonResult || undefined
    });

    triggerLocalDownload(artifact);
    setExportNotice({
      filename: artifact.filename,
      warning: artifact.warning
    });
    setStatusMessage(`Exported ${artifact.filename} locally.`);
  }, [
    mode,
    language,
    effectiveIgnoreWs,
    originalText,
    modifiedText,
    originalBadge,
    modifiedBadge,
    lineResult,
    jsonResult
  ]);

  const handleNavigate = useCallback((navId, targetId) => {
    setActiveNav(navId);
    const targetEl = document.getElementById(targetId);
    if (targetEl && typeof targetEl.scrollIntoView === 'function') {
      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      targetEl.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'start'
      });
    }
  }, []);

  const handleSelectExample = useCallback(
    (example) => {
      const hasContent = originalText.trim().length > 0 || modifiedText.trim().length > 0;
      if (isDirty && hasContent) {
        setPendingSample(example);
        return;
      }
      applySampleDataset(example);
      handleNavigate('home', 'home-studio');
    },
    [isDirty, originalText, modifiedText, applySampleDataset, handleNavigate]
  );

  const hasDiffDecorations = lineResult.ok && lineResult.stats.linesChanged > 0;

  return (
    <div className="app-shell">
      <div className="ambient-glow ambient-glow-left" aria-hidden="true" />
      <div className="ambient-glow ambient-glow-right" aria-hidden="true" />

      <Header
        activeNav={activeNav}
        onNavigate={handleNavigate}
        onLoadSample={() => requestLoadSample()}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
      />

      <main className="main-container" id="home-studio">
        <section className="hero-section" aria-labelledby="hero-headline">
          <h1 id="hero-headline" className="hero-headline">
            See every <span className="hero-accent-teal">change</span>. Understand every{' '}
            <span className="hero-accent-pink">difference</span>.
          </h1>
          <p className="hero-subtitle">
            Compare text, code, or JSON side by side, highlight what changed, and quickly understand the impact.
          </p>
        </section>

        <Toolbar
          mode={mode}
          onModeChange={handleModeChange}
          language={language}
          onLanguageChange={handleLanguageChange}
          sideBySide={sideBySide}
          onToggleSideBySide={() => {
            setSideBySide((prev) => {
              const next = !prev;
              setStatusMessage(next ? 'Switched to Side-by-Side view.' : 'Switched to Unified Diff view.');
              return next;
            });
          }}
          ignoreWhitespace={ignoreWhitespace}
          onToggleIgnoreWhitespace={() => {
            setIgnoreWhitespace((prev) => {
              const next = !prev;
              setStatusMessage(
                next
                  ? 'Ignore Whitespace enabled: leading/trailing and repeated horizontal spaces ignored.'
                  : 'Ignore Whitespace disabled: comparing exact characters.'
              );
              return next;
            });
          }}
          onLoadSample={() => requestLoadSample()}
          onCompare={handleCompare}
        />

        {/* Screen-reader & visual live announcement bar */}
        <div className="sr-status-region" role="status" aria-live="polite" data-testid="live-status">
          {statusMessage}
        </div>

        {!lineResult.ok && (
          <div className="banner-alert is-error" role="alert" data-testid="limit-error-banner">
            <AlertIcon size={18} />
            <div>
              <strong>Input Processing Limit Reached</strong>
              <p>
                {lineResult.error} (Original: {formatBytes(originalBytes)}, Modified:{' '}
                {formatBytes(modifiedBytes)}, Limit: {formatBytes(MAX_EDITOR_BYTES)} per editor).
              </p>
            </div>
          </div>
        )}

        {exportNotice && (
          <div className="banner-alert is-warning" role="status" data-testid="export-notice">
            <ShieldCheckIcon size={18} />
            <div className="banner-alert-content">
              <strong>Downloaded {exportNotice.filename}</strong>
              <p>{exportNotice.warning}</p>
            </div>
            <button
              type="button"
              className="banner-dismiss-btn"
              onClick={() => setExportNotice(null)}
              aria-label="Dismiss export security notice"
            >
              Dismiss
            </button>
          </div>
        )}

        {sideBySide ? (
          <div className="editors-grid" data-testid="side-by-side-view">
            <CodeEditorPanel
              title="Original"
              badge={originalBadge}
              value={originalText}
              onChange={handleOriginalChange}
              onClear={handleClearOriginal}
              mode={mode}
              language={language}
              lineCount={lineResult.originalLineCount}
              lineMap={lineResult.originalLineMap}
              spacers={lineResult.originalSpacers}
              showSpacers={true}
              ariaLabel="Original editor"
              testId="original-editor"
            />

            <div className="editors-bridge">
              {hasDiffDecorations && (
                <svg
                  className="bridge-curves-svg"
                  viewBox="0 0 48 220"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M2 46 C 24 46, 24 88, 46 88"
                    stroke="#ec4899"
                    strokeOpacity="0.45"
                    strokeWidth="1.6"
                    strokeDasharray="3 3"
                  />
                  <path
                    d="M2 132 C 24 132, 24 176, 46 176"
                    stroke="#14b8a6"
                    strokeOpacity="0.45"
                    strokeWidth="1.6"
                    strokeDasharray="3 3"
                  />
                </svg>
              )}
              <button
                type="button"
                className="swap-editors-btn"
                onClick={handleSwapEditors}
                aria-label="Swap Original and Modified editors"
                title="Swap Original and Modified"
                data-testid="swap-editors-button"
              >
                <SwapIcon size={16} />
              </button>
            </div>

            <CodeEditorPanel
              title="Modified"
              badge={modifiedBadge}
              value={modifiedText}
              onChange={handleModifiedChange}
              onClear={handleClearModified}
              mode={mode}
              language={language}
              lineCount={lineResult.modifiedLineCount}
              lineMap={lineResult.modifiedLineMap}
              spacers={lineResult.modifiedSpacers}
              showSpacers={true}
              ariaLabel="Modified editor"
              testId="modified-editor"
            />
          </div>
        ) : (
          <UnifiedDiffView
            lineResult={lineResult}
            originalText={originalText}
            modifiedText={modifiedText}
            onOriginalChange={handleOriginalChange}
            onModifiedChange={handleModifiedChange}
            onClearOriginal={handleClearOriginal}
            onClearModified={handleClearModified}
            originalBadge={originalBadge}
            modifiedBadge={modifiedBadge}
            mode={mode}
            language={language}
          />
        )}

        {mode === 'json' && <JsonStructuralPanel jsonResult={jsonResult} />}

        <StatsBar
          mode={mode}
          lineResult={lineResult}
          jsonResult={jsonResult}
          onExport={handleExport}
        />

        <ChangeInsights insights={insights} />

        <footer className="privacy-footer" data-testid="privacy-footer">
          <ShieldCheckIcon size={16} />
          <span>Processed locally · No files uploaded</span>
        </footer>

        <InfoSections onSelectExample={handleSelectExample} />
      </main>

      <ConfirmModal
        open={Boolean(pendingSample)}
        title="Replace current editor content?"
        message="You have custom edits in the comparison editors. Loading sample data will replace the current Original and Modified text."
        confirmLabel="Load Sample"
        cancelLabel="Keep My Content"
        onConfirm={handleConfirmOverwrite}
        onCancel={handleCancelOverwrite}
      />
    </div>
  );
}
