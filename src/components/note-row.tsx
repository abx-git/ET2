"use client";

import { useDraggable, useDroppable } from "@dnd-kit/core";
import {
  ChevronRight,
  ClipboardPaste,
  Download,
  FileStack,
  Sparkles,
  ListPlus,
  MoreHorizontal,
  Pencil,
  StickyNote,
  Trash2,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type MouseEvent,
} from "react";
import { createPortal } from "react-dom";

import type { CardInteractionMode } from "@/lib/card-expand";
import type { BoardPaneId } from "@/lib/board-pane";
import { listSchemeFromAppearance } from "@/lib/board-appearance";
import { isCoarsePointerDevice } from "@/lib/coarse-pointer";
import { contextCardDragId, contextNestDropId } from "@/lib/context-list-dnd";
import { noteAccentClasses, noteAccentCssVars } from "@/lib/note-accent";
import { nodeDisplayTitle } from "@/lib/tree-node-kind";
import { useTaskTreeStore } from "@/store/task-tree-store";
import type { TaskNode } from "@/types/task-node";

import { NoteMarkdownContent } from "./note-markdown-content";

const rowMenuItemClass = "et2-list-menu-item";
const rowMenuItemDangerClass = "et2-list-menu-item et2-list-menu-item-danger";
const rowMenuPanelClass = "et2-list-menu";

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!target) return false;
  const el =
    target instanceof Element ? target : target instanceof Text ? target.parentElement : null;
  return Boolean(
    el?.closest("button, input, textarea, select, a, [role='menu'], [role='menuitem']"),
  );
}

export interface NoteRowProps {
  node: TaskNode;
  paneId: BoardPaneId;
  isSearchFocus?: boolean;
  isKeyboardFocus?: boolean;
  /** Cursor im inaktiven Split-Panel (gedimmt). */
  focusMuted?: boolean;
  isNestDropTarget?: boolean;
  nestDepth?: number;
  isCollapsed?: boolean;
  interactionMode?: CardInteractionMode;
  onSelect: () => void;
  onDrillIn: () => void;
  onToggleExpand?: () => void;
  onAddChild: () => void;
  onOpenDetails: () => void;
  onRequestExport?: () => void;
  onRequestAiRefinementExport?: () => void;
  onRequestAiRefinementApply?: () => void;
  onRequestInsertTemplate?: () => void;
  onRequestDelete?: () => void;
}

