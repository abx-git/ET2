/**
 * Vollständiges Stylesheet für den isolierten Listen-Druck (Iframe).
 * Kompakte Arbeitsausgabe — unabhängig von App-Theme und Layout.
 */
export const LIST_PRINT_IFRAME_STYLES = `
@page {
  margin: 11mm 12mm 13mm;
  size: A4;
}

html,
body {
  margin: 0;
  padding: 0;
  height: auto !important;
  min-height: 0 !important;
  max-height: none !important;
  overflow: visible !important;
  background: #fff !important;
  color: #18181b;
  print-color-adjust: exact;
  -webkit-print-color-adjust: exact;
}

.et2-list-print-root {
  color-scheme: light;
  background: #fff;
  color: #18181b;
  font-family:
    ui-sans-serif,
    system-ui,
    -apple-system,
    "Segoe UI",
    Roboto,
    "Helvetica Neue",
    Arial,
    sans-serif;
  font-size: 9.25pt;
  line-height: 1.38;
  letter-spacing: -0.01em;
}

.et2-list-print-article {
  max-width: none;
}

.et2-list-print-header {
  margin-bottom: 0.55rem;
  padding-bottom: 0.45rem;
  border-bottom: 1px solid #e4e4e7;
  break-after: avoid-page;
  page-break-after: avoid;
}

.et2-list-print-title {
  margin: 0;
  font-size: 12.5pt;
  font-weight: 600;
  line-height: 1.22;
  letter-spacing: -0.025em;
  color: #09090b;
}

.et2-list-print-title-crumb {
  font-size: 9pt;
  font-weight: 500;
  color: #71717a;
}

.et2-list-print-context-line {
  margin: 0.3rem 0 0;
  font-size: 7.5pt;
  line-height: 1.35;
  color: #52525b;
}

.et2-list-print-check-legend {
  margin: 0.35rem 0 0;
  font-size: 7pt;
  line-height: 1.3;
  color: #71717a;
}

.et2-list-print-rows {
  margin: 0;
  padding: 0;
  list-style: none;
}

.et2-list-print-row {
  --et2-print-depth: 0;
  margin: 0;
  padding: 0.22rem 0 0.28rem calc(0.1rem + var(--et2-print-depth) * 0.72rem);
  border-bottom: 1px solid #f4f4f5;
  break-inside: auto;
  page-break-inside: auto;
}

.et2-list-print-row[data-depth]:not([data-depth="0"]) {
  border-left: 1px solid #ebebeb;
  margin-left: calc(var(--et2-print-depth) * 0.72rem);
  padding-left: 0.45rem;
}

.et2-list-print-row-selected {
  margin-left: calc(var(--et2-print-depth) * 0.72rem - 1px);
  padding-left: calc(0.45rem + 1px);
  background: #fafafa;
  box-shadow: inset 1.5px 0 0 #18181b;
}

.et2-list-print-row-selected[data-depth="0"] {
  margin-left: 0;
  padding-left: calc(0.1rem + 1px);
}

.et2-list-print-row-done .et2-list-print-row-title-text {
  color: #a1a1aa;
  text-decoration: line-through;
  text-decoration-color: #d4d4d8;
}

.et2-list-print-row-head {
  display: flex;
  align-items: flex-start;
  gap: 0.35rem;
}

.et2-list-print-check {
  flex: 0 0 auto;
  width: 9pt;
  height: 9pt;
  margin-top: 0.12em;
  border: 1px solid #3f3f46;
  border-radius: 2px;
  background: #fff;
  box-sizing: border-box;
}

.et2-list-print-check-note {
  border-style: dashed;
  border-color: #a1a1aa;
}

.et2-list-print-check-done {
  border-color: #a1a1aa;
  background: linear-gradient(
    to bottom right,
    transparent 42%,
    #a1a1aa 42%,
    #a1a1aa 48%,
    transparent 48%
  );
}

.et2-list-print-row-title {
  margin: 0;
  flex: 1 1 auto;
  min-width: 0;
  font-size: inherit;
  font-weight: 600;
  line-height: 1.32;
  color: #18181b;
}

.et2-list-print-row-title-text {
  font-size: 9.75pt;
  font-weight: 600;
}

.et2-list-print-row-meta-inline {
  font-size: 7.25pt;
  font-weight: 400;
  color: #71717a;
  font-variant-numeric: tabular-nums;
}

.et2-list-print-row-kind {
  display: inline-block;
  margin-right: 0.3rem;
  min-width: 0.85rem;
  padding: 0 0.2rem;
  border-radius: 3px;
  font-size: 6.5pt;
  font-weight: 700;
  text-align: center;
  vertical-align: 0.08em;
  color: #52525b;
  background: #f0f0f0;
}

.et2-list-print-row-body {
  margin-top: 0.15rem;
  font-size: 8.75pt;
  line-height: 1.4;
  color: #3f3f46;
}

.et2-list-print-markdown,
.note-markdown {
  max-height: none !important;
  height: auto !important;
  overflow: visible !important;
  padding: 0 !important;
  font-size: 8.75pt !important;
  line-height: 1.4 !important;
  color: #3f3f46 !important;
}

.note-markdown * {
  max-height: none !important;
  overflow: visible !important;
}

.note-markdown p,
.note-markdown li,
.note-markdown blockquote {
  color: #3f3f46 !important;
}

.note-markdown h1,
.note-markdown h2,
.note-markdown h3,
.note-markdown h4,
.note-markdown h5,
.note-markdown h6,
.note-markdown strong {
  color: #18181b !important;
  font-weight: 600 !important;
  font-size: 9pt !important;
  margin: 0.2em 0 0.1em !important;
}

.note-markdown ul,
.note-markdown ol {
  margin: 0.15em 0 0.2em !important;
  padding-left: 1.1em !important;
}

.note-markdown a {
  color: #18181b !important;
  text-decoration: underline !important;
}

.note-markdown code,
.note-markdown pre,
.note-markdown pre code {
  background: #f4f4f5 !important;
  color: #18181b !important;
  border: 1px solid #e4e4e7;
  box-shadow: none !important;
  font-size: 8pt !important;
}

.note-markdown pre {
  padding: 0.3rem 0.45rem !important;
  border-radius: 4px;
  white-space: pre-wrap !important;
  word-break: break-word;
  margin: 0.2em 0 !important;
}

.note-markdown p {
  margin: 0.2em 0;
}

.et2-list-print-empty {
  margin: 0.6rem 0 0;
  font-size: 9pt;
  color: #a1a1aa;
}

.et2-list-print-footer {
  margin-top: 0.85rem;
  padding-top: 0.35rem;
  border-top: 1px solid #ebebeb;
  font-size: 7pt;
  font-weight: 500;
  color: #a1a1aa;
  text-align: right;
  font-variant-numeric: tabular-nums;
}
`;