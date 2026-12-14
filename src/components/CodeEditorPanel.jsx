import React, { useEffect, useRef } from 'react';
import { Compartment, EditorState, RangeSetBuilder, StateEffect, StateField } from '@codemirror/state';
import {
  Decoration,
  EditorView,
  GutterMarker,
  WidgetType,
  drawSelection,
  gutter,
  highlightActiveLine,
  keymap,
  lineNumbers,
  placeholder as cmPlaceholder
} from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { HighlightStyle, bracketMatching, syntaxHighlighting } from '@codemirror/language';
import { tags } from '@lezer/highlight';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { json } from '@codemirror/lang-json';
import { FileTextIcon } from './Icons.jsx';

const setDiffDataEffect = StateEffect.define();

class DiffSignMarker extends GutterMarker {
  constructor(sign, kind) {
    super();
    this.sign = sign;
    this.kind = kind;
  }

  eq(other) {
    return other instanceof DiffSignMarker && other.sign === this.sign && other.kind === this.kind;
  }

  toDOM() {
    const span = document.createElement('span');
    span.className = `cm-diff-sign cm-diff-sign-${this.kind}`;
    span.textContent = this.sign;
    span.setAttribute('aria-label', this.kind === 'added' ? 'Added line' : 'Removed line');
    return span;
  }
}

const addedSignMarker = new DiffSignMarker('+', 'added');
const removedSignMarker = new DiffSignMarker('−', 'removed');

class AlignmentSpacerWidget extends WidgetType {
  constructor(lineCount) {
    super();
    this.lineCount = lineCount;
  }

  eq(other) {
    return other instanceof AlignmentSpacerWidget && other.lineCount === this.lineCount;
  }

  toDOM() {
    const el = document.createElement('div');
    el.className = 'cm-diff-spacer';
    el.style.height = `${this.lineCount * 24}px`;
    el.setAttribute('aria-hidden', 'true');
    el.dataset.spacerLines = String(this.lineCount);
    return el;
  }

  ignoreEvent() {
    return true;
  }
}

const addedLineDeco = Decoration.line({ attributes: { class: 'cm-diff-line-added' } });
const removedLineDeco = Decoration.line({ attributes: { class: 'cm-diff-line-removed' } });
const whitespaceLineDeco = Decoration.line({ attributes: { class: 'cm-diff-line-ws' } });

function buildLineDecorations(doc, lineMap) {
  const builder = new RangeSetBuilder();
  if (!(lineMap instanceof Map) || lineMap.size === 0 || doc.length === 0) {
    return builder.finish();
  }

  for (let lineNo = 1; lineNo <= doc.lines; lineNo += 1) {
    const status = lineMap.get(lineNo);
    if (status === 'added') {
      builder.add(doc.line(lineNo).from, doc.line(lineNo).from, addedLineDeco);
    } else if (status === 'removed') {
      builder.add(doc.line(lineNo).from, doc.line(lineNo).from, removedLineDeco);
    } else if (status === 'whitespace-equal') {
      builder.add(doc.line(lineNo).from, doc.line(lineNo).from, whitespaceLineDeco);
    }
  }
  return builder.finish();
}

function buildSpacerDecorations(doc, spacers, enabled) {
  const builder = new RangeSetBuilder();
  if (!enabled || !Array.isArray(spacers) || spacers.length === 0) {
    return builder.finish();
  }

  // Merge spacers targeting identical positions so RangeSetBuilder remains strictly ordered
  const beforeDocCount = spacers
    .filter((s) => s.afterLine <= 0 && s.count > 0)
    .reduce((acc, s) => acc + s.count, 0);

  const afterLineMap = new Map();
  for (const s of spacers) {
    if (s.afterLine > 0 && s.count > 0) {
      const clamped = Math.min(s.afterLine, doc.lines);
      afterLineMap.set(clamped, (afterLineMap.get(clamped) || 0) + s.count);
    }
  }

  if (beforeDocCount > 0) {
    builder.add(
      0,
      0,
      Decoration.widget({
        widget: new AlignmentSpacerWidget(beforeDocCount),
        block: true,
        side: -1
      })
    );
  }

  const sortedLines = [...afterLineMap.keys()].sort((a, b) => a - b);
  for (const lineNo of sortedLines) {
    const pos = doc.line(lineNo).to;
    builder.add(
      pos,
      pos,
      Decoration.widget({
        widget: new AlignmentSpacerWidget(afterLineMap.get(lineNo)),
        block: true,
        side: 1
      })
    );
  }

  return builder.finish();
}

