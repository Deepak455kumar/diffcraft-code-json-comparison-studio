# DiffCraft — Design & Architecture Guide (`DESIGN.md`)

## 1. Visual System & Reference Fidelity

DiffCraft's interface is engineered to match the approved design reference (`docs/design-reference.png`):

- **Atmosphere & Palette (Light Mode):**
  - Soft lavender base (`#f5f1ff`) layered with pastel violet (`rgba(209, 184, 255, 0.55)`) and warm peach-pink (`rgba(255, 200, 214, 0.62)`) radial gradients.
  - Translucent frosted-glass cards (`rgba(255, 255, 255, 0.82)` with `backdrop-filter: blur(16px)` and crisp white borders).
- **Dark Mode Adaptation:**
  - Deep navy canvas (`#0c1023`) with indigo glass surfaces (`rgba(23, 29, 56, 0.82)`), violet borders, and high-contrast typography (`#f3f4fb`), while keeping the dual code editors in their signature dark-navy palette (`#171a2e`).
- **Typography & Accents:**
  - Bold geometric hero headline highlighting **change** in vibrant teal (`#12b5a6`) and **difference** in vibrant pink (`#e93d82`).
  - Monospace code rendering (`JetBrains Mono`, `Fira Code`, `Cascadia Code`, `Consolas`) at `13.5px` / `24px` line-height for effortless vertical alignment.

## 2. Component Architecture

```text
src/
├── App.jsx                         # Top-level studio state, mode/theme orchestration
├── main.jsx                        # React root mount
├── components/
│   ├── Header.jsx                  # Brand logo, section nav, Load Sample, theme switch
│   ├── Toolbar.jsx                 # Mode selector, language dropdown, switches, Compare CTA
│   ├── CodeEditorPanel.jsx         # CodeMirror 6 wrapper, diff gutter, line & spacer fields
│   ├── UnifiedDiffView.jsx         # Interleaved unified diff table + inline source editors
│   ├── JsonStructuralPanel.jsx     # JSONPath structural table & syntax error diagnostics
│   ├── StatsBar.jsx                # Changed/Added/Removed cards, SVG donut ring, Export Diff
│   ├── ChangeInsights.jsx          # 3-column deterministic rule-based insights panel
│   ├── ConfirmModal.jsx            # Accessible alertdialog guarding unsaved user edits
│   ├── InfoSections.jsx            # Features, interactive Examples, and About sections
│   └── Icons.jsx                   # Custom vector icons & gradient {</>} DiffCraft mark
├── data/
│   └── samples.js                  # Synthetic JS, Text, JSON, and Python sample datasets
├── engine/
│   ├── limits.js                   # 200 KiB, 12,000-line, and 64-depth safety validators
│   ├── lineDiff.js                 # Myers O(ND) diff, whitespace normalizer, similarity
│   ├── jsonDiff.js                 # Map-backed safe JSON parser & structural comparator
│   ├── insights.js                 # Evidence-based Change Insights generator
│   └── exporter.js                 # Unified .diff & structural .json Blob downloader
└── styles/
    └── app.css                     # Theme variables, CodeMirror decorations, responsive rules
```

## 3. Non-Destructive Side-by-Side Alignment

A common bug in naive side-by-side diff tools is inserting blank newline characters directly into the editor string, corrupting line numbers and copy/paste output. DiffCraft avoids this completely by separating **document state** from **visual presentation** in CodeMirror 6:

- `lineHighlightField` applies `Decoration.line` CSS classes (`.cm-diff-line-removed` and `.cm-diff-line-added`) to real document lines.
- `diffSignGutter` renders accessible `+` and `−` badges alongside line numbers.
- `spacerField` injects `Decoration.widget({ block: true })` placeholder rows (`AlignmentSpacerWidget`) between lines where the opposite editor has extra additions or removals—preserving `100%` unmodified editor text and accurate line numbers.

## 4. Accessibility & Responsive Engineering

- **Non-Color Diff Communication:** Every added or removed line includes explicit `+` / `−` glyph badges with `aria-label` attributes (`Added line`, `Removed line`) in addition to mint/coral background tints and left accent bars.
- **Keyboard & Screen Reader Support:**
  - Toolbar mode controls use `aria-pressed`; switches use `role="switch"` and `aria-checked`.
  - Overwrite confirmation uses `role="alertdialog"`, `aria-modal="true"`, initial focus placement, and `Escape` dismissal.
  - An `aria-live="polite"` status region announces comparison updates, mode transitions, and exports.
- **Reduced Motion:** `@media (prefers-reduced-motion: reduce)` disables smooth scroll and CSS transitions.
- **Responsive Breakpoints:**
  - `>= 1181px`: Full desktop layout matching the approved reference (`Original | ⇄ | Modified`, 4-column examples, 3-column insights).
  - `981px – 1180px`: Compact header & wrapped dividers.
  - `641px – 980px`: Stacked editors, full-width statistics grid, single-column insights.
  - `320px – 640px`: Touch-friendly (`>= 40–42px`) segmented buttons, full-width action buttons, zero horizontal page overflow.
