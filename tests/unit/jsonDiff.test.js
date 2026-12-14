import { describe, expect, it } from 'vitest';
import { compareJsonDocuments } from '../../src/engine/jsonDiff.js';
import { generateChangeInsights } from '../../src/engine/insights.js';
import { buildExportArtifact, sanitizeExportFilename } from '../../src/engine/exporter.js';
import { compareLines } from '../../src/engine/lineDiff.js';

describe('JSON Structural Comparison Engine', () => {
  it('1. reports 0 changes and 100% structural similarity for identical JSON', () => {
    const doc = JSON.stringify({ service: 'diffcraft', port: 5173, active: true });
    const result = compareJsonDocuments(doc, doc);

    expect(result.ok).toBe(true);
    expect(result.stats.totalChanges).toBe(0);
    expect(result.stats.similarity).toBe(100);
  });

  it('2. detects added object properties', () => {
    const orig = JSON.stringify({ name: 'Alex' });
    const mod = JSON.stringify({ name: 'Alex', role: 'Engineer' });
    const result = compareJsonDocuments(orig, mod);

    expect(result.ok).toBe(true);
    expect(result.stats.addedCount).toBe(1);
    expect(result.changes[0]).toMatchObject({
      kind: 'added',
      path: '$.role',
      afterPreview: '"Engineer"'
    });
  });

  it('3. detects removed object properties', () => {
    const orig = JSON.stringify({ name: 'Alex', legacyFlag: false });
    const mod = JSON.stringify({ name: 'Alex' });
    const result = compareJsonDocuments(orig, mod);

    expect(result.ok).toBe(true);
    expect(result.stats.removedCount).toBe(1);
    expect(result.changes[0]).toMatchObject({
      kind: 'removed',
      path: '$.legacyFlag',
      beforePreview: 'false'
    });
  });

  it('4 & 6. detects changed primitive values and array additions (specification Alex example)', () => {
    const orig = JSON.stringify({
      name: 'Alex',
      age: 21,
      skills: ['Python', 'SQL']
    });
    const mod = JSON.stringify({
      name: 'Alex',
      age: 22,
      skills: ['Python', 'SQL', 'React']
    });

    const result = compareJsonDocuments(orig, mod);
    expect(result.ok).toBe(true);
    expect(result.stats.totalChanges).toBe(2);

    const ageChange = result.changes.find((c) => c.path === '$.age');
    expect(ageChange).toMatchObject({
      kind: 'changed',
      beforePreview: '21',
      afterPreview: '22'
    });

    const skillAddition = result.changes.find((c) => c.path === '$.skills[2]');
    expect(skillAddition).toMatchObject({
      kind: 'added',
      afterPreview: '"React"'
    });
  });

  it('5. detects deeply nested object differences and empty containers', () => {
    const orig = JSON.stringify({
      server: { tls: { enabled: true, minVersion: '1.2' }, headers: {} },
      list: []
    });
    const mod = JSON.stringify({
      server: { tls: { enabled: true, minVersion: '1.3' }, headers: {} },
      list: []
    });

    const result = compareJsonDocuments(orig, mod);
    expect(result.ok).toBe(true);
    expect(result.stats.totalChanges).toBe(1);
    expect(result.stats.nestedChangeCount).toBe(1);
    expect(result.changes[0].path).toBe('$.server.tls.minVersion');
  });

  it('7. handles null values accurately against null and non-null types', () => {
    const bothNull = compareJsonDocuments('{"token": null}', '{"token": null}');
    expect(bothNull.stats.totalChanges).toBe(0);

    const nullToString = compareJsonDocuments('{"token": null}', '{"token": "local"}');
    expect(nullToString.stats.typeChangedCount).toBe(1);
    expect(nullToString.changes[0]).toMatchObject({
      kind: 'type-changed',
      path: '$.token',
      beforeType: 'null',
      afterType: 'string'
    });
  });

  it('8. reports invalid JSON syntax clearly without throwing', () => {
    const broken = '{\n  "name": "Alex",\n  "age": \n}';
    const result = compareJsonDocuments(broken, '{"name": "Alex"}');

    expect(result.ok).toBe(false);
    expect(result.originalError).toMatch(/Original JSON parse error/i);
    expect(result.modifiedError).toBeNull();
  });

  it('9. detects value type changes across primitives, objects, and arrays', () => {
    const orig = JSON.stringify({ retries: '3', payload: [] });
    const mod = JSON.stringify({ retries: 3, payload: {} });
    const result = compareJsonDocuments(orig, mod);

    expect(result.ok).toBe(true);
    expect(result.stats.typeChangedCount).toBe(2);
  });

  it('10. treats object property order as irrelevant', () => {
    const orig = '{"z": 1, "a": {"second": true, "first": false}}';
    const mod = '{\n  "a": {\n    "first": false,\n    "second": true\n  },\n  "z": 1\n}';

    const result = compareJsonDocuments(orig, mod);
    expect(result.ok).toBe(true);
    expect(result.stats.totalChanges).toBe(0);
    expect(result.stats.similarity).toBe(100);
  });

  it('11. prevents prototype pollution when untrusted JSON contains __proto__ or constructor keys', () => {
    const untrustedA = '{"__proto__": {"polluted": "yes"}, "constructor": {"prototype": {"hacked": true}}}';
    const untrustedB = '{"__proto__": {"polluted": "updated"}, "constructor": {"prototype": {"hacked": true}}}';

    const result = compareJsonDocuments(untrustedA, untrustedB);

    expect(result.ok).toBe(true);
    expect(({}).polluted).toBeUndefined();
    expect(({}).hacked).toBeUndefined();
    expect(Object.prototype.polluted).toBeUndefined();
    expect(result.changes[0].path).toBe('$["__proto__"].polluted');
  });
});

describe('Deterministic Insights & Safe Export', () => {
  it('generates evidence-based insights and valid export artifacts', () => {
    const lineResult = compareLines('a\nb', 'a\nc');
    const insights = generateChangeInsights({ mode: 'code', language: 'javascript', lineResult });

    expect(insights.length).toBe(3);
    expect(insights[0].title).toMatch(/modified region/i);

    const diffExport = buildExportArtifact({
      mode: 'code',
      language: 'javascript',
      ignoreWhitespace: false,
      originalText: 'a\nb',
      modifiedText: 'a\nc',
      originalLabel: '../unsafe/v1.js',
      modifiedLabel: 'v2.js',
      lineResult
    });

    expect(diffExport.filename).toBe('diffcraft-code-javascript.diff');
    expect(diffExport.content).toContain('Security Notice');
    expect(diffExport.content).toContain('@@');
    expect(sanitizeExportFilename('../../etc/passwd')).toBe('etc-passwd');
  });
});