function createDiffExtensions() {
  const diffMetaField = StateField.define({
    create() {
      return { lineMap: new Map(), spacers: [], showSpacers: false, docEmpty: true };
    },
    update(value, tr) {
      for (const effect of tr.effects) {
        if (effect.is(setDiffDataEffect)) {
          return effect.value;
        }
      }
      if (tr.docChanged) {
        return { ...value, docEmpty: tr.newDoc.length === 0 };
      }
      return value;
    }
  });

  const lineHighlightField = StateField.define({
    create() {
      return Decoration.none;
    },
    update(deco, tr) {
      for (const effect of tr.effects) {
        if (effect.is(setDiffDataEffect)) {
          return buildLineDecorations(tr.state.doc, effect.value.lineMap);
        }
      }
      if (tr.docChanged) {
        return deco.map(tr.changes);
      }
      return deco;
    },
    provide: (f) => EditorView.decorations.from(f)
  });

  const spacerField = StateField.define({
    create() {
      return Decoration.none;
    },
    update(deco, tr) {
      for (const effect of tr.effects) {
        if (effect.is(setDiffDataEffect)) {
          return buildSpacerDecorations(
            tr.state.doc,
            effect.value.spacers,
            effect.value.showSpacers
          );
        }
      }
      if (tr.docChanged) {
        // Clear block spacers during raw edits until next diff sync effect arrives immediately after state update
        return Decoration.none;
      }
      return deco;
    },
    provide: (f) => EditorView.decorations.from(f)
  });

  const diffSignGutter = gutter({
    class: 'cm-diff-gutter',
    lineMarker(view, line) {
      if (view.state.doc.length === 0) {
        return null;
      }
      const meta = view.state.field(diffMetaField);
      const lineNo = view.state.doc.lineAt(line.from).number;
      const status = meta.lineMap.get(lineNo);
      if (status === 'added') return addedSignMarker;
      if (status === 'removed') return removedSignMarker;
      return null;
    },
    lineMarkerChange(update) {
      return update.transactions.some((tr) =>
        tr.effects.some((e) => e.is(setDiffDataEffect))
      );
    }
  });

  return [diffMetaField, lineHighlightField, spacerField, diffSignGutter];
}

const diffCraftSyntaxHighlight = HighlightStyle.define([
  { tag: tags.comment, color: '#65d38e', fontStyle: 'italic' },
  { tag: [tags.keyword, tags.controlKeyword, tags.operatorKeyword, tags.moduleKeyword], color: '#c084fc' },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: '#7dd3fc' },
  { tag: [tags.propertyName, tags.attributeName], color: '#93c5fd' },
  { tag: [tags.string, tags.special(tags.string)], color: '#5eead4' },
  { tag: [tags.number, tags.bool, tags.null, tags.atom], color: '#fbbf24' },
  { tag: [tags.typeName, tags.className, tags.tagName], color: '#f472b6' },
  { tag: [tags.variableName, tags.self], color: '#e2e8f0' },
  { tag: [tags.operator, tags.punctuation, tags.bracket, tags.brace], color: '#cbd5e1' }
]);

const diffCraftEditorTheme = EditorView.theme(
  {
    '&': {
      backgroundColor: '#171a2e',
      color: '#e2e8f0',
      fontSize: '13.5px',
      fontFamily: "'JetBrains Mono', 'Fira Code', 'Cascadia Code', Consolas, monospace"
    },
    '.cm-scroller': {
      overflow: 'auto',
      lineHeight: '24px',
      minHeight: '264px',
      maxHeight: '420px',
      paddingTop: '6px',
      paddingBottom: '8px'
    },
    '.cm-content': {
      caretColor: '#38bdf8',
      padding: '0 14px 0 0'
    },
    '.cm-line': {
      padding: '0 12px 0 8px',
      minHeight: '24px'
    },
    '.cm-gutters': {
      backgroundColor: '#171a2e',
      color: '#6e7699',
      borderRight: '1px solid rgba(148, 163, 184, 0.08)',
      paddingLeft: '8px'
    },
    '.cm-lineNumbers .cm-gutterElement': {
      minWidth: '28px',
      padding: '0 8px 0 2px',
      textAlign: 'right',
      fontSize: '12.5px'
    },
    '.cm-diff-gutter': {
      width: '26px'
    },
    '.cm-diff-gutter .cm-gutterElement': {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '0 2px'
    },
    '.cm-activeLine': {
      backgroundColor: 'rgba(148, 163, 184, 0.06)'
    },
    '.cm-activeLineGutter': {
      backgroundColor: 'transparent',
      color: '#cbd5e1'
    },
    '&.cm-focused .cm-selectionBackground, ::selection': {
      backgroundColor: 'rgba(139, 92, 246, 0.35) !important'
    },
    '.cm-cursor': {
      borderLeftColor: '#38bdf8',
      borderLeftWidth: '2px'
    },
    '.cm-placeholder': {
      color: '#64748b',
      fontStyle: 'italic'
    }
  },
  { dark: true }
);