export function NoteRow({
  node,
  paneId,
  isSearchFocus = false,
  isKeyboardFocus = false,
  focusMuted = false,
  isNestDropTarget = false,
  nestDepth = 0,
  isCollapsed = true,
  interactionMode = "navigate",
  onSelect,
  onDrillIn,
  onToggleExpand,
  onAddChild,
  onOpenDetails,
  onRequestExport,
  onRequestAiRefinementExport,
  onRequestAiRefinementApply,
  onRequestInsertTemplate,
  onRequestDelete,
}: NoteRowProps) {
  const noteAccentColor = useTaskTreeStore((s) => s.noteAccentColor);
  const appearance = useTaskTreeStore((s) => s.appearance);
  const listScheme = listSchemeFromAppearance(appearance);
  const accent = noteAccentClasses(noteAccentColor, listScheme);
  const headingId = useId();
  const menuRef = useRef<HTMLDivElement>(null);
  const menuPanelRef = useRef<HTMLDivElement>(null);
  const [coarsePointer, setCoarsePointer] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState<{ top: number; left: number } | null>(null);

  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: contextCardDragId(paneId, node.id),
    data: { kind: "contextCard" as const, nodeId: node.id, paneId },
  });

  const { setNodeRef: setDropRef, isOver } = useDroppable({
    id: contextNestDropId(paneId, node.id),
    data: { kind: "contextNest" as const, nodeId: node.id, paneId },
    disabled: isDragging,
  });

  const setRefs = useCallback(
    (el: HTMLElement | null) => {
      setNodeRef(el);
      setDropRef(el);
    },
    [setNodeRef, setDropRef],
  );

  useEffect(() => {
    setCoarsePointer(isCoarsePointerDevice());
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const t = e.target;
      if (menuRef.current?.contains(t instanceof Node ? t : null)) return;
      if (menuPanelRef.current?.contains(t instanceof Node ? t : null)) return;
      setMenuOpen(false);
    };
    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, [menuOpen]);

  const hasChildren = node.children.length > 0;
  const expandMode = interactionMode === "expand";
  const activateChildren = () => {
    if (expandMode) onToggleExpand?.();
    else onDrillIn();
  };
  const displayTitle = nodeDisplayTitle(node);
  const hasExplicitTitle = Boolean(node.title.trim());
  const hasMarkdown = Boolean((node.markdown ?? "").trim());

  const style = {
    ...(transform
      ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
      : {}),
    ...(nestDepth > 0 ? { marginLeft: `${nestDepth * 12}px` } : {}),
    ...noteAccentCssVars(noteAccentColor, listScheme),
  };

  const openMenu = (top: number, left: number) => {
    setMenuAnchor({ top, left });
    setMenuOpen(true);
  };

  const handleContextMenu = (e: MouseEvent) => {
    if (coarsePointer || isDragging) return;
    const el =
      e.target instanceof Element
        ? e.target
        : e.target instanceof Text
          ? e.target.parentElement
          : null;
    if (el?.closest("a, [role='menu'], [role='menuitem']")) return;
    e.preventDefault();
    onSelect();
    onOpenDetails();
  };

  const menu =
    menuOpen && menuAnchor ? (
      <div
        ref={menuPanelRef}
        role="menu"
        style={{ top: menuAnchor.top, left: menuAnchor.left }}
        className={rowMenuPanelClass}
      >
        <button
          type="button"
          role="menuitem"
          className={rowMenuItemClass}
          onClick={() => {
            setMenuOpen(false);
            onOpenDetails();
          }}
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden />
          Bearbeiten
        </button>
        {onRequestExport ? (
          <button
            type="button"
            role="menuitem"
            className={rowMenuItemClass}
            onClick={() => {
              setMenuOpen(false);
              onRequestExport();
            }}
          >
            <Download className="h-3.5 w-3.5" aria-hidden />
            Exportieren…
          </button>
        ) : null}
        {onRequestAiRefinementExport ? (
          <button
            type="button"
            role="menuitem"
            className={rowMenuItemClass}
            onClick={() => {
              setMenuOpen(false);
              onRequestAiRefinementExport();
            }}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden />
            Export for AI Prompt
          </button>
        ) : null}
        {onRequestAiRefinementApply ? (
          <button
            type="button"
            role="menuitem"
            className={rowMenuItemClass}
            onClick={() => {
              setMenuOpen(false);
              onRequestAiRefinementApply();
            }}
          >
            <ClipboardPaste className="h-3.5 w-3.5" aria-hidden />
            Apply AI refinement…
          </button>
        ) : null}
        {onRequestInsertTemplate ? (
          <button
            type="button"
            role="menuitem"
            className={rowMenuItemClass}
            onClick={() => {
              setMenuOpen(false);
              onRequestInsertTemplate();
            }}
          >
            <FileStack className="h-3.5 w-3.5" aria-hidden />
            Vorlage einfügen…
          </button>
        ) : null}
        {onRequestDelete ? (
          <button
            type="button"
            role="menuitem"
            className={rowMenuItemDangerClass}
            onClick={() => {
              setMenuOpen(false);
              onRequestDelete();
            }}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden />
            Löschen
          </button>
        ) : null}
      </div>
    ) : null;

  return (
    <article
      ref={setRefs}
      data-task-card-id={node.id}
      data-board-pane={paneId}
      aria-labelledby={headingId}
      style={style}
      {...attributes}
      {...listeners}
      tabIndex={isKeyboardFocus ? -1 : undefined}
      aria-current={isKeyboardFocus ? "true" : undefined}
      onPointerDownCapture={(e) => {
        if (e.button !== 0) return;
        onSelect();
      }}
      onClick={(e) => {
        if (isInteractiveTarget(e.target)) return;
        onSelect();
      }}
      onDoubleClick={(e) => {
        if (isInteractiveTarget(e.target)) return;
        e.preventDefault();
        if (hasChildren) activateChildren();
        else onOpenDetails();
      }}
      onContextMenu={handleContextMenu}
      className={[
        "group relative flex touch-none cursor-grab items-stretch gap-1 px-2 py-1.5 transition active:cursor-grabbing list-strip-row",
        nestDepth > 0 ? accent.cardClassNested : accent.cardClass,
        isDragging ? "opacity-40" : "",
        isNestDropTarget || isOver ? "list-strip-nest-target" : "",
        isSearchFocus ? "list-strip-search" : "",
        isKeyboardFocus && !isSearchFocus
          ? focusMuted
            ? "list-strip-cursor-muted"
            : "list-strip-cursor"
          : "",
      ].join(" ")}
    >
      <span className={["list-strip-status-bar", accent.accentBar].join(" ")} aria-hidden />

      <div
        className={["mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center", accent.icon].join(
          " ",
        )}
      >
        <StickyNote className="h-4 w-4" aria-hidden />
      </div>

      <div className="min-w-0 flex-1">
        {hasExplicitTitle ? (
          <button
            type="button"
            id={headingId}
            className={[
              "mb-0.5 w-full truncate text-left text-sm font-medium text-[var(--list-text)] hover:underline",
            ].join(" ")}
            title={displayTitle}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onOpenDetails();
            }}
          >
            {displayTitle}
          </button>
        ) : (
          <span id={headingId} className="sr-only">
            {displayTitle}
          </span>
        )}
        {hasMarkdown ? (
          <NoteMarkdownContent markdown={node.markdown} compact />
        ) : (
          <p className="mt-0.5 text-[11px] italic text-[var(--list-muted)]">Leere Notiz — zum Bearbeiten öffnen</p>
        )}
      </div>

      <div
        className={[
          "list-strip-actions flex shrink-0 items-center gap-0.5",
          coarsePointer || isKeyboardFocus ? "list-strip-actions-visible" : "",
        ].join(" ")}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="list-icon-btn"
          title="Unterkarte"
          aria-label="Unterkarte anlegen"
          onClick={(e) => {
            e.stopPropagation();
            onAddChild();
          }}
        >
          <ListPlus className="h-3.5 w-3.5" aria-hidden />
        </button>
        {hasChildren ? (
          <button
            type="button"
            className="list-icon-btn"
            title={expandMode ? (isCollapsed ? "Aufklappen" : "Zuklappen") : "Hinein"}
            aria-label={
              expandMode
                ? isCollapsed
                  ? "Aufklappen"
                  : "Zuklappen"
                : "Hinein navigieren"
            }
            onClick={(e) => {
              e.stopPropagation();
              activateChildren();
            }}
          >
            <ChevronRight
              className={[
                "h-3.5 w-3.5 transition",
                expandMode && !isCollapsed ? "rotate-90" : "",
              ].join(" ")}
              aria-hidden
            />
          </button>
        ) : null}
        <div ref={menuRef} className="relative">
          <button
            type="button"
            className="list-icon-btn"
            title="Aktionen"
            aria-label="Aktionen"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={(e) => {
              e.stopPropagation();
              onSelect();
              const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
              openMenu(rect.bottom + 4, rect.right - 176);
            }}
          >
            <MoreHorizontal className="h-3.5 w-3.5" aria-hidden />
          </button>
          {menu ? createPortal(menu, document.body) : null}
        </div>
      </div>
    </article>
  );
}
