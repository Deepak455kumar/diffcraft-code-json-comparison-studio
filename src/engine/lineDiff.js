import { diffArrays } from 'diff';
import { validateInputLimits } from './limits.js';

/**
 * Normalizes line endings (CRLF and CR -> LF) and splits text into an array of lines.
 * An empty string returns an empty array `[]` (0 lines).
 * @param {string} text
 * @returns {string[]}
 */
export function splitNormalizedLines(text) {
  if (typeof text !== 'string' || text.length === 0) {
    return [];
  }
  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  return normalized.split('\n');
}

/**
 * Documented Ignore Whitespace normalization for a single line:
 * 1. Trims leading and trailing horizontal whitespace (spaces and tabs).
 * 2. Collapses internal runs of horizontal whitespace (`[ \t]+`) into a single space.
 * Line breaks remain structurally distinct because normalization runs per line.
 * Original text in editors is never mutated.
 *
 * @param {string} line
 * @returns {string}
 */
export function normalizeLineWhitespace(line) {
  if (typeof line !== 'string') {
    return '';
  }
  return line.replace(/[ \t]+/g, ' ').trim();
}

/**
 * Deterministic textual line similarity formula:
 * Similarity = (2 * matchedUnchangedLines) / (originalLineCount + modifiedLineCount) * 100
 *
 * Edge cases:
 * - Both inputs empty (0 lines each): 100%
 * - One input empty, other non-empty: 0%
 *
 * @param {number} unchangedCount
 * @param {number} originalLineCount
 * @param {number} modifiedLineCount
 * @returns {number} Integer percentage 0..100
 */
export function calculateLineSimilarity(unchangedCount, originalLineCount, modifiedLineCount) {
  if (originalLineCount === 0 && modifiedLineCount === 0) {
    return 100;
  }
  const total = originalLineCount + modifiedLineCount;
  if (total <= 0) {
    return 100;
  }
  const raw = ((2 * unchangedCount) / total) * 100;
  return Math.max(0, Math.min(100, Math.round(raw)));
}

/**
 * Performs Myers O(ND) line-by-line comparison between Original and Modified text.
 * Builds:
 * - `unifiedRows`: ordered diff sequence for Unified view and hunk generation
 * - `sideBySideRows`: aligned pairs with explicit visual blank placeholders (never mutating source)
 * - `originalDecorations` & `modifiedDecorations`: exact 1-based line metadata and block gap spacers for editors
 * - `stats`: accurate counts and textual similarity score
 *
 * @param {string} originalText
 * @param {string} modifiedText
 * @param {{ ignoreWhitespace?: boolean }} [options]
 */