function resolveLanguageExtension(mode, language) {
  if (mode === 'text') {
    return [];
  }
  if (mode === 'json' || language === 'json') {
    return json();
  }
  switch (language) {
    case 'javascript':
      return javascript({ jsx: true, typescript: false });
    case 'typescript':
      return javascript({ jsx: true, typescript: true });
    case 'python':
      return python();
    case 'html':
      return html();
    case 'css':
      return css();
    case 'plaintext':
    default:
      return [];
  }
}

export default function CodeEditorPanel({
  title,
  badge,
  value,
  onChange,
  onClear,
  mode,
  language,
  lineCount,
  lineMap,
  spacers,
  showSpacers = true,
  placeholderText,
  ariaLabel,
  testId
}) {
  const containerRef = useRef(null);
  const viewRef = useRef(null);
  const languageCompartmentRef = useRef(new Compartment());
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // Mount CodeMirror 6 instance once
  useEffect(() => {
    if (!containerRef.current) return undefined;

    const langComp = languageCompartmentRef.current;

    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        ...createDiffExtensions(),
        history(),
        drawSelection(),
        bracketMatching(),
        highlightActiveLine(),
        syntaxHighlighting(diffCraftSyntaxHighlight),
        diffCraftEditorTheme,
        cmPlaceholder(placeholderText || `Paste or type ${title.toLowerCase()} content here...`),
        keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
        langComp.of(resolveLanguageExtension(mode, language)),
        EditorView.contentAttributes.of({
          'aria-label': ariaLabel,
          'data-testid': testId,
          spellcheck: mode === 'text' ? 'true' : 'false'
        }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            const nextDoc = update.state.doc.toString();
            onChangeRef.current(nextDoc);
          }
        })
      ]
    });

    const view = new EditorView({
      state,
      parent: containerRef.current
    });

    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Synchronize external value updates (Load Sample, Swap, Clear) without resetting cursor during normal typing
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const currentText = view.state.doc.toString();
    if (currentText !== value) {
      view.dispatch({
        changes: { from: 0, to: currentText.length, insert: value }
      });
    }
  }, [value]);

  // Synchronize syntax highlighting language compartment
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: languageCompartmentRef.current.reconfigure(resolveLanguageExtension(mode, language))
    });
  }, [mode, language]);

  // Synchronize diff line decorations, gutter markers, and optional alignment spacers
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: setDiffDataEffect.of({
        lineMap: lineMap instanceof Map ? lineMap : new Map(),
        spacers: Array.isArray(spacers) ? spacers : [],
        showSpacers: Boolean(showSpacers),
        docEmpty: view.state.doc.length === 0
      })
    });
  }, [lineMap, spacers, showSpacers, value]);

  return (
    <section className="editor-card" aria-label={`${title} editor panel`}>
      <header className="editor-card-header">
        <div className="editor-card-title-group">
          <span className="editor-file-icon">
            <FileTextIcon size={16} />
          </span>
          <h2 className="editor-card-title">{title}</h2>
          <span className="editor-file-badge">{badge}</span>
        </div>
        <div className="editor-card-meta">
          <button
            type="button"
            className="editor-clear-btn"
            onClick={onClear}
            disabled={!value}
            aria-label={`Clear ${title} editor`}
          >
            Clear
          </button>
          <span className="editor-line-count" data-testid={`${testId}-line-count`}>
            {lineCount} {lineCount === 1 ? 'line' : 'lines'}
          </span>
        </div>
      </header>
      <div className="editor-cm-host" ref={containerRef} />
    </section>
  );
}
