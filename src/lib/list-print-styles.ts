/**
 * Vollständiges Stylesheet für den isolierten Listen-Druck (Iframe).
 * Bewusst unabhängig von App-Theme und Layout.
 */
export const LIST_PRINT_IFRAME_STYLES = `
@page {
  margin: 16mm 14mm 18mm;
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
  font-size: 10.5pt;
  line-height: 1.55;
  letter-spacing: -0.01em;
}

.et2-list-print-article {
  max-width: 72rem;
}

.et2-list-print-header {
  margin-bottom: 1.35rem;
  padding-bottom: 0.85rem;
  border-bottom: 1px solid #e4e4e7;
  break-after: avoid-page;
  page-break-after: avoid;
}

.et2-list-print-title {
  margin: 0;
  font-size: 16pt;
  font-weight: 600;
  line-height: 1.25;
  letter-spacing: -0.03em;
  color: #09090b;
}

.et2-list-print-breadcrumb {
  margin: 0.4rem 0 0;
  font-size: 9pt;
  font-weight: 500;
  color: #71717a;
}

.et2-list-print-context {
  margin-top: 0.65rem;
  padding: 0.5rem 0.65rem;
  border-radius: 6px;
  background: #fafafa;
  border: 1px solid #f4f4f5;
}

.et2-list-print-meta {
  margin: 0;
  font-size: 8.25pt;
  line-height: 1.45;
  color: #52525b;
}

.et2-list-print-meta + .et2-list-print-meta {
  margin-top: 0.2rem;
}

.et2-list-print-selected {
  font-weight: 600;
  color: #3f3f46;
}

.et2-list-print-rows {
  margin: 0;
  padding: 0;
  list-style: none;
}

.et2-list-print-row {
  --et2-print-depth: 0;
  margin: 0;
  padding: 0.55rem 0 0.6rem calc(0.15rem + var(--et2-print-depth) * 0.95rem);
  border-bottom: 1px solid #f4f4f5;
  break-inside: auto;
  page-break-inside: auto;
}

.et2-list-print-row[data-depth]:not([data-depth="0"]) {
  border-left: 1px solid #e4e4e7;
  margin-left: calc(var(--et2-print-depth) * 0.95rem);
  padding-left: 0.65rem;
}

.et2-list-print-row-selected {
  margin-left: calc(var(--et2-print-depth) * 0.95rem - 2px);
  padding-left: calc(0.65rem + 2px);
  background: #fafafa;
  box-shadow: inset 2px 0 0 #18181b;
}

.et2-list-print-row-selected[data-depth="0"] {
  margin-left: 0;
  padding-left: calc(0.15rem + 2px);
}

.et2-list-print-row-done .et2-list-print-row-title {
  color: #a1a1aa;
  text-decoration: line-through;
  text-decoration-color: #d4d4d8;
}

.et2-list-print-row-title {
  margin: 0;
  font-size: 11pt;
  font-weight: 600;
  line-height: 1.35;
  color: #18181b;
  break-after: avoid-page;
  page-break-after: avoid;
}

.et2-list-print-row-kind {
  display: inline-block;
  margin-right: 0.45rem;
  padding: 0.05rem 0.35rem;
  border-radius: 4px;
  font-size: 7pt;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  vertical-align: 0.05em;
  color: #52525b;
  background: #f4f4f5;
}

.et2-list-print-row-meta {
  margin: 0.25rem 0 0;
  font-size: 8.25pt;
  line-height: 1.4;
  color: #71717a;
  font-variant-numeric: tabular-nums;
}

.et2-list-print-row-body {
  margin-top: 0.4rem;
  font-size: 9.5pt;
  line-height: 1.5;
  color: #3f3f46;
}

.et2-list-print-markdown,
.note-markdown {
  max-height: none !important;
  height: auto !important;
  overflow: visible !important;
  padding: 0 !important;
  font-size: 9.5pt !important;
  line-height: 1.5 !important;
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
}

.note-markdown pre {
  padding: 0.5rem 0.65rem !important;
  border-radius: 6px;
  white-space: pre-wrap !important;
  word-break: break-word;
}

.note-markdown p {
  margin: 0.35em 0;
}

.et2-list-print-empty {
  margin: 1.25rem 0 0;
  font-size: 10pt;
  color: #a1a1aa;
}

.et2-list-print-footer {
  margin-top: 1.75rem;
  padding-top: 0.65rem;
  border-top: 1px solid #e4e4e7;
  font-size: 8pt;
  font-weight: 500;
  color: #a1a1aa;
  text-align: right;
  font-variant-numeric: tabular-nums;
  break-before: avoid-page;
  page-break-before: avoid;
}
`;