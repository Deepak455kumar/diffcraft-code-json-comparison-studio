import { MAX_JSON_DEPTH, validateInputLimits } from './limits.js';

const IDENTIFIER_PATTERN = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

/**
 * Classifies a parsed JSON value into its exact JSON data type.
 * @param {unknown} value
 * @returns {'null' | 'array' | 'object' | 'string' | 'number' | 'boolean'}
 */
export function getJsonType(value) {
  if (value === null) {
    return 'null';
  }
  if (Array.isArray(value)) {
    return 'array';
  }
  return /** @type {'object' | 'string' | 'number' | 'boolean'} */ (typeof value);
}

/**
 * Builds a deterministic, unambiguous JSONPath expression (`$.user.age`, `$.skills[2]`, `$["__proto__"]`).
 * Never evaluates keys as expressions.
 * @param {string} basePath
 * @param {string | number} segment
 * @param {boolean} isArrayIndex
 * @returns {string}
 */
export function buildJsonPath(basePath, segment, isArrayIndex = false) {
  if (isArrayIndex) {
    return `${basePath}[${segment}]`;
  }
  const key = String(segment);
  if (
    IDENTIFIER_PATTERN.test(key) &&
    key !== '__proto__' &&
    key !== 'prototype' &&
    key !== 'constructor'
  ) {
    return `${basePath}.${key}`;
  }
  return `${basePath}[${JSON.stringify(key)}]`;
}

/**
 * Converts a parsed JSON structure into prototype-safe containers (`Map` for objects, `Array` for arrays)
 * so untrusted keys such as `__proto__`, `constructor`, or `prototype` can never trigger setters or
 * pollute `Object.prototype`.
 *
 * @param {unknown} node
 * @param {number} [depth]
 * @returns {unknown}
 */
export function toSafeJsonNode(node, depth = 0) {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error(`JSON nesting exceeds maximum safe depth of ${MAX_JSON_DEPTH} levels.`);
  }

  if (node === null || typeof node !== 'object') {
    return node;
  }

  if (Array.isArray(node)) {
    return node.map((item) => toSafeJsonNode(item, depth + 1));
  }

  const safeMap = new Map();
  const ownKeys = Object.getOwnPropertyNames(node).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

  for (const key of ownKeys) {
    const descriptor = Object.getOwnPropertyDescriptor(node, key);
    if (descriptor && Object.prototype.hasOwnProperty.call(descriptor, 'value')) {
      safeMap.set(key, toSafeJsonNode(descriptor.value, depth + 1));
    }
  }

  return safeMap;
}

/**
 * Serializes a safe JSON node (`Map`, `Array`, or primitive) into a compact display preview string.
 * @param {unknown} safeNode
 * @param {number} [maxLength]
 * @returns {string}
 */
export function formatSafeJsonValue(safeNode, maxLength = 96) {
  const raw = serializeSafeJsonNode(safeNode);
  if (raw.length <= maxLength) {
    return raw;
  }
  return `${raw.slice(0, maxLength - 1)}…`;
}

function serializeSafeJsonNode(safeNode) {
  if (safeNode instanceof Map) {
    const parts = [];
    for (const [k, v] of safeNode.entries()) {
      parts.push(`${JSON.stringify(k)}: ${serializeSafeJsonNode(v)}`);
    }
    return `{${parts.join(', ')}}`;
  }
  if (Array.isArray(safeNode)) {
    return `[${safeNode.map((item) => serializeSafeJsonNode(item)).join(', ')}]`;
  }
  return JSON.stringify(safeNode);
}

/**
 * Pretty-prints a safe JSON node (`Map`, `Array`, or primitive) with deterministic sorted object keys.
 * Useful for canonical inspection without prototype pollution risk.
 * @param {unknown} safeNode
 * @param {number} [indent]
 * @returns {string}
 */
export function prettyPrintSafeJson(safeNode, indent = 0) {
  const pad = '  '.repeat(indent);
  const childPad = '  '.repeat(indent + 1);

  if (safeNode instanceof Map) {
    if (safeNode.size === 0) {
      return '{}';
    }
    const entries = [];
    for (const [key, value] of safeNode.entries()) {
      entries.push(`${childPad}${JSON.stringify(key)}: ${prettyPrintSafeJson(value, indent + 1)}`);
    }
    return `{\n${entries.join(',\n')}\n${pad}}`;
  }

  if (Array.isArray(safeNode)) {
    if (safeNode.length === 0) {
      return '[]';
    }
    const items = safeNode.map((item) => `${childPad}${prettyPrintSafeJson(item, indent + 1)}`);
    return `[\n${items.join(',\n')}\n${pad}]`;
  }

  return JSON.stringify(safeNode);
}

function getSafeNodeType(safeNode) {
  if (safeNode === null) {
    return 'null';
  }
  if (safeNode instanceof Map) {
    return 'object';
  }
  if (Array.isArray(safeNode)) {
    return 'array';
  }
  return typeof safeNode;
}

/**
 * Counts terminal structural units in a safe JSON subtree for deterministic structural similarity.
 * Empty objects `{}` and empty arrays `[]` count as 1 terminal container unit;
 * non-empty containers sum the terminal units of their children.
 * @param {unknown} safeNode
 * @returns {number}
 */
function countStructuralUnits(safeNode) {
  if (safeNode instanceof Map) {
    if (safeNode.size === 0) {
      return 1;
    }
    let sum = 0;
    for (const child of safeNode.values()) {
      sum += countStructuralUnits(child);
    }
    return sum;
  }
  if (Array.isArray(safeNode)) {
    if (safeNode.length === 0) {
      return 1;
    }
    let sum = 0;
    for (const item of safeNode) {
      sum += countStructuralUnits(item);
    }
    return sum;
  }
  return 1;
}

/**
 * Parses raw JSON safely and produces a human-friendly error message (with line/column if available).
 * @param {string} raw
 * @param {'Original' | 'Modified'} label
 * @returns {{ ok: true, safeRoot: unknown } | { ok: false, error: string }}
 */
export function parseJsonSafely(raw, label) {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    return {
      ok: false,
      error: `${label} JSON is empty. Enter a valid JSON document (for example, {} or []).`
    };
  }

  try {
    const parsed = JSON.parse(raw);
    const safeRoot = toSafeJsonNode(parsed, 0);
    return { ok: true, safeRoot };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid JSON syntax.';
    const posMatch = message.match(/position\s+(\d+)/i);
    if (posMatch) {
      const offset = Number(posMatch[1]);
      if (!Number.isNaN(offset) && offset >= 0 && offset <= raw.length) {
        const prefix = raw.slice(0, offset);
        const lines = prefix.split(/\r\n|\r|\n/);
        const line = lines.length;
        const column = lines[lines.length - 1].length + 1;
        return {
          ok: false,
          error: `${label} JSON parse error at line ${line}, column ${column}: ${message}`
        };
      }
    }
    return {
      ok: false,
      error: `${label} JSON parse error: ${message}`
    };
  }
}

/**
 * Compares two JSON documents structurally and deterministically.
 * - Object key ordering is ignored.
 * - Array elements are compared by index.
 * - Prototype pollution is prevented via Map-backed safe nodes.
 * - Structural similarity uses:
 *   `Similarity = (2 * matchedUnits) / (originalUnits + modifiedUnits) * 100`
 *
 * @param {string} originalRaw
 * @param {string} modifiedRaw
 */
export function compareJsonDocuments(originalRaw, modifiedRaw) {
  const limitCheck = validateInputLimits(originalRaw, modifiedRaw);
  if (!limitCheck.valid) {
    return {
      ok: false,
      error: limitCheck.error,
      originalError: null,
      modifiedError: null,
      changes: [],
      canonicalOriginal: '',
      canonicalModified: '',
      stats: {
        totalChanges: 0,
        addedCount: 0,
        removedCount: 0,
        changedCount: 0,
        typeChangedCount: 0,
        nestedChangeCount: 0,
        arrayChangeCount: 0,
        matchedUnits: 0,
        originalUnits: 0,
        modifiedUnits: 0,
        similarity: 0,
        similarityKind: 'structural'
      }
    };
  }

  const origParsed = parseJsonSafely(originalRaw, 'Original');
  const modParsed = parseJsonSafely(modifiedRaw, 'Modified');

  if (!origParsed.ok || !modParsed.ok) {
    const errors = [];
    if (!origParsed.ok) errors.push(origParsed.error);
    if (!modParsed.ok) errors.push(modParsed.error);
    return {
      ok: false,
      error: errors.join(' '),
      originalError: origParsed.ok ? null : origParsed.error,
      modifiedError: modParsed.ok ? null : modParsed.error,
      changes: [],
      canonicalOriginal: '',
      canonicalModified: '',
      stats: {
        totalChanges: 0,
        addedCount: 0,
        removedCount: 0,
        changedCount: 0,
        typeChangedCount: 0,
        nestedChangeCount: 0,
        arrayChangeCount: 0,
        matchedUnits: 0,
        originalUnits: 0,
        modifiedUnits: 0,
        similarity: 0,
        similarityKind: 'structural'
      }
    };
  }

  const changes = [];
  let matchedUnits = 0;

  const originalUnits = countStructuralUnits(origParsed.safeRoot);
  const modifiedUnits = countStructuralUnits(modParsed.safeRoot);

  /**
   * @param {unknown} left
   * @param {unknown} right
   * @param {string} path
   * @param {number} depth
   * @param {'root' | 'property' | 'array-item'} containerContext
   */
  function walk(left, right, path, depth, containerContext) {
    const leftType = getSafeNodeType(left);
    const rightType = getSafeNodeType(right);

    if (leftType !== rightType) {
      changes.push({
        kind: 'type-changed',
        path,
        depth,
        context: containerContext,
        beforeType: leftType,
        afterType: rightType,
        beforePreview: formatSafeJsonValue(left),
        afterPreview: formatSafeJsonValue(right)
      });
      return;
    }

    if (leftType === 'object') {
      const leftMap = /** @type {Map<string, unknown>} */ (left);
      const rightMap = /** @type {Map<string, unknown>} */ (right);

      if (leftMap.size === 0 && rightMap.size === 0) {
        matchedUnits += 1;
        return;
      }

      const keySet = new Set([...leftMap.keys(), ...rightMap.keys()]);
      const sortedKeys = [...keySet].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

      for (const key of sortedKeys) {
        const childPath = buildJsonPath(path, key, false);
        const inLeft = leftMap.has(key);
        const inRight = rightMap.has(key);

        if (inLeft && !inRight) {
          const val = leftMap.get(key);
          changes.push({
            kind: 'removed',
            path: childPath,
            depth: depth + 1,
            context: 'property',
            beforeType: getSafeNodeType(val),
            afterType: null,
            beforePreview: formatSafeJsonValue(val),
            afterPreview: null
          });
        } else if (!inLeft && inRight) {
          const val = rightMap.get(key);
          changes.push({
            kind: 'added',
            path: childPath,
            depth: depth + 1,
            context: 'property',
            beforeType: null,
            afterType: getSafeNodeType(val),
            beforePreview: null,
            afterPreview: formatSafeJsonValue(val)
          });
        } else {
          walk(leftMap.get(key), rightMap.get(key), childPath, depth + 1, 'property');
        }
      }
      return;
    }

    if (leftType === 'array') {
      const leftArr = /** @type {unknown[]} */ (left);
      const rightArr = /** @type {unknown[]} */ (right);

      if (leftArr.length === 0 && rightArr.length === 0) {
        matchedUnits += 1;
        return;
      }

      const maxLen = Math.max(leftArr.length, rightArr.length);
      for (let idx = 0; idx < maxLen; idx += 1) {
        const childPath = buildJsonPath(path, idx, true);
        if (idx >= rightArr.length) {
          const val = leftArr[idx];
          changes.push({
            kind: 'removed',
            path: childPath,
            depth: depth + 1,
            context: 'array-item',
            beforeType: getSafeNodeType(val),
            afterType: null,
            beforePreview: formatSafeJsonValue(val),
            afterPreview: null
          });
        } else if (idx >= leftArr.length) {
          const val = rightArr[idx];
          changes.push({
            kind: 'added',
            path: childPath,
            depth: depth + 1,
            context: 'array-item',
            beforeType: null,
            afterType: getSafeNodeType(val),
            beforePreview: null,
            afterPreview: formatSafeJsonValue(val)
          });
        } else {
          walk(leftArr[idx], rightArr[idx], childPath, depth + 1, 'array-item');
        }
      }
      return;
    }

    // Primitive comparison (string, number, boolean, null)
    // Use Object.is except normalize -0 and +0 as equal in JSON
    const isSame =
      left === right || (typeof left === 'number' && typeof right === 'number' && Number.isNaN(left) && Number.isNaN(right));

    if (isSame) {
      matchedUnits += 1;
    } else {
      changes.push({
        kind: 'changed',
        path,
        depth,
        context: containerContext,
        beforeType: leftType,
        afterType: rightType,
        beforePreview: formatSafeJsonValue(left),
        afterPreview: formatSafeJsonValue(right)
      });
    }
  }

  walk(origParsed.safeRoot, modParsed.safeRoot, '$', 0, 'root');

  let addedCount = 0;
  let removedCount = 0;
  let changedCount = 0;
  let typeChangedCount = 0;
  let nestedChangeCount = 0;
  let arrayChangeCount = 0;

  for (const item of changes) {
    if (item.kind === 'added') addedCount += 1;
    else if (item.kind === 'removed') removedCount += 1;
    else if (item.kind === 'changed') changedCount += 1;
    else if (item.kind === 'type-changed') typeChangedCount += 1;

    if (item.depth > 1) nestedChangeCount += 1;
    if (item.context === 'array-item') arrayChangeCount += 1;
  }

  const totalUnits = originalUnits + modifiedUnits;
  const similarity =
    totalUnits === 0 ? 100 : Math.max(0, Math.min(100, Math.round(((2 * matchedUnits) / totalUnits) * 100)));

  return {
    ok: true,
    error: null,
    originalError: null,
    modifiedError: null,
    changes,
    canonicalOriginal: prettyPrintSafeJson(origParsed.safeRoot),
    canonicalModified: prettyPrintSafeJson(modParsed.safeRoot),
    stats: {
      totalChanges: changes.length,
      addedCount,
      removedCount,
      changedCount,
      typeChangedCount,
      nestedChangeCount,
      arrayChangeCount,
      matchedUnits,
      originalUnits,
      modifiedUnits,
      similarity,
      similarityKind: 'structural'
    }
  };
}
