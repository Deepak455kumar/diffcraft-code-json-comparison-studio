/**
 * Input safety limits for browser-only diff processing.
 * Prevents pathological inputs from freezing the main thread.
 */
export const MAX_EDITOR_BYTES = 200 * 1024; // 200 KiB per editor
export const MAX_LINE_COUNT = 12000; // Guard against extreme line counts in browser memory
export const MAX_JSON_DEPTH = 64; // Guard against deeply nested JSON bombs

const textEncoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;

/**
 * Returns exact UTF-8 byte length of a string.
 * @param {string} value
 * @returns {number}
 */
export function getByteLength(value) {
  const text = typeof value === 'string' ? value : '';
  if (textEncoder) {
    return textEncoder.encode(text).byteLength;
  }
  return unescape(encodeURIComponent(text)).length;
}

/**
 * Formats byte count into human-readable KiB string.
 * @param {number} bytes
 * @returns {string}
 */
export function formatBytes(bytes) {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  return `${(bytes / 1024).toFixed(1)} KiB`;
}

/**
 * Validates Original and Modified inputs against size and line limits.
 * @param {string} original
 * @param {string} modified
 * @returns {{ valid: boolean, error: string | null, originalBytes: number, modifiedBytes: number }}
 */
export function validateInputLimits(original, modified) {
  const safeOriginal = typeof original === 'string' ? original : '';
  const safeModified = typeof modified === 'string' ? modified : '';

  const originalBytes = getByteLength(safeOriginal);
  const modifiedBytes = getByteLength(safeModified);

  if (originalBytes > MAX_EDITOR_BYTES) {
    return {
      valid: false,
      error: `Original input exceeds the ${formatBytes(MAX_EDITOR_BYTES)} safety limit (${formatBytes(originalBytes)}). Reduce input size before comparing.`,
      originalBytes,
      modifiedBytes
    };
  }

  if (modifiedBytes > MAX_EDITOR_BYTES) {
    return {
      valid: false,
      error: `Modified input exceeds the ${formatBytes(MAX_EDITOR_BYTES)} safety limit (${formatBytes(modifiedBytes)}). Reduce input size before comparing.`,
      originalBytes,
      modifiedBytes
    };
  }

  const originalLineEstimate = safeOriginal.length === 0 ? 0 : safeOriginal.split(/\r\n|\r|\n/).length;
  const modifiedLineEstimate = safeModified.length === 0 ? 0 : safeModified.split(/\r\n|\r|\n/).length;

  if (originalLineEstimate > MAX_LINE_COUNT || modifiedLineEstimate > MAX_LINE_COUNT) {
    return {
      valid: false,
      error: `Input exceeds the ${MAX_LINE_COUNT.toLocaleString()}-line browser processing limit. Split the file into smaller sections to compare safely.`,
      originalBytes,
      modifiedBytes
    };
  }

  return {
    valid: true,
    error: null,
    originalBytes,
    modifiedBytes
  };
}