export function compareLines(originalText, modifiedText, options = {}) {
  const ignoreWhitespace = Boolean(options.ignoreWhitespace);
  const limitCheck = validateInputLimits(originalText, modifiedText);

  if (!limitCheck.valid) {
    return {
      ok: false,
      error: limitCheck.error,
      ignoreWhitespace,
      whitespaceCollapsedChanges: false,
      originalLineCount: 0,
      modifiedLineCount: 0,
      unifiedRows: [],
      sideBySideRows: [],
      originalLineMap: new Map(),
      modifiedLineMap: new Map(),
      originalSpacers: [],
      modifiedSpacers: [],
      changeBlocks: [],
      stats: {
        linesChanged: 0,
        addedLines: 0,
        removedLines: 0,
        unchangedLines: 0,
        replacedBlocks: 0,
        similarity: 0,
        similarityKind: 'textual'
      }
    };
  }

  const originalLines = splitNormalizedLines(originalText);
  const modifiedLines = splitNormalizedLines(modifiedText);

  const diffOptions = ignoreWhitespace
    ? {
        comparator: (left, right) => normalizeLineWhitespace(left) === normalizeLineWhitespace(right)
      }
    : undefined;

  const chunks = diffArrays(originalLines, modifiedLines, diffOptions);

  // Detect whether raw comparison would differ when ignoreWhitespace collapsed everything
  let whitespaceCollapsedChanges = false;
  if (ignoreWhitespace) {
    const hasNormalizedDiff = chunks.some((chunk) => chunk.added || chunk.removed);
    if (!hasNormalizedDiff && originalLines.join('\n') !== modifiedLines.join('\n')) {
      whitespaceCollapsedChanges = true;
    }
  }

  const unifiedRows = [];
  const sideBySideRows = [];
  const originalLineMap = new Map(); // 1-based line -> 'removed' | 'unchanged' | 'whitespace-equal'
  const modifiedLineMap = new Map(); // 1-based line -> 'added' | 'unchanged' | 'whitespace-equal'
  const originalSpacers = []; // { afterLine: number, count: number } (afterLine=0 means before line 1)
  const modifiedSpacers = []; // { afterLine: number, count: number }
  const changeBlocks = [];

  let origIdx = 0; // 0-based cursor into originalLines
  let modIdx = 0; // 0-based cursor into modifiedLines

  let addedLines = 0;
  let removedLines = 0;
  let unchangedLines = 0;
  let replacedBlocks = 0;

  let i = 0;
  while (i < chunks.length) {
    const current = chunks[i];

    // Pair adjacent removed + added chunks (or added + removed) as a modification/replacement block
    if (
      (current.removed && i + 1 < chunks.length && chunks[i + 1].added) ||
      (current.added && i + 1 < chunks.length && chunks[i + 1].removed)
    ) {
      const removedChunk = current.removed ? current : chunks[i + 1];
      const addedChunk = current.added ? current : chunks[i + 1];

      const remLines = removedChunk.value;
      const addLines = addedChunk.value;
      const remStart = origIdx + 1;
      const addStart = modIdx + 1;

      removedLines += remLines.length;
      addedLines += addLines.length;
      replacedBlocks += 1;

      changeBlocks.push({
        kind: 'modified',
        originalStart: remStart,
        originalCount: remLines.length,
        modifiedStart: addStart,
        modifiedCount: addLines.length
      });

      for (let r = 0; r < remLines.length; r += 1) {
        const lineNo = origIdx + r + 1;
        originalLineMap.set(lineNo, 'removed');
        unifiedRows.push({
          type: 'removed',
          sign: '−',
          originalLineNumber: lineNo,
          modifiedLineNumber: null,
          content: remLines[r]
        });
      }

      for (let a = 0; a < addLines.length; a += 1) {
        const lineNo = modIdx + a + 1;
        modifiedLineMap.set(lineNo, 'added');
        unifiedRows.push({
          type: 'added',
          sign: '+',
          originalLineNumber: null,
          modifiedLineNumber: lineNo,
          content: addLines[a]
        });
      }

      const maxLen = Math.max(remLines.length, addLines.length);
      for (let k = 0; k < maxLen; k += 1) {
        const hasLeft = k < remLines.length;
        const hasRight = k < addLines.length;
        sideBySideRows.push({
          kind: 'modified',
          left: hasLeft
            ? {
                type: 'removed',
                sign: '−',
                lineNumber: origIdx + k + 1,
                content: remLines[k]
              }
            : {
                type: 'placeholder',
                sign: '',
                lineNumber: null,
                content: ''
              },
          right: hasRight
            ? {
                type: 'added',
                sign: '+',
                lineNumber: modIdx + k + 1,
                content: addLines[k]
              }
            : {
                type: 'placeholder',
                sign: '',
                lineNumber: null,
                content: ''
              }
        });
      }

      if (addLines.length > remLines.length) {
        originalSpacers.push({
          afterLine: origIdx + remLines.length,
          count: addLines.length - remLines.length
        });
      } else if (remLines.length > addLines.length) {
        modifiedSpacers.push({
          afterLine: modIdx + addLines.length,
          count: remLines.length - addLines.length
        });
      }

      origIdx += remLines.length;
      modIdx += addLines.length;
      i += 2;
      continue;
    }

    if (current.removed) {
      const remLines = current.value;
      const remStart = origIdx + 1;
      removedLines += remLines.length;

      changeBlocks.push({
        kind: 'removed',
        originalStart: remStart,
        originalCount: remLines.length,
        modifiedStart: modIdx + 1,
        modifiedCount: 0
      });

      for (let r = 0; r < remLines.length; r += 1) {
        const lineNo = origIdx + r + 1;
        originalLineMap.set(lineNo, 'removed');
        unifiedRows.push({
          type: 'removed',
          sign: '−',
          originalLineNumber: lineNo,
          modifiedLineNumber: null,
          content: remLines[r]
        });
        sideBySideRows.push({
          kind: 'removed',
          left: {
            type: 'removed',
            sign: '−',
            lineNumber: lineNo,
            content: remLines[r]
          },
          right: {
            type: 'placeholder',
            sign: '',
            lineNumber: null,
            content: ''
          }
        });
      }

      modifiedSpacers.push({
        afterLine: modIdx,
        count: remLines.length
      });

      origIdx += remLines.length;
      i += 1;
      continue;
    }

    if (current.added) {
      const addLines = current.value;
      const addStart = modIdx + 1;
      addedLines += addLines.length;

      changeBlocks.push({
        kind: 'added',
        originalStart: origIdx + 1,
        originalCount: 0,
        modifiedStart: addStart,
        modifiedCount: addLines.length
      });

      for (let a = 0; a < addLines.length; a += 1) {
        const lineNo = modIdx + a + 1;
        modifiedLineMap.set(lineNo, 'added');
        unifiedRows.push({
          type: 'added',
          sign: '+',
          originalLineNumber: null,
          modifiedLineNumber: lineNo,
          content: addLines[a]
        });
        sideBySideRows.push({
          kind: 'added',
          left: {
            type: 'placeholder',
            sign: '',
            lineNumber: null,
            content: ''
          },
          right: {
            type: 'added',
            sign: '+',
            lineNumber: lineNo,
            content: addLines[a]
          }
        });
      }

      originalSpacers.push({
        afterLine: origIdx,
        count: addLines.length
      });

      modIdx += addLines.length;
      i += 1;
      continue;
    }

    // Unchanged chunk (note: under ignoreWhitespace, originalLines[origIdx+u] and modifiedLines[modIdx+u] keep their own exact text!)
    const count = current.value.length;
    unchangedLines += count;

    for (let u = 0; u < count; u += 1) {
      const origLineNo = origIdx + u + 1;
      const modLineNo = modIdx + u + 1;
      const origContent = originalLines[origIdx + u];
      const modContent = modifiedLines[modIdx + u];
      const differsByWhitespaceOnly = ignoreWhitespace && origContent !== modContent;

      if (differsByWhitespaceOnly) {
        whitespaceCollapsedChanges = true;
      }

      const status = differsByWhitespaceOnly ? 'whitespace-equal' : 'unchanged';
      originalLineMap.set(origLineNo, status);
      modifiedLineMap.set(modLineNo, status);

      unifiedRows.push({
        type: 'unchanged',
        sign: ' ',
        originalLineNumber: origLineNo,
        modifiedLineNumber: modLineNo,
        content: modContent,
        originalContent: origContent,
        differsByWhitespaceOnly
      });

      sideBySideRows.push({
        kind: 'unchanged',
        left: {
          type: 'unchanged',
          sign: ' ',
          lineNumber: origLineNo,
          content: origContent,
          differsByWhitespaceOnly
        },
        right: {
          type: 'unchanged',
          sign: ' ',
          lineNumber: modLineNo,
          content: modContent,
          differsByWhitespaceOnly
        }
      });
    }

    origIdx += count;
    modIdx += count;
    i += 1;
  }

  const similarity = calculateLineSimilarity(
    unchangedLines,
    originalLines.length,
    modifiedLines.length
  );

  return {
    ok: true,
    error: null,
    ignoreWhitespace,
    whitespaceCollapsedChanges,
    originalLineCount: originalLines.length,
    modifiedLineCount: modifiedLines.length,
    unifiedRows,
    sideBySideRows,
    originalLineMap,
    modifiedLineMap,
    originalSpacers,
    modifiedSpacers,
    changeBlocks,
    stats: {
      linesChanged: addedLines + removedLines,
      addedLines,
      removedLines,
      unchangedLines,
      replacedBlocks,
      similarity,
      similarityKind: 'textual'
    }
  };
}
