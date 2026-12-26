"use client";

import { NoteMarkdownContent } from "@/components/note-markdown-content";
import {
  listPrintRowBodyText,
  listPrintRowMetaLine,
  type ListPrintSnapshot,
} from "@/lib/list-print";
import { isNoteNode, nodeDisplayTitle } from "@/lib/tree-node-kind";
import { isTaskMarkedDone } from "@/lib/task-tags";

export interface ListPrintDocumentProps {
  snapshot: ListPrintSnapshot | null;
}

export function ListPrintDocument({ snapshot }: ListPrintDocumentProps) {
  if (!snapshot) return null;

  const showBreadcrumb =
    snapshot.breadcrumb !== snapshot.contextTitle && snapshot.breadcrumb !== "Wurzel";
  const contextLine = [
    ...snapshot.filterLines,
    snapshot.selectedLabel ?? "",
  ]
    .map((s) => s.trim())
    .filter(Boolean)
    .join(" · ");

  return (
    <div
      className="et2-list-print-root"
      data-et2-list-print
      aria-hidden
    >
      <article className="et2-list-print-article">
        <header className="et2-list-print-header">
          <h1 className="et2-list-print-title">
            {snapshot.contextTitle}
            {showBreadcrumb ? (
              <span className="et2-list-print-title-crumb"> · {snapshot.breadcrumb}</span>
            ) : null}
          </h1>
          {contextLine ? (
            <p className="et2-list-print-context-line">{contextLine}</p>
          ) : null}
          {snapshot.rows.length > 0 ? (
            <p className="et2-list-print-check-legend">
              Leere Kästchen zum Abhaken beim Abarbeiten.
            </p>
          ) : null}
        </header>

        {snapshot.rows.length === 0 ? (
          <p className="et2-list-print-empty">Keine sichtbaren Einträge.</p>
        ) : (
          <ol className="et2-list-print-rows">
            {snapshot.rows.map(({ node, depth, selected }) => {
              const done = isTaskMarkedDone(node, snapshot.completedTag);
              const title = nodeDisplayTitle(node);
              const meta = listPrintRowMetaLine(node, snapshot);
              const body = listPrintRowBodyText(node, snapshot.fieldVisibility);
              const isNote = isNoteNode(node);
              return (
                <li
                  key={node.id}
                  className={[
                    "et2-list-print-row",
                    selected ? "et2-list-print-row-selected" : "",
                    done ? "et2-list-print-row-done" : "",
                    isNote ? "et2-list-print-row-note" : "",
                  ].join(" ")}
                  data-depth={depth}
                  style={{ ["--et2-print-depth" as string]: String(depth) }}
                >
                  <div className="et2-list-print-row-head">
                    <span
                      className={[
                        "et2-list-print-check",
                        done ? "et2-list-print-check-done" : "",
                        isNote ? "et2-list-print-check-note" : "",
                      ].join(" ")}
                      aria-hidden
                    />
                    <h2 className="et2-list-print-row-title">
                      {isNote ? <span className="et2-list-print-row-kind">N</span> : null}
                      <span className="et2-list-print-row-title-text">{title}</span>
                      {meta ? (
                        <span className="et2-list-print-row-meta-inline"> · {meta}</span>
                      ) : null}
                    </h2>
                  </div>
                  {body ? (
                    <div className="et2-list-print-row-body">
                      <NoteMarkdownContent
                        markdown={body}
                        className="et2-list-print-markdown note-mdx-content"
                      />
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ol>
        )}

        <footer className="et2-list-print-footer">
          <span>{snapshot.printedAt}</span>
        </footer>
      </article>
    </div>
  );
}