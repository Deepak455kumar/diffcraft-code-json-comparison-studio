/**
 * Summarizes 1-based line numbers matching a target status into a compact human-readable list.
 * Example: "3, 5, 7" or "3–6, 9, 12 (+2 more)"
 * @param {Map<number, string>} lineMap
 * @param {string} targetStatus
 * @returns {string}
 */
function formatAffectedLines(lineMap, targetStatus) {
  if (!(lineMap instanceof Map)) {
    return 'none';
  }
  const numbers = [];
  for (const [lineNo, status] of lineMap.entries()) {
    if (status === targetStatus) {
      numbers.push(lineNo);
    }
  }
  if (numbers.length === 0) {
    return 'none';
  }
  numbers.sort((a, b) => a - b);
  const preview = numbers.slice(0, 5).join(', ');
  if (numbers.length > 5) {
    return `${preview} (+${numbers.length - 5} more)`;
  }
  return preview;
}

/**
 * Formats a short list of JSON paths for deterministic insight descriptions.
 * @param {Array<{ path: string }>} items
 * @returns {string}
 */
function formatPathPreview(items) {
  const paths = items.slice(0, 3).map((item) => item.path);
  if (items.length > 3) {
    return `${paths.join(', ')} (+${items.length - 3} more)`;
  }
  return paths.join(', ');
}

/**
 * Generates deterministic, rule-based Change Insights strictly derived from actual diff data.
 * Never fabricates semantic conclusions about code execution or functional equivalence.
 *
 * @param {{
 *   mode: 'text' | 'code' | 'json',
 *   language?: string,
 *   lineResult?: ReturnType<import('./lineDiff.js').compareLines>,
 *   jsonResult?: ReturnType<import('./jsonDiff.js').compareJsonDocuments>,
 *   rawIdentical?: boolean
 * }} params
 */
export function generateChangeInsights({ mode, language = 'javascript', lineResult, jsonResult, rawIdentical = false }) {
  if (mode === 'json') {
    if (!jsonResult || !jsonResult.ok) {
      return [
        {
          id: 'json-error',
          tone: 'coral',
          icon: 'alert',
          title: 'Invalid JSON input detected',
          description:
            jsonResult?.error ||
            'One or both JSON editors contain syntax errors. Fix the invalid JSON syntax to compute structural differences.'
        }
      ];
    }

    const { stats, changes } = jsonResult;

    if (stats.totalChanges === 0) {
      return [
        {
          id: 'json-identical',
          tone: 'mint',
          icon: 'check',
          title: 'No structural differences detected',
          description: rawIdentical
            ? `Both JSON documents match identically across ${stats.originalUnits} structural unit${stats.originalUnits === 1 ? '' : 's'} (100% structural similarity).`
            : `Both JSON documents are structurally equivalent across ${stats.originalUnits} unit${stats.originalUnits === 1 ? '' : 's'} (100% structural similarity). Only formatting or object property order differed.`
        },
        {
          id: 'json-order',
          tone: 'lavender',
          icon: 'gear',
          title: 'Deterministic key normalization',
          description:
            'Object properties were compared independent of key order, while array elements were compared deterministically by index.'
        },
        {
          id: 'json-safe',
          tone: 'mint',
          icon: 'plus',
          title: 'Safe structural parsing',
          description:
            'Parsed locally into prototype-safe structures with zero code execution and zero external network requests.'
        }
      ];
    }

    const insights = [];
    const changedItems = changes.filter((c) => c.kind === 'changed');
    const typeChangedItems = changes.filter((c) => c.kind === 'type-changed');
    const removedItems = changes.filter((c) => c.kind === 'removed');
    const addedItems = changes.filter((c) => c.kind === 'added');

    // Card 1: Value / nested updates
    if (changedItems.length > 0 || stats.nestedChangeCount > 0) {
      const targetList = changedItems.length > 0 ? changedItems : changes;
      const nestedText =
        stats.nestedChangeCount > 0
          ? ` (${stats.nestedChangeCount} nested ${stats.nestedChangeCount === 1 ? 'path' : 'paths'} deeper than root)`
          : '';
      insights.push({
        id: 'json-updated',
        tone: 'mint',
        icon: 'gear',
        title:
          changedItems.length > 0
            ? `${changedItems.length} JSON value${changedItems.length === 1 ? '' : 's'} updated`
            : `${stats.nestedChangeCount} nested structural change${stats.nestedChangeCount === 1 ? '' : 's'}`,
        description: `Detected ${stats.totalChanges} total structural difference${stats.totalChanges === 1 ? '' : 's'}${nestedText} affecting ${formatPathPreview(targetList)}. Structural similarity is ${stats.similarity}%.`
      });
    } else {
      insights.push({
        id: 'json-summary',
        tone: 'mint',
        icon: 'gear',
        title: `${stats.totalChanges} structural difference${stats.totalChanges === 1 ? '' : 's'} detected`,
        description: `Compared ${stats.originalUnits} original unit${stats.originalUnits === 1 ? '' : 's'} against ${stats.modifiedUnits} modified unit${stats.modifiedUnits === 1 ? '' : 's'} (${stats.similarity}% structural similarity).`
      });
    }

    // Card 2: Type changes or removals
    if (typeChangedItems.length > 0) {
      const firstType = typeChangedItems[0];
      insights.push({
        id: 'json-types',
        tone: 'coral',
        icon: 'trash',
        title: `${typeChangedItems.length} JSON property type${typeChangedItems.length === 1 ? '' : 's'} changed`,
        description: `Type mismatch at ${formatPathPreview(typeChangedItems)} (for example, ${firstType.path} changed from ${firstType.beforeType} to ${firstType.afterType}).${removedItems.length > 0 ? ` Also detected ${removedItems.length} removed path(s).` : ''}`
      });
    } else if (removedItems.length > 0) {
      insights.push({
        id: 'json-removed',
        tone: 'coral',
        icon: 'trash',
        title: `${removedItems.length} property or item${removedItems.length === 1 ? '' : 's'} removed`,
        description: `Removed from Original JSON at ${formatPathPreview(removedItems)}.`
      });
    } else {
      insights.push({
        id: 'json-no-removals',
        tone: 'coral',
        icon: 'trash',
        title: 'No properties were removed',
        description: 'All original JSON keys and array indices were retained without deletions or value type mismatches.'
      });
    }

    // Card 3: Additions & array updates
    if (addedItems.length > 0) {
      const arrayNote =
        stats.arrayChangeCount > 0
          ? ` Includes ${stats.arrayChangeCount} array element difference${stats.arrayChangeCount === 1 ? '' : 's'} compared by index.`
          : '';
      insights.push({
        id: 'json-added',
        tone: 'mint',
        icon: 'plus',
        title: `${addedItems.length} property or item${addedItems.length === 1 ? '' : 's'} added`,
        description: `Added in Modified JSON at ${formatPathPreview(addedItems)}.${arrayNote}`
      });
    } else {
      insights.push({
        id: 'json-no-additions',
        tone: 'mint',
        icon: 'plus',
        title: 'No new properties added',
        description:
          stats.arrayChangeCount > 0
            ? `0 new entries added; ${stats.arrayChangeCount} array index difference${stats.arrayChangeCount === 1 ? '' : 's'} evaluated.`
            : 'Modified JSON introduces 0 new object keys or appended array elements.'
        });
    }

    return insights;
  }

  // Text or Code mode
  if (!lineResult || !lineResult.ok) {
    return [
      {
        id: 'line-error',
        tone: 'coral',
        icon: 'alert',
        title: 'Comparison limit exceeded',
        description:
          lineResult?.error ||
          'Input exceeded safe local processing limits. Reduce content length to run comparison.'
      }
    ];
  }

  const { stats, originalLineCount, modifiedLineCount, whitespaceCollapsedChanges, ignoreWhitespace, changeBlocks, originalLineMap, modifiedLineMap } =
    lineResult;

  if (originalLineCount === 0 && modifiedLineCount === 0) {
    return [
      {
        id: 'empty-inputs',
        tone: 'lavender',
        icon: 'gear',
        title: 'Both editors are empty',
        description:
          'Paste or type text, source code, or JSON into Original and Modified—or click Load Sample—to inspect differences.'
      }
    ];
  }

  if (stats.linesChanged === 0) {
    if (whitespaceCollapsedChanges) {
      return [
        {
          id: 'whitespace-only',
          tone: 'mint',
          icon: 'gear',
          title: 'Comparison contains whitespace-only differences',
          description:
            'Original and Modified differ only in leading/trailing spaces or collapsed horizontal whitespace, producing 0 line changes while Ignore Whitespace is enabled.'
        },
        {
          id: 'whitespace-lines',
          tone: 'coral',
          icon: 'trash',
          title: 'Original text preserved',
          description: `Both editors keep their exact unedited whitespace (${originalLineCount} original vs ${modifiedLineCount} modified line${modifiedLineCount === 1 ? '' : 's'}). Disable Ignore Whitespace to highlight spacing edits.`
        },
        {
          id: 'whitespace-scope',
          tone: 'mint',
          icon: 'plus',
          title: '100% normalized textual similarity',
          description:
            'Textual similarity reflects normalized line matching only and does not evaluate whitespace-sensitive runtime behavior.'
        }
      ];
    }

    return [
      {
        id: 'no-diff',
        tone: 'mint',
        icon: 'check',
        title: 'No differences were detected',
        description: `All ${originalLineCount} line${originalLineCount === 1 ? '' : 's'} match identically between Original and Modified (100% textual similarity).`
      },
      {
        id: 'zero-removals',
        tone: 'coral',
        icon: 'trash',
        title: '0 lines removed',
        description: 'No deletions or replaced line blocks exist between the two versions.'
      },
      {
        id: 'zero-additions',
        tone: 'mint',
        icon: 'plus',
        title: '0 lines added',
        description: 'Line comparison verifies exact textual equality locally in browser memory.'
      }
    ];
  }

  const modeLabel = mode === 'code' ? `${language.toUpperCase()} line` : 'Text line';
  const blockCount = changeBlocks.length;
  const replacedCount = stats.replacedBlocks;

  const card1 = {
    id: 'regions-updated',
    tone: 'mint',
    icon: 'gear',
    title:
      replacedCount > 0
        ? `${replacedCount} modified region${replacedCount === 1 ? '' : 's'} detected`
        : `${blockCount} diff block${blockCount === 1 ? '' : 's'} detected`,
    description: `${modeLabel} diff identified ${stats.linesChanged} changed line${stats.linesChanged === 1 ? '' : 's'} across ${blockCount} change block${blockCount === 1 ? '' : 's'}, with ${stats.unchangedLines} unchanged line${stats.unchangedLines === 1 ? '' : 's'} (${stats.similarity}% textual similarity${ignoreWhitespace ? ', whitespace normalized' : ''}). Textual comparison does not determine functional equivalence.`
  };

  const card2 =
    stats.removedLines > 0
      ? {
          id: 'lines-removed',
          tone: 'coral',
          icon: 'trash',
          title: `${stats.removedLines} line${stats.removedLines === 1 ? ' was' : 's were'} removed`,
          description: `Removed from Original at line${stats.removedLines === 1 ? '' : 's'} ${formatAffectedLines(originalLineMap, 'removed')} (out of ${originalLineCount} original line${originalLineCount === 1 ? '' : 's'}).`
        }
      : {
          id: 'no-lines-removed',
          tone: 'coral',
          icon: 'trash',
          title: 'No lines were removed',
          description: `All ${originalLineCount} original line${originalLineCount === 1 ? '' : 's'} remain intact in Modified with 0 deletions.`
        };

  const card3 =
    stats.addedLines > 0
      ? {
          id: 'lines-added',
          tone: 'mint',
          icon: 'plus',
          title: `${stats.addedLines} line${stats.addedLines === 1 ? ' was' : 's were'} added`,
          description: `Added in Modified at line${stats.addedLines === 1 ? '' : 's'} ${formatAffectedLines(modifiedLineMap, 'added')}, bringing Modified to ${modifiedLineCount} total line${modifiedLineCount === 1 ? '' : 's'}.`
        }
      : {
          id: 'no-lines-added',
          tone: 'mint',
          icon: 'plus',
          title: 'No lines were added',
          description: `Modified contains ${modifiedLineCount} total line${modifiedLineCount === 1 ? '' : 's'} with 0 newly inserted lines.`
        };

  return [card1, card2, card3];
}
