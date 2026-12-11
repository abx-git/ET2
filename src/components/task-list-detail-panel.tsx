"use client";

import type { MDXEditorMethods } from "@mdxeditor/editor";
import { Check, Copy, Maximize2, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

import { NoteMarkdownEditor } from "@/components/note-markdown-editor";
import {
  clampListDetailPanelWidth,
  LIST_DETAIL_PANEL_DEFAULT_WIDTH,
  readListDetailPanelWidth,
  writeListDetailPanelWidth,
} from "@/lib/list-detail-panel-width";
import { formatTaskIdForDisplay, isLoxTaskId } from "@/lib/task-id";
import { isCardNode, isNoteNode, normalizeNoteMarkdown } from "@/lib/tree-node-kind";
import { findNodeById } from "@/lib/tree-utils";
import { useTaskTreeStore } from "@/store/task-tree-store";

const fieldClass =
  "mt-1 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 outline-none ring-sky-500/25 placeholder:text-slate-400 focus:border-sky-300 focus:ring-2 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100";
const labelClass = "block text-[11px] font-medium text-slate-500 dark:text-slate-400";

export interface TaskListDetailPanelProps {
  nodeId: string;
  onClose: () => void;
  onOpenFullEditor: (nodeId: string) => void;
  onRequestDelete?: (nodeId: string) => void;
}

export function TaskListDetailPanel({
  nodeId,
  onClose,
  onOpenFullEditor,
  onRequestDelete,
}: TaskListDetailPanelProps) {
  const roots = useTaskTreeStore((s) => s.roots);
  const updateCard = useTaskTreeStore((s) => s.updateCard);
  const updateNote = useTaskTreeStore((s) => s.updateNote);
  const removeCard = useTaskTreeStore((s) => s.removeCard);
  const drillIntoNode = useTaskTreeStore((s) => s.drillIntoNode);

  const node = findNodeById(roots, nodeId);
  const isNote = node ? isNoteNode(node) : false;
  const isCard = node ? isCardNode(node) : false;

  const [title, setTitle] = useState("");
  const [markdownSeed, setMarkdownSeed] = useState("");
  const [editorKey, setEditorKey] = useState(0);
  const [idCopied, setIdCopied] = useState(false);
  const [panelWidth, setPanelWidth] = useState(LIST_DETAIL_PANEL_DEFAULT_WIDTH);
  const [resizing, setResizing] = useState(false);
  const editorRef = useRef<MDXEditorMethods>(null);
  const resizeRef = useRef<{ startX: number; startWidth: number } | null>(null);

  useEffect(() => {
    setPanelWidth(readListDetailPanelWidth());
  }, []);

  useEffect(() => {
    if (!resizing) return;
    const prevCursor = document.body.style.cursor;
    const prevSelect = document.body.style.userSelect;
    document.body.style.cursor = "ew-resize";
    document.body.style.userSelect = "none";
    return () => {
      document.body.style.cursor = prevCursor;
      document.body.style.userSelect = prevSelect;
    };
  }, [resizing]);

  const onResizePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    resizeRef.current = { startX: e.clientX, startWidth: panelWidth };
    setResizing(true);
    e.currentTarget.setPointerCapture(e.pointerId);

    const onMove = (ev: PointerEvent) => {
      const start = resizeRef.current;
      if (!start) return;
      const next = clampListDetailPanelWidth(start.startWidth + (ev.clientX - start.startX));
      setPanelWidth(next);
    };

    const onUp = (ev: PointerEvent) => {
      const start = resizeRef.current;
      resizeRef.current = null;
      setResizing(false);
      if (start) {
        const next = clampListDetailPanelWidth(start.startWidth + (ev.clientX - start.startX));
        writeListDetailPanelWidth(next);
        setPanelWidth(next);
      }
      e.currentTarget.releasePointerCapture(ev.pointerId);
      e.currentTarget.removeEventListener("pointermove", onMove);
      e.currentTarget.removeEventListener("pointerup", onUp);
      e.currentTarget.removeEventListener("pointercancel", onUp);
    };

    e.currentTarget.addEventListener("pointermove", onMove);
    e.currentTarget.addEventListener("pointerup", onUp);
    e.currentTarget.addEventListener("pointercancel", onUp);
  };

  useEffect(() => {
    if (!node) return;
    if (isNoteNode(node)) {
      const md = node.markdown ?? "";
      setTitle(node.title);
      setMarkdownSeed(md);
      setEditorKey((k) => k + 1);
    } else if (isCardNode(node)) {
      setTitle(node.title);
      setMarkdownSeed(node.description);
      setEditorKey((k) => k + 1);
    }
    setIdCopied(false);
  }, [nodeId, node]);

  const commitMarkdown = () => {
    if (!node) return;
    const md = normalizeNoteMarkdown(editorRef.current?.getMarkdown() ?? markdownSeed);
    if (isNoteNode(node)) {
      if (md !== normalizeNoteMarkdown(node.markdown ?? "")) {
        updateNote(node.id, { markdown: md });
      }
    } else if (isCardNode(node) && md !== normalizeNoteMarkdown(node.description)) {
      updateCard(node.id, { description: md });
    }
  };

  const commitTitle = () => {
    if (!node) return;
    const next = title.trim();
    if (isNoteNode(node)) {
      if (next !== node.title) updateNote(node.id, { title: next });
    } else if (isCardNode(node) && next !== node.title) {
      updateCard(node.id, { title: next });
    }
  };

  const copyId = () => {
    if (!node) return;
    void navigator.clipboard.writeText(node.id);
    setIdCopied(true);
    window.setTimeout(() => setIdCopied(false), 1200);
  };

  return (
    <aside
      className="group/detail-panel relative flex shrink-0 flex-col border-l border-[var(--border)] bg-[var(--panel-solid)] text-[var(--text)]"
      style={{ width: panelWidth }}
      aria-label="Aufgabendetails"
      data-task-list-detail-panel
    >
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Panelbreite anpassen"
        title="Breite ziehen"
        className={[
          "absolute right-0 top-0 z-10 h-full w-2 translate-x-1/2 touch-none cursor-ew-resize",
          "after:absolute after:inset-y-0 after:left-1/2 after:w-px after:-translate-x-1/2 after:bg-[var(--border)] after:opacity-0 after:transition-opacity",
          "hover:after:opacity-100",
          resizing ? "after:opacity-100 after:bg-sky-500/80" : "group-hover/detail-panel:after:opacity-60",
        ].join(" ")}
        onPointerDown={onResizePointerDown}
      />
      <div className="flex shrink-0 items-start gap-2 border-b border-[var(--border)] px-3 py-2.5">
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-[var(--text)]">
            {isNote ? "Notiz" : isCard ? "Aufgabe" : "Details"}
          </h2>
          {node ? (
            <button
              type="button"
              onClick={() => copyId()}
              className="mt-0.5 inline-flex max-w-full items-center gap-1 rounded-md bg-[var(--control)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--muted)] hover:text-[var(--text)]"
              title={isLoxTaskId(node.id) ? "ID kopieren" : "Legacy-ID kopieren"}
            >
              <span className="min-w-0 truncate">{formatTaskIdForDisplay(node.id)}</span>
              {idCopied ? (
                <Check className="h-3 w-3 shrink-0 text-emerald-600" aria-hidden />
              ) : (
                <Copy className="h-3 w-3 shrink-0 opacity-60" aria-hidden />
              )}
            </button>
          ) : null}
        </div>
        <button
          type="button"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--text)]"
          title="Panel schließen"
          aria-label="Panel schließen"
          onClick={onClose}
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-3 py-3">
        {!node || (!isNote && !isCard) ? (
          <p className="text-xs leading-relaxed text-[var(--muted)]">
            Eintrag nicht gefunden oder nicht bearbeitbar.
          </p>
        ) : (
          <>
            <div className="shrink-0">
              <label className={labelClass} htmlFor="et2-detail-title">
                Titel
              </label>
              <input
                id="et2-detail-title"
                className={fieldClass}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={commitTitle}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    commitTitle();
                    (e.target as HTMLInputElement).blur();
                  }
                }}
                placeholder="(optional)"
              />
            </div>

            <div className="mt-3 flex min-h-0 flex-1 flex-col">
              <label className={`${labelClass} shrink-0`} htmlFor="et2-detail-notes">
                {isNote ? "Notiz" : "Beschreibung / Notizen"}
              </label>
              <div
                className="mt-1 min-h-0 flex-1 overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-600 dark:bg-slate-900"
                style={{ colorScheme: "light" }}
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) commitMarkdown();
                }}
              >
                <NoteMarkdownEditor
                  key={`${nodeId}-${editorKey}`}
                  ref={editorRef}
                  markdown={markdownSeed}
                  className="et2-detail-mdx-editor min-h-[12rem] h-full max-h-none"
                  contentEditableClassName="min-h-[11rem] px-3 py-2 text-sm leading-relaxed prose prose-sm max-w-none dark:prose-invert"
                />
              </div>
            </div>

            <div className="mt-3 flex shrink-0 flex-col gap-1.5 border-t border-[var(--border)] pt-3">
              <button
                type="button"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-xs font-medium text-[var(--text)] hover:bg-[var(--control)]"
                onClick={() => {
                  commitTitle();
                  commitMarkdown();
                  onOpenFullEditor(nodeId);
                }}
              >
                <Maximize2 className="h-3.5 w-3.5" aria-hidden />
                Alle Felder bearbeiten…
              </button>
              {!isNote ? (
                <button
                  type="button"
                  className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-xs font-medium text-[var(--text)] hover:bg-[var(--control)]"
                  onClick={() => drillIntoNode(nodeId)}
                >
                  Hinein navigieren →
                </button>
              ) : null}
              <button
                type="button"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2 py-1.5 text-xs font-medium text-rose-800 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
                onClick={() => {
                  if (onRequestDelete) {
                    onRequestDelete(nodeId);
                    return;
                  }
                  if (window.confirm("Eintrag inkl. Unterbaum löschen?")) removeCard(nodeId);
                }}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden />
                Löschen
              </button>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}