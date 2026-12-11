"use client";

import { Trash2, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import type { MDXEditorMethods } from "@mdxeditor/editor";

import { formatTaskIdForDisplay, isLoxTaskId } from "@/lib/task-id";
import { noteAccentClasses } from "@/lib/note-accent";
import { isNoteNode, normalizeNoteMarkdown } from "@/lib/tree-node-kind";
import { findNodeById } from "@/lib/tree-utils";
import { useTaskTreeStore } from "@/store/task-tree-store";
import type { NoteEditableFields } from "@/types/task-node";

import { NoteMarkdownEditor } from "./note-markdown-editor";

export type NoteEditorSaveMeta = { addSiblingAfter?: boolean };

export interface NoteEditorDialogProps {
  open: boolean;
  nodeId: string | null;
  onClose: () => void;
  onSave: (nodeId: string, fields: NoteEditableFields, meta?: NoteEditorSaveMeta) => void;
  onRequestDelete?: () => void;
}

export function NoteEditorDialog({
  open,
  nodeId,
  onClose,
  onSave,
  onRequestDelete,
}: NoteEditorDialogProps) {
  const titleId = useId();
  const markdownId = useId();
  const roots = useTaskTreeStore((s) => s.roots);
  const noteAccentColor = useTaskTreeStore((s) => s.noteAccentColor);
  const accent = noteAccentClasses(noteAccentColor);
  const node = nodeId ? findNodeById(roots, nodeId) : null;

  const [title, setTitle] = useState("");
  const [markdownSeed, setMarkdownSeed] = useState("");
  const [markdown, setMarkdown] = useState("");
  const [editorKey, setEditorKey] = useState(0);
  const editorRef = useRef<MDXEditorMethods>(null);

  useEffect(() => {
    if (!open || !nodeId) return;
    const n = findNodeById(useTaskTreeStore.getState().roots, nodeId);
    if (!n || !isNoteNode(n)) return;
    const md = n.markdown ?? "";
    setTitle(n.title);
    setMarkdown(md);
    setMarkdownSeed(md);
    setEditorKey((k) => k + 1);
  }, [open, nodeId]);

  useEffect(() => {
    if (!open || !nodeId) return;
    const t = window.setTimeout(() => {
      editorRef.current?.focus(undefined, { preventScroll: true, defaultSelection: "rootEnd" });
    }, 80);
    return () => clearTimeout(t);
  }, [open, nodeId, editorKey]);

  if (!open || !nodeId) return null;

  if (!node || !isNoteNode(node)) {
    return (
      <div
        className="fixed inset-0 z-[1100] flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
        role="presentation"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
          <p className="text-sm text-slate-600">Notiz nicht gefunden.</p>
          <button
            type="button"
            onClick={onClose}
            className="mt-3 w-full rounded-lg bg-slate-100 px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-200"
          >
            Schließen
          </button>
        </div>
      </div>
    );
  }

  const currentMarkdown = () =>
    normalizeNoteMarkdown(editorRef.current?.getMarkdown() ?? markdown);

  const saveFields = (meta?: NoteEditorSaveMeta) => {
    onSave(
      node.id,
      {
        title: title.trim(),
        markdown: currentMarkdown(),
      },
      meta,
    );
    if (!meta?.addSiblingAfter) onClose();
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    saveFields();
  };

  return (
    <div
      className="et2-dialog-overlay"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="et2-dialog et2-dialog-lg flex h-[min(92dvh,44rem)] w-full max-w-2xl flex-col overflow-hidden sm:h-[min(88vh,44rem)]"
        style={{ colorScheme: "light" }}
        onMouseDown={(e) => e.stopPropagation()}
        onSubmit={onSubmit}
      >
        <div className="et2-dialog-header">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id={titleId} className="et2-dialog-title">
                Notiz
              </h2>
              <span className="truncate font-mono text-[10px] text-slate-400">
                {formatTaskIdForDisplay(node.id)}
                {isLoxTaskId(node.id) ? "" : " · Legacy"}
              </span>
            </div>
            <p className="mt-0.5 text-[10px] text-slate-400">
              WYSIWYG · Quelltext in der Toolbar
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="et2-icon-btn shrink-0"
            aria-label="Schließen"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-hidden px-4 py-3">
          <input
            id="note-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={["et2-field text-sm", accent.editorRing].join(" ")}
            placeholder="Titel (optional)"
          />
          <div
            id={markdownId}
            className={[
              "note-mdx-editor flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-slate-200 focus-within:ring-2",
              accent.editorRing,
            ].join(" ")}
          >
            <NoteMarkdownEditor
              key={editorKey}
              ref={editorRef}
              markdown={markdownSeed}
              onChange={(value) => setMarkdown(value)}
              contentEditableClassName="note-mdx-content min-h-[10rem] px-3 py-2 text-sm leading-relaxed text-slate-900 outline-none"
              placeholder="Notiz schreiben…"
            />
          </div>
        </div>

        <div className="et2-dialog-footer">
          {onRequestDelete ? (
            <button
              type="button"
              onClick={onRequestDelete}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-200 bg-white text-red-600 transition hover:bg-red-50"
              title="Löschen"
              aria-label="Löschen"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
            </button>
          ) : null}
          <div className="ml-auto flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="et2-btn h-9 px-3.5 text-sm"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              className={["h-9 rounded-lg px-4 text-sm font-medium text-white", accent.editorPrimary].join(
                " ",
              )}
            >
              Speichern
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
