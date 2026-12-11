"use client";

import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";

export interface UnsavedChangesDialogProps {
  open: boolean;
  title: string;
  message: string;
  showSave?: boolean;
  saveLabel?: string;
  discardLabel?: string;
  cancelLabel?: string;
  busy?: boolean;
  onCancel: () => void;
  onDiscard: () => void;
  onSave?: () => void;
}

export function UnsavedChangesDialog({
  open,
  title,
  message,
  showSave = true,
  saveLabel = "Speichern",
  discardLabel = "Verwerfen und fortfahren",
  cancelLabel = "Abbrechen",
  busy = false,
  onCancel,
  onDiscard,
  onSave,
}: UnsavedChangesDialogProps) {
  const titleId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    cancelRef.current?.focus();
  }, [open]);

  if (!open) return null;

  const layer = (
    <div
      className="et2-dialog-overlay et2-dialog-overlay-high"
      role="presentation"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="et2-dialog et2-dialog-md p-5"
        onPointerDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            onCancel();
          }
        }}
      >
        <h2 id={titleId} className="et2-dialog-title text-base">
          {title}
        </h2>
        <p className="et2-dialog-subtitle mt-3 whitespace-pre-line text-sm leading-relaxed">
          {message}
        </p>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            ref={cancelRef}
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="et2-btn min-h-11 px-4 py-2 text-sm disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onDiscard}
            className="min-h-11 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-950 hover:bg-amber-100 disabled:opacity-50"
          >
            {discardLabel}
          </button>
          {showSave && onSave ? (
            <button
              type="button"
              disabled={busy}
              onClick={onSave}
              className="et2-btn-accent min-h-11 px-4 py-2 text-sm disabled:opacity-50"
            >
              {busy ? "Speichert …" : saveLabel}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(layer, document.body) : layer;
}