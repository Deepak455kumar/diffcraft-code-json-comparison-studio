# DiffCraft — Code & JSON Comparison Studio

> **Version:** `0.1.0` (Functional MVP)
> **Tagline:** *See every change. Understand every difference.*
> **Privacy Guarantee:** 100% client-side processing · Zero backend · Zero telemetry · No files uploaded

DiffCraft is a privacy-first, browser-based developer studio for comparing two versions of plain text, source code, or JSON documents. It combines a genuine Myers `O(ND)` line-by-line diff engine with a deterministic, prototype-safe JSON structural analyzer inside a frosted-glass dashboard featuring dual dark-navy CodeMirror 6 editors.

![Approved DiffCraft Reference Design](./docs/design-reference.png)

---

## Features

- **Three Functional Comparison Modes**
  - **Text Mode:** Line-by-line plain text comparison with optional horizontal whitespace normalization.
  - **Code Mode:** Line-by-line source code comparison with real CodeMirror 6 syntax highlighting for **JavaScript**, **TypeScript**, **Python**, **HTML**, **CSS**, **JSON**, and **Plain Text**.
  - **JSON Mode:** Safe structural JSON parsing and deep comparison that normalizes object key order, compares arrays by index, detects value and type changes, and reports exact JSONPath locations (`$.theme.accent`, `$.supportedModes[2]`).
- **Dual Interactive CodeMirror 6 Editors**
  - Full typing, pasting, undo/redo, keyboard navigation, line numbers, horizontal/vertical scrolling, quick clear, and one-click `⇄` swap.
  - Accessible non-color diff markers (`+` and `−`) alongside mint addition and coral removal row highlights.
- **Side-by-Side & Unified Diff Views**
  - **Side-by-Side Mode:** Displays aligned `Original` and `Modified` dark-navy editors using purely visual CodeMirror block spacers that never mutate source text.
  - **Unified Mode:** Interleaves removed, added, and unchanged lines in exact diff order with dual `Orig` / `Mod` line numbers and an expandable inline source editor drawer.
- **Real Ignore Whitespace Option**
  - Trims leading/trailing horizontal spaces and collapses internal runs of spaces/tabs per line during comparison while preserving raw editor text untouched.
- **Live Difference Statistics & Deterministic Change Insights**
  - Real-time counts for changed lines (or JSON structural paths), additions, removals, and documented similarity percentage.
  - Rule-based Change Insights cards derived strictly from diff evidence—never fabricating semantic claims about runtime program behavior.
- **Local Diff Export**
  - Exports standard unified diff reports (`.diff`) for Text/Code comparisons and structured JSON change reports (`.json`) for JSON comparisons directly via browser `Blob` download, complete with a sensitive-data reminder.
- **Light & Dark Themes**
  - Pastel lavender/peach frosted-glass Light Mode and deep navy/indigo glass Dark Mode, persisted in `localStorage` (`diffcraft-theme` key only) while keeping code editors dark in both themes.

---

## Technology Stack

| Layer | Technology |
| --- | --- |
| UI Framework | React 18 |
| Build Tool | Vite 6 |
| Code Editors | CodeMirror 6 (`@codemirror/view`, `@codemirror/state`, language packs) |
| Line Diff Algorithm | Myers `O(ND)` via `diff` (`diffArrays`, `createTwoFilesPatch`) |
| JSON Structural Engine | Custom prototype-safe `Map`-backed recursive JSON analyzer |
| Styling | Custom CSS Variables, Frosted Glass Surfaces, Responsive Grid/Flex |
| Unit & Component Testing | Vitest 3 + React Testing Library + jsdom |
| End-to-End Browser Testing | Playwright (`@playwright/test`, Chromium) |

---

## Installation & Local Development

### Prerequisites

- **Node.js** `>= 18.18.0` (tested on Node.js v24)
- **npm** `>= 9.0.0`

### Setup

```bash
# Install dependencies
npm install

# Start local development server
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173`).

### Production Build & Preview

```bash
# Build production static bundle into ./dist
npm run build

# Preview production bundle locally
npm run preview
```

---

## Supported Comparison Modes & Semantics

### 1. Text & Code Line Comparison

DiffCraft normalizes line endings (`\r\n` and `\r` to `\n`) before running Myers shortest-edit-script line comparison:

- **Lines Changed:** `addedLines + removedLines`
- **Added (`+`):** Lines present in `Modified` not matched in `Original`
- **Removed (`−`):** Lines present in `Original` not matched in `Modified`
- **Textual Similarity Formula:**

$$\text{Textual Similarity} = \operatorname{round}\!\left(\frac{2 \times \text{matchedUnchangedLines}}{\text{originalLineCount} + \text{modifiedLineCount}} \times 100\right)$$

- If both editors are empty (`0` lines each), similarity is `100%`. If only one editor is empty and the other is non-empty, similarity is `0%`.
- **Important:** Textual similarity measures line-level string overlap, **not** functional or semantic program equivalence. Selecting a language updates syntax highlighting only.

### 2. Ignore Whitespace Behavior

When **Ignore Whitespace** is enabled in Text or Code mode:

1. Leading and trailing horizontal whitespace (`spaces` and `tabs`) on each line is trimmed during comparison.
2. Internal runs of horizontal whitespace (`[ \t]+`) collapse to a single space character (`' '`).
3. Line boundaries (`\n`) remain preserved, and neither editor's source text is altered.
4. If two inputs differ solely in horizontal spacing, DiffCraft reports `0` changed lines (`100%` normalized textual similarity) and explicitly notes in **Change Insights** that whitespace-only differences exist.

### 3. JSON Structural Comparison

In **JSON Mode**, both documents are parsed via `JSON.parse` and converted immediately into prototype-free `Map` and `Array` trees:

- **Object Key Order:** Ignored across all nesting depths (`{"a": 1, "b": 2}` equals `{"b": 2, "a": 1}`).
- **Arrays:** Compared deterministically by index (`0..maxLength - 1`).
- **Detected Change Categories:**
  - `added` — Newly added object properties or appended array items
  - `removed` — Deleted object properties or removed array items
  - `changed` — Modified primitive values of the same JSON type
  - `type-changed` — Value type transitions (e.g., `"3000"` string → `1500` number, `null` → `"active"`, `[]` → `{}`)
- **Structural Similarity Formula:**

$$\text{Structural Similarity} = \operatorname{round}\!\left(\frac{2 \times \text{matchedStructuralUnits}}{\text{originalUnits} + \text{modifiedUnits}} \times 100\right)$$

where each primitive leaf value—or an empty `{}` / `[]` container—counts as `1` structural unit.

---

## Privacy & Security Architecture

1. **Zero Network Data Exfiltration:** No backend server, database, analytics script, or AI API is used. Enforced via strict `Content-Security-Policy` in `index.html`.
2. **No Persistence of User Content:** Comparison inputs remain strictly in volatile browser memory. Only `diffcraft-theme` (`light` or `dark`) is saved in `localStorage`.
3. **No Code Execution or HTML Injection:** Pasted JavaScript, HTML, or JSON is never passed to `eval`, `new Function`, `innerHTML`, or `dangerouslySetInnerHTML`.
4. **Prototype-Pollution Defense:** Untrusted JSON containing keys like `__proto__`, `constructor`, or `prototype` is stored inside `Map` instances and serialized with bracketed JSONPaths (`$["__proto__"]`), preventing `Object.prototype` mutation.
5. **DoS & Freeze Guards:** Each editor enforces a `200 KiB` (`204,800` UTF-8 bytes) and `12,000`-line cap, plus a `64`-level JSON nesting limit.
6. **Export Warning:** Exported `.diff` and `.json` files contain user-compared data; DiffCraft displays an explicit reminder to inspect exports for secrets before sharing.

---

## Known Limitations (v0.1.0 MVP)

- **Line Granularity:** Text and Code diffs highlight full lines rather than inline character substrings (scheduled for `ROADMAP.md`).
- **No Semantic AST Execution Equivalence:** Change Insights report deterministic line and JSON structural facts rather than claiming whether a code refactor preserves runtime behavior.
- **Index-Based JSON Arrays:** JSON arrays are compared by element index rather than heuristic array-move or primary-key matching.
- **Browser Memory Cap:** Inputs larger than `200 KiB` per editor are rejected gracefully to keep main-thread diffing responsive without Web Workers.

---

## Testing

```bash
# Run Vitest unit & component tests
npm test

# Build production bundle and run Playwright E2E browser tests
npm run build
npm run test:e2e
```

See [TESTING.md](./TESTING.md) for detailed test matrices and viewport verification results.

---

## Deployment

DiffCraft builds to a self-contained static `dist/` folder ready for **Vercel** or any static host:

- **Framework Preset:** `Vite`
- **Install Command:** `npm ci`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`

See [DEPLOYMENT.md](./DEPLOYMENT.md) and [ROADMAP.md](./ROADMAP.md) for full publication and future enhancement details.
