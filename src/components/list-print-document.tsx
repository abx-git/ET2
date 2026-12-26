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

  return (
    <div
      className="et2-list-print-root"
      data-et2-list-print
      aria-hidden
    >
      <article className="et2-list-print-article">
        <header className="et2-list-print-header">
          <p className="et2-list-print-eyebrow">ET2 · Listenansicht</p>
          <h1 className="et2-list-print-title">{snapshot.contextTitle}</h1>
          <p className="et2-list-print-breadcrumb">{snapshot.breadcrumb}</p>
          <p className="et2-list-print-meta">{snapshot.interactionLabel}</p>
          {snapshot.filterLines.map((line) => (
            <p key={line} className="et2-list-print-meta">
              {line}
            </p>
          ))}
          {snapshot.selectedLabel ? (
            <p className="et2-list-print-meta et2-list-print-selected">{snapshot.selectedLabel}</p>
          ) : null}
        </header>

        {snapshot.rows.length === 0 ? (
          <p className="et2-list-print-empty">Keine sichtbaren Einträge mit den aktuellen Filtern.</p>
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
                  style={{ paddingLeft: `${depth * 1.1 + 0.35}rem` }}
                >
                  <h2 className="et2-list-print-row-title">{title}</h2>
                  {meta ? <p className="et2-list-print-row-meta">{meta}</p> : null}
                  {body ? (
                    <div className="et2-list-print-row-body">
                      <NoteMarkdownContent markdown={body} compact />
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ol>
        )}

        <footer className="et2-list-print-footer">
          <span>ET2</span>
          <span>{snapshot.printedAt}</span>
        </footer>
      </article>
    </div>
  );
}