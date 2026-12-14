/**
 * Synthetic, secret-free sample comparison datasets for DiffCraft v0.1.0.
 * Includes:
 * 1. JavaScript code comparison matching the approved visual reference (`calculateTotal` refactor)
 * 2. Plain text release-notes / specification comparison
 * 3. JSON structural application configuration comparison with nested & array changes
 * 4. Additional quick examples for the Examples section (Python & TypeScript)
 */

export const SAMPLE_DATASETS = {
  code: {
    id: 'sample-js-total',
    title: 'Cart Total Calculation Refactor',
    subtitle: 'Imperative loop vs Array.reduce() implementation',
    mode: 'code',
    language: 'javascript',
    originalBadge: 'v1.js',
    modifiedBadge: 'v2.js',
    original: [
      '// Calculate total price for a list of items',
      'function calculateTotal(items) {',
      '  let total = 0;',
      '  for (const item of items) {',
      '    total += item.price * item.quantity;',
      '  }',
      '  return total;',
      '}',
      '',
      'const items = [',
      "  { name: 'Keyboard', price: 49.99, quantity: 2 },",
      '];'
    ].join('\n'),
    modified: [
      '// Calculate total price for a list of items',
      'function calculateTotal(items) {',
      '  return items.reduce(',
      '    (total, item) => total + item.price * item.quantity,',
      '    0',
      '  );',
      '}',
      '',
      '// Example usage',
      'const items = [',
      "  { name: 'Keyboard', price: 49.99, quantity: 2 },",
      "  { name: 'Mouse', price: 24.99, quantity: 1 }",
      '];',
      "console.log('Total:', calculateTotal(items));"
    ].join('\n')
  },
  text: {
    id: 'sample-text-release',
    title: 'Release Checklist Update',
    subtitle: 'Plain text operational checklist comparison',
    mode: 'text',
    language: 'plaintext',
    originalBadge: 'draft-v1.txt',
    modifiedBadge: 'draft-v2.txt',
    original: [
      'DiffCraft Release Readiness Checklist',
      '=====================================',
      '1. Run unit tests for Myers line diff engine.',
      '2. Validate JSON parser error reporting on malformed payloads.',
      '3. Review keyboard navigation across toolbar switches.',
      '4. Confirm local-only processing notice in footer.',
      '5. Export draft comparison summary.'
    ].join('\n'),
    modified: [
      'DiffCraft Release Readiness Checklist',
      '=====================================',
      '1. Run unit tests for Myers line diff engine.',
      '2. Validate prototype-safe JSON structural comparison.',
      '3. Verify Light and Dark theme contrast and persistence.',
      '4. Review keyboard navigation across toolbar switches.',
      '5. Confirm local-only processing notice in footer.',
      '6. Verify Unified and Side-by-Side views on mobile viewports.',
      '7. Export final unified diff report.'
    ].join('\n')
  },
  json: {
    id: 'sample-json-config',
    title: 'Workspace Feature Configuration',
    subtitle: 'Nested JSON settings, type updates, and array additions',
    mode: 'json',
    language: 'json',
    originalBadge: 'config.v1.json',
    modifiedBadge: 'config.v2.json',
    original: JSON.stringify(
      {
        appName: 'DiffCraft Studio',
        version: '0.1.0-beta',
        maxEditorKiB: 128,
        offlineOnly: true,
        theme: {
          defaultMode: 'light',
          accent: 'violet',
          legacyHighContrast: false
        },
        supportedModes: ['text', 'code'],
        timeoutMs: '3000'
      },
      null,
      2
    ),
    modified: JSON.stringify(
      {
        appName: 'DiffCraft Studio',
        version: '0.1.0',
        offlineOnly: true,
        maxEditorKiB: 200,
        theme: {
          defaultMode: 'light',
          accent: 'teal-violet',
          reducedMotion: 'respect-system'
        },
        supportedModes: ['text', 'code', 'json'],
        timeoutMs: 1500
      },
      null,
      2
    )
  }
};

export const EXTRA_EXAMPLES = [
  {
    id: 'example-js',
    badge: 'JavaScript',
    ...SAMPLE_DATASETS.code
  },
  {
    id: 'example-json',
    badge: 'JSON Config',
    ...SAMPLE_DATASETS.json
  },
  {
    id: 'example-text',
    badge: 'Plain Text',
    ...SAMPLE_DATASETS.text
  },
  {
    id: 'example-python',
    badge: 'Python',
    title: 'Python Batch Normalizer',
    subtitle: 'List comprehension & guard clause update',
    mode: 'code',
    language: 'python',
    originalBadge: 'normalize_v1.py',
    modifiedBadge: 'normalize_v2.py',
    original: [
      'def normalize_scores(values):',
      '    cleaned = []',
      '    for value in values:',
      '        if value is not None:',
      '            cleaned.append(round(value, 2))',
      '    return cleaned'
    ].join('\n'),
    modified: [
      'def normalize_scores(values):',
      '    if not values:',
      '        return []',
      '    return [round(v, 2) for v in values if v is not None]'
    ].join('\n')
  }
];

export const LANGUAGE_OPTIONS = [
  { value: 'javascript', label: 'JavaScript', short: 'JS', color: '#facc15', textColor: '#1e1b4b', ext: 'js' },
  { value: 'typescript', label: 'TypeScript', short: 'TS', color: '#38bdf8', textColor: '#0f172a', ext: 'ts' },
  { value: 'python', label: 'Python', short: 'PY', color: '#34d399', textColor: '#064e3b', ext: 'py' },
  { value: 'html', label: 'HTML', short: 'HT', color: '#fb7185', textColor: '#4c0519', ext: 'html' },
  { value: 'css', label: 'CSS', short: 'CS', color: '#a78bfa', textColor: '#1e1b4b', ext: 'css' },
  { value: 'json', label: 'JSON', short: '{}', color: '#2dd4bf', textColor: '#042f2e', ext: 'json' },
  { value: 'plaintext', label: 'Plain Text', short: 'TX', color: '#cbd5e1', textColor: '#1e293b', ext: 'txt' }
];
