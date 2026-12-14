import { describe, expect, it } from 'vitest';
import {
  calculateLineSimilarity,
  compareLines,
  normalizeLineWhitespace,
  splitNormalizedLines
} from '../../src/engine/lineDiff.js';
import { MAX_EDITOR_BYTES } from '../../src/engine/limits.js';

describe('Line Diff Engine (Myers diff)', () => {
  it('1. produces zero changes and 100% similarity for identical text', () => {
    const sample = 'alpha\nbeta\ngamma';
    const result = compareLines(sample, sample);

    expect(result.ok).toBe(true);
    expect(result.stats.linesChanged).toBe(0);
    expect(result.stats.addedLines).toBe(0);
    expect(result.stats.removedLines).toBe(0);
    expect(result.stats.unchangedLines).toBe(3);
    expect(result.stats.similarity).toBe(100);
  });

  it('2. handles empty inputs and single-empty side properly', () => {
    const bothEmpty = compareLines('', '');
    expect(bothEmpty.ok).toBe(true);
    expect(bothEmpty.originalLineCount).toBe(0);
    expect(bothEmpty.modifiedLineCount).toBe(0);
    expect(bothEmpty.stats.linesChanged).toBe(0);
    expect(bothEmpty.stats.similarity).toBe(100);

    const fromEmpty = compareLines('', 'line one\nline two');
    expect(fromEmpty.ok).toBe(true);
    expect(fromEmpty.stats.addedLines).toBe(2);
    expect(fromEmpty.stats.removedLines).toBe(0);
    expect(fromEmpty.stats.similarity).toBe(0);

    const toEmpty = compareLines('only line', '');
    expect(toEmpty.ok).toBe(true);
    expect(toEmpty.stats.removedLines).toBe(1);
    expect(toEmpty.stats.addedLines).toBe(0);
    expect(toEmpty.stats.similarity).toBe(0);
  });

  it('3. detects added lines accurately and creates left-side alignment placeholders', () => {
    const original = 'first\nthird';
    const modified = 'first\nsecond\nthird';
    const result = compareLines(original, modified);

    expect(result.stats.addedLines).toBe(1);
    expect(result.stats.removedLines).toBe(0);
    expect(result.stats.unchangedLines).toBe(2);
    expect(result.modifiedLineMap.get(2)).toBe('added');

    const addedRow = result.sideBySideRows[1];
    expect(addedRow.left.type).toBe('placeholder');
    expect(addedRow.right.type).toBe('added');
    expect(addedRow.right.content).toBe('second');
  });

  it('4. detects removed lines accurately and creates right-side alignment placeholders', () => {
    const original = 'header\ndeprecated\nfooter';
    const modified = 'header\nfooter';
    const result = compareLines(original, modified);

    expect(result.stats.removedLines).toBe(1);
    expect(result.stats.addedLines).toBe(0);
    expect(result.originalLineMap.get(2)).toBe('removed');

    const removedRow = result.sideBySideRows[1];
    expect(removedRow.left.type).toBe('removed');
    expect(removedRow.left.content).toBe('deprecated');
    expect(removedRow.right.type).toBe('placeholder');
  });

  it('5. detects replaced lines accurately on the specification greet() example', () => {
    const original = [
      'function greet(name) {',
      '  return "Hello " + name;',
      '}'
    ].join('\n');

    const modified = [
      'function greet(name) {',
      '  return `Hello, ${name}!`;',
      '}'
    ].join('\n');

    const result = compareLines(original, modified);
    expect(result.stats.removedLines).toBe(1);
    expect(result.stats.addedLines).toBe(1);
    expect(result.stats.unchangedLines).toBe(2);
    expect(result.stats.linesChanged).toBe(2);
    expect(result.stats.replacedBlocks).toBe(1);
    expect(result.originalLineMap.get(2)).toBe('removed');
    expect(result.modifiedLineMap.get(2)).toBe('added');
    // Similarity = 2 * 2 / (3 + 3) * 100 = 67%
    expect(result.stats.similarity).toBe(67);
  });

  it('6. aligns repeated lines using Myers shortest edit script instead of naive index matching', () => {
    const original = ['item', 'item', 'anchor', 'item'].join('\n');
    const modified = ['inserted', 'item', 'item', 'anchor', 'item'].join('\n');

    const result = compareLines(original, modified);
    expect(result.stats.addedLines).toBe(1);
    expect(result.stats.removedLines).toBe(0);
    expect(result.stats.unchangedLines).toBe(4);
  });

  it('7. normalizes CRLF, CR, and LF newline differences consistently', () => {
    const crlf = 'line 1\r\nline 2\r\nline 3';
    const lf = 'line 1\nline 2\nline 3';
    const cr = 'line 1\rline 2\rline 3';

    expect(splitNormalizedLines(crlf)).toEqual(['line 1', 'line 2', 'line 3']);
    expect(compareLines(crlf, lf).stats.linesChanged).toBe(0);
    expect(compareLines(cr, lf).stats.linesChanged).toBe(0);
  });

  it('8. supports Ignore Whitespace while preserving unedited content in rows', () => {
    const original = 'function sum(a, b) {\n  return a + b;\n}';
    const modified = '  function   sum(a, b) {  \n\treturn a +   b;\n}';

    const strictResult = compareLines(original, modified, { ignoreWhitespace: false });
    expect(strictResult.stats.linesChanged).toBe(4);

    const relaxedResult = compareLines(original, modified, { ignoreWhitespace: true });
    expect(relaxedResult.stats.linesChanged).toBe(0);
    expect(relaxedResult.whitespaceCollapsedChanges).toBe(true);
    expect(relaxedResult.stats.similarity).toBe(100);

    // Ensure raw text is preserved on each side
    expect(relaxedResult.sideBySideRows[0].left.content).toBe('function sum(a, b) {');
    expect(relaxedResult.sideBySideRows[0].right.content).toBe('  function   sum(a, b) {  ');
    expect(normalizeLineWhitespace('  let\tx =   10;  ')).toBe('let x = 10;');
  });

  it('9. computes deterministic textual similarity scores', () => {
    expect(calculateLineSimilarity(0, 0, 0)).toBe(100);
    expect(calculateLineSimilarity(0, 4, 4)).toBe(0);
    expect(calculateLineSimilarity(3, 5, 5)).toBe(60);
    expect(calculateLineSimilarity(11, 12, 14)).toBe(85);
  });

  it('10. processes large inputs within limits and rejects inputs above 200 KiB safely', () => {
    const linesA = Array.from({ length: 1500 }, (_, i) => `const row_${i} = ${i};`).join('\n');
    const linesB = Array.from({ length: 1500 }, (_, i) =>
      i % 150 === 0 ? `const row_${i} = ${i + 1};` : `const row_${i} = ${i};`
    ).join('\n');

    const largeOk = compareLines(linesA, linesB);
    expect(largeOk.ok).toBe(true);
    expect(largeOk.stats.addedLines).toBe(10);
    expect(largeOk.stats.removedLines).toBe(10);

    const oversized = 'x'.repeat(MAX_EDITOR_BYTES + 128);
    const rejected = compareLines(oversized, 'small');
    expect(rejected.ok).toBe(false);
    expect(rejected.error).toMatch(/safety limit/i);
  });
});
