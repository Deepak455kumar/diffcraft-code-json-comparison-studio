# DiffCraft — Product Roadmap (`ROADMAP.md`)

`DiffCraft v0.1.0` delivers a complete, privacy-first MVP for line-by-line text/code diffing and deterministic JSON structural comparison. The enhancements below are intentionally deferred for future weekend iterations.

---

## Planned Future Enhancements

### 1. Character- & Word-Level Inline Highlighting (`v0.2.0`)
- Highlight intra-line character and token edits within modified line pairs so subtle single-character changes stand out inside long lines.

### 2. Next / Previous Change Navigation (`v0.2.0`)
- Add keyboard shortcuts (`Alt+Down` / `Alt+Up`) and toolbar buttons to jump directly between diff hunks in large files.

### 3. Drag-and-Drop Local File Import (`v0.2.0`)
- Allow dropping local `.txt`, `.js`, `.ts`, `.py`, `.json`, `.html`, and `.css` files directly onto `Original` or `Modified` using the browser `FileReader` API (keeping 100% local processing with zero uploads).

### 4. Web Worker Off-Main-Thread Diffing for Large Files (`v0.3.0`)
- Move Myers diffing and JSON parsing into a dedicated Web Worker so the editor cap can safely expand beyond `200 KiB` (up to multi-megabyte logs and configs) without dropping UI frames.

### 5. JSON Schema-Aware & Keyed Array Comparison (`v0.3.0`)
- Optional user-configured array primary keys (e.g., match array objects by `id` or `name` instead of index) and JSON Schema validation diagnostics.

### 6. AdditionalSyntax Languages & AST Change Classification (`v0.4.0`)
- Expand CodeMirror 6 language packs (Rust, Go, SQL, YAML, Markdown) and optional local tree-based structural diffing for supported languages.

### 7. Three-Way Merge Studio (`v0.5.0`)
- Introduce an optional `Base` pane alongside `Original` and `Modified` with interactive conflict resolution blocks.

### 8. Rich Export Formats (`v0.5.0`)
- Support standalone self-contained HTML side-by-side diff snapshots and Markdown summary tables alongside `.diff` and `.json` exports.
