# DiffCraft — Software Testing Guide (`TESTING.md`)

DiffCraft v0.1.0 uses a two-tier automated verification suite:

1. **Vitest + React Testing Library (`tests/unit/`)** — Fast deterministic verification of diff algorithms, JSON security, edge cases, and React component interactions.
2. **Playwright (`tests/e2e/`)** — Real Chromium browser verification of CodeMirror 6 editing, theme persistence, file downloads, and responsive geometry across 7 viewports.

---

## 1. Running the Test Suites

```bash
# 1. Execute all unit & component integration tests
npm test

# 2. Build production bundle and run Playwright browser tests
npm run build
npm run test:e2e
```

---

## 2. Unit & Component Test Coverage (`27` Tests across `3` Suites)

### `tests/unit/lineDiff.test.js` (10 Tests)
1. Identical text produces `0` changed lines and `100%` textual similarity.
2. Empty inputs (`""` vs `""`, `""` vs text, text vs `""`) return accurate counts and similarity (`100%` or `0%`).
3. Added lines are detected and paired with left-side visual alignment placeholders.
4. Removed lines are detected and paired with right-side visual alignment placeholders.
5. Replaced regions (`greet()` specification test) identify exact removed/added lines and `67%` similarity.
6. Repeated lines align via Myers shortest edit script rather than naive index comparison.
7. CRLF (`\r\n`), CR (`\r`), and LF (`\n`) newline conventions normalize consistently.
8. Ignore Whitespace trims outer spaces/tabs and collapses internal horizontal whitespace while preserving raw line strings.
9. Textual similarity formula rounds deterministically across boundary ratios.
10. Large inputs (`1,500` lines) compare cleanly within limits, while inputs exceeding `200 KiB` return a structured limit error.

### `tests/unit/jsonDiff.test.js` (11 Tests)
1. Identical JSON yields `0` structural differences and `100%` structural similarity.
2. Added object properties report exact JSONPaths (`$.role`).
3. Removed object properties report exact JSONPaths (`$.legacyFlag`).
4. Changed primitive values and array additions (`Alex` specification test: `$.age` `21 → 22`, `$.skills[2]` `"React"`) are detected accurately.
5. Deeply nested object changes (`$.server.tls.minVersion`) and empty `{}` / `[]` containers are handled.
6. Array index additions and removals are tracked deterministically.
7. `null` values compare accurately against `null` and non-null types.
8. Malformed JSON inputs return descriptive parse error messages without uncaught exceptions.
9. Value type changes (`string` ↔ `number`, `array` ↔ `object`, `null` ↔ `string`) are classified as `type-changed`.
10. Object property ordering differences produce `0` structural changes and `100%` similarity.
11. Untrusted JSON keys (`__proto__`, `constructor`, `prototype`) are isolated inside `Map` nodes without polluting `Object.prototype`, producing safe bracketed paths (`$["__proto__"].polluted`).
- Plus deterministic Change Insights and filename-sanitized export verification.

### `tests/unit/App.test.jsx` (6 Tests)
- Verifies initial render, brand header, hero headline, dynamic diff counts, and local-processing privacy footer.
- Verifies Light/Dark theme toggle and confirms `localStorage` contains only `diffcraft-theme` (zero user content stored).
- Verifies mode switching preserves content and `Load Sample` populates valid JSON structural results.
- Verifies custom edits trigger the accessible overwrite confirmation dialog on both Header and Toolbar `Load Sample` buttons.
- Verifies `Side by Side` switch toggles cleanly into `Unified Diff` view.
- Verifies `Export Diff` creates a local `Blob` download and displays the sensitive-data security reminder.

---

## 3. End-to-End Browser & Viewport Suite (`tests/e2e/diffcraft.spec.js`)

Playwright launches the compiled production bundle (`vite preview` on `http://127.0.0.1:4173`) in Chromium and verifies:

- Light Mode default render, Dark Mode toggle, persistence across `page.reload()`, and `localStorage` key audit.
- Live typing into CodeMirror 6 `Original` and `Modified` editors, `Text` and `Code` modes, language switching (`Python`), `Compare` button execution, statistics updates, and `Ignore Whitespace` recalculation.
- `JSON` mode sample loading, invalid JSON error alert display, and key-order invariance (`{"b":2,"a":1}` vs pretty-printed `{"a":1,"b":2}`).
- `Side by Side` → `Unified Diff` switching and verified browser `download` event (`diffcraft-code-javascript.diff`) on clicking `Export Diff`.
- Zero horizontal page overflow (`document.documentElement.scrollWidth <= window.innerWidth + 1`) across all **7 required viewports**:
  - `1920 × 1080` (Full HD Desktop)
  - `1600 × 900` (Widescreen Laptop)
  - `1366 × 768` (Standard Laptop)
  - `1024 × 768` (Landscape Tablet)
  - `768 × 1024` (Portrait Tablet)
  - `390 × 844` (Modern Mobile)
  - `320 × 700` (Compact Mobile)
