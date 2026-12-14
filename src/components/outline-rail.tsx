"use client";

import { useDraggable, useDroppable } from "@dnd-kit/core";
import { ChevronDown, ChevronRight, GripVertical, PanelLeftClose, PanelLeft, StickyNote } from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";

import { buildBoardOutlineRows } from "@/lib/board-outline";
import { isCoarsePointerDevice } from "@/lib/coarse-pointer";
import {
  outlineDragId,
  outlineGapId,
  outlineNestId,
} from "@/lib/outline-dnd";
import { isNoteNode, nodeDisplayTitle } from "@/lib/tree-node-kind";
import { listSchemeFromAppearance } from "@/lib/board-appearance";
import { totalRightSidebarWidthPx } from "@/lib/detail-sidebar-layout";
import {
  clampOutlineRailWidth,
  constrainOutlineRailWidth,
  OUTLINE_RAIL_DEFAULT_WIDTH,
  outlineRailWidthFromDrag,
  readOutlineRailWidth,
  writeOutlineRailWidth,
} from "@/lib/outline-rail-width";
import { noteAccentClasses } from "@/lib/note-accent";
import { isTaskMarkedDone } from "@/lib/task-tags";
import { useTaskTreeStore } from "@/store/task-tree-store";
import type { TaskNode } from "@/types/task-node";

import type { TaskTitleSaveMeta } from "./task-row";

export type OutlineRailVariant = "rail" | "light";

export interface OutlineRailProps {
  roots: TaskNode[];
  collapsedIds: ReadonlySet<string>;
  contextNodeId: string | null;
  hideCompletedTasks: boolean;
  completedTag: string;
  nestDropTargetId?: string | null;
  onSelectNode: (nodeId: string) => void;
  onToggleCollapsed: (nodeId: string) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  variant?: OutlineRailVariant;
  keyboardFocusNodeId?: string | null;
  titleEditNodeId?: string | null;
  onTitleSave?: (nodeId: string, title: string, meta?: TaskTitleSaveMeta) => void;
  onTitleEditCancel?: (nodeId: string) => void;
  onOpenDetails?: (nodeId: string) => void;
}

function OutlineGap({
  listParentId,
  beforeId,
}: {
  listParentId: string | null;
  beforeId: string | null;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: outlineGapId(listParentId, beforeId),
    data: { kind: "outlineGap" as const, listParentId, beforeId },
  });
  return (
    <div
      ref={setNodeRef}
      data-outline-drop-id={outlineGapId(listParentId, beforeId)}
      className="relative z-[1] h-0 w-full"
      aria-hidden
    >
      <div className="absolute inset-x-0 top-0 h-2 -translate-y-1/2" />
      {isOver ? (
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-0.5 -translate-y-1/2 bg-[var(--list-insert-line)] shadow-[0_0_8px_var(--list-insert-line-glow)]"
          role="presentation"
        />
      ) : null}
    </div>
  );
}

function OutlineRow({
  node,
  depth,
  selected,
  keyboardFocus,
  done,
  collapsed,
  hasChildren,
  isNestTarget,
  light,
  isTitleEditing,
  onSelect,
  onToggleCollapsed,
  onOpenDetails,
  onTitleSave,
  onTitleEditCancel,
}: {
  node: TaskNode;
  depth: number;
  selected: boolean;
  keyboardFocus: boolean;
  done: boolean;
  collapsed: boolean;
  hasChildren: boolean;
  isNestTarget: boolean;
  light: boolean;
  isTitleEditing: boolean;
  onSelect: () => void;
  onToggleCollapsed: () => void;
  onOpenDetails?: () => void;
  onTitleSave?: (title: string, meta?: TaskTitleSaveMeta) => void;
  onTitleEditCancel?: () => void;
}) {
  const noteAccentColor = useTaskTreeStore((s) => s.noteAccentColor);
  const appearance = useTaskTreeStore((s) => s.appearance);
  const accent = noteAccentClasses(noteAccentColor, listSchemeFromAppearance(appearance));
  const { attributes, listeners, setNodeRef: setDragRef, isDragging } = useDraggable({
    id: outlineDragId(node.id),
    data: { kind: "outlineCard" as const, source: "outline" as const, nodeId: node.id },
    disabled: isTitleEditing,
  });
  const { setNodeRef: setDropRef, isOver } = useDroppable({
    id: outlineNestId(node.id),
    data: { kind: "outlineNest" as const, nodeId: node.id },
    disabled: isDragging || isTitleEditing,
  });

  const [titleDraft, setTitleDraft] = useState(node.title);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const titleEditStartedAtRef = useRef(0);
  const coarsePointer = isCoarsePointerDevice();

  useEffect(() => {
    if (!isTitleEditing) return;
    setTitleDraft(node.title);
    titleEditStartedAtRef.current = Date.now();
    titleInputRef.current?.focus({ preventScroll: true });
    titleInputRef.current?.select();
  }, [isTitleEditing, node.id, node.title]);

  const commitTitle = (meta?: TaskTitleSaveMeta) => {
    onTitleSave?.(titleDraft, meta);
  };

  const onTitleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      commitTitle(e.shiftKey ? { addSiblingAfter: true } : undefined);
    } else if (e.key === "Escape") {
      e.preventDefault();
      onTitleEditCancel?.();
    }
  };

  return (
    <div
      ref={(el) => {
        setDragRef(el);
        setDropRef(el);
      }}
      data-outline-drop-id={outlineNestId(node.id)}
      data-outline-node-id={node.id}
      className={[
        "group relative flex touch-none cursor-grab items-center gap-0.5 text-left text-[var(--text)] active:cursor-grabbing",
        light ? "px-1 py-1 text-sm" : "px-0.5 py-0.5 text-[13px] leading-snug",
        selected
          ? "bg-[var(--control-hover)] font-medium"
          : "hover:bg-[var(--control)]",
        keyboardFocus ? "list-strip-cursor" : "",
        isDragging ? "opacity-40" : "",
        isNestTarget || isOver
          ? "list-strip-nest-target"
          : "",
      ].join(" ")}
      style={{ paddingLeft: `${(light ? 8 : 4) + depth * (light ? 16 : 12)}px` }}
      {...(isTitleEditing ? {} : attributes)}
      {...(isTitleEditing ? {} : listeners)}
      aria-current={keyboardFocus ? "true" : undefined}
      onPointerDownCapture={(e) => {
        if (e.button !== 0 || isTitleEditing) return;
        onSelect();
      }}
    >
      <span
        className={[
          "flex shrink-0 items-center justify-center text-[var(--muted)] opacity-70",
          light ? "h-6 w-4" : "h-5 w-3.5",
        ].join(" ")}
        aria-hidden
      >
        <GripVertical className={light ? "h-3.5 w-3.5" : "h-3 w-3"} />
      </span>
      {hasChildren ? (
        <button
          type="button"
          className={[
            "flex shrink-0 items-center justify-center rounded text-[var(--muted)] hover:text-[var(--text)]",
            light ? "h-6 w-6" : "h-5 w-5",
          ].join(" ")}
          aria-label={collapsed ? "Aufklappen" : "Zuklappen"}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onToggleCollapsed();
          }}
        >
          {collapsed ? (
            <ChevronRight className={light ? "h-4 w-4" : "h-3.5 w-3.5"} aria-hidden />
          ) : (
            <ChevronDown className={light ? "h-4 w-4" : "h-3.5 w-3.5"} aria-hidden />
          )}
        </button>
      ) : (
        <span className={light ? "w-6 shrink-0" : "w-5 shrink-0"} aria-hidden />
      )}
      {isTitleEditing ? (
        <input
          ref={titleInputRef}
          value={titleDraft}
          onChange={(e) => setTitleDraft(e.target.value)}
          onKeyDown={onTitleKeyDown}
          onBlur={() => {
            if (coarsePointer) return;
            if (Date.now() - titleEditStartedAtRef.current < 120) {
              window.setTimeout(() => {
                titleInputRef.current?.focus({ preventScroll: true });
              }, 0);
              return;
            }
            commitTitle();
          }}
          onPointerDown={(e) => e.stopPropagation()}
          autoFocus
          className="min-w-0 flex-1 rounded border border-[var(--list-focus)] bg-[var(--panel-solid)] px-1.5 py-0.5 text-sm text-[var(--text)] outline-none ring-2 ring-[var(--list-ring)]"
          aria-label="Titel"
        />
      ) : (
        <button
          type="button"
          className={[
            "min-w-0 flex-1 truncate text-left py-0.5",
            done ? "text-[var(--muted)] line-through" : "",
          ].join(" ")}
          title={nodeDisplayTitle(node)}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onSelect();
          }}
          onDoubleClick={(e) => {
            if (!onOpenDetails) return;
            e.preventDefault();
            e.stopPropagation();
            onOpenDetails();
          }}
          onContextMenu={(e) => {
            if (!onOpenDetails) return;
            e.preventDefault();
            e.stopPropagation();
            onSelect();
            onOpenDetails();
          }}
        >
          {isNoteNode(node) ? (
            <StickyNote
              className={[
                "mr-1 inline shrink-0",
                light ? "h-3.5 w-3.5" : "h-3 w-3",
                accent.outlineIcon,
              ].join(" ")}
              aria-hidden
            />
          ) : null}
          {nodeDisplayTitle(node)}
        </button>
      )}
    </div>
  );
}

function OutlineTreeList({
  rows,
  collapsedIds,
  completedTag,
  nestDropTargetId,
  selectedNodeId,
  keyboardFocusNodeId,
  titleEditNodeId,
  light,
  onSelectNode,
  onToggleCollapsed,
  onTitleSave,
  onTitleEditCancel,
  onOpenDetails,
}: {
  rows: ReturnType<typeof buildBoardOutlineRows>;
  collapsedIds: ReadonlySet<string>;
  completedTag: string;
  nestDropTargetId: string | null;
  selectedNodeId: string | null;
  keyboardFocusNodeId?: string | null;
  titleEditNodeId?: string | null;
  light: boolean;
  onSelectNode: (nodeId: string) => void;
  onToggleCollapsed: (nodeId: string) => void;
  onTitleSave?: (nodeId: string, title: string, meta?: TaskTitleSaveMeta) => void;
  onTitleEditCancel?: (nodeId: string) => void;
  onOpenDetails?: (nodeId: string) => void;
}) {
  return (
    <ul className="space-y-0">
      {rows.map((row) => {
        const listParentId = row.listParentId || null;
        const selected = selectedNodeId === row.node.id;
        const done = isTaskMarkedDone(row.node, completedTag);
        const hasChildren = row.node.children.length > 0;
        const collapsed = collapsedIds.has(row.node.id);
        const nextSibling = rows.find(
          (r) =>
            r.listParentId === row.listParentId &&
            r.siblingIndex === row.siblingIndex + 1,
        );
        return (
          <li key={row.node.id}>
            {row.siblingIndex === 0 ? (
              <OutlineGap listParentId={listParentId} beforeId={row.node.id} />
            ) : null}
            <OutlineRow
              node={row.node}
              depth={row.depth}
              selected={selected}
              keyboardFocus={keyboardFocusNodeId === row.node.id}
              done={done}
              collapsed={collapsed}
              hasChildren={hasChildren}
              isNestTarget={nestDropTargetId === row.node.id}
              light={light}
              isTitleEditing={titleEditNodeId === row.node.id}
              onSelect={() => onSelectNode(row.node.id)}
              onToggleCollapsed={() => onToggleCollapsed(row.node.id)}
              onOpenDetails={onOpenDetails ? () => onOpenDetails(row.node.id) : undefined}
              onTitleSave={
                onTitleSave
                  ? (title, meta) => onTitleSave(row.node.id, title, meta)
                  : undefined
              }
              onTitleEditCancel={
                onTitleEditCancel ? () => onTitleEditCancel(row.node.id) : undefined
              }
            />
            {row.isLastSibling ? (
              <OutlineGap listParentId={listParentId} beforeId={null} />
            ) : (
              <OutlineGap
                listParentId={listParentId}
                beforeId={nextSibling?.node.id ?? null}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function OutlineRail({
  roots,
  collapsedIds,
  contextNodeId,
  hideCompletedTasks,
  completedTag,
  nestDropTargetId = null,
  onSelectNode,
  onToggleCollapsed,
  open: openProp,
  onOpenChange,
  variant = "rail",
  keyboardFocusNodeId = null,
  titleEditNodeId = null,
  onTitleSave,
  onTitleEditCancel,
  onOpenDetails,
}: OutlineRailProps) {
  const [internalOpen, setInternalOpen] = useState(true);
  const open = openProp ?? internalOpen;
  const setOpen = (v: boolean) => {
    onOpenChange?.(v);
    if (openProp === undefined) setInternalOpen(v);
  };
  const light = variant === "light";

  const [panelWidth, setPanelWidth] = useState(OUTLINE_RAIL_DEFAULT_WIDTH);
  const [resizing, setResizing] = useState(false);
  const asideRef = useRef<HTMLElement>(null);
  const resizeRef = useRef<{ startX: number; startWidth: number } | null>(null);

  const applyPanelWidth = (next: number) => {
    const row = asideRef.current?.parentElement;
    if (!row) {
      const clamped = clampOutlineRailWidth(next);
      setPanelWidth(clamped);
      return clamped;
    }
    const detailWidth = totalRightSidebarWidthPx(row);
    const clamped = constrainOutlineRailWidth(next, row.clientWidth, detailWidth);
    setPanelWidth(clamped);
    return clamped;
  };

  useEffect(() => {
    if (light) return;
    const stored = readOutlineRailWidth();
    const frame = requestAnimationFrame(() => {
      applyPanelWidth(stored);
    });
    return () => cancelAnimationFrame(frame);
  }, [light]);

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
      const next = outlineRailWidthFromDrag(start.startWidth, start.startX, ev.clientX);
      applyPanelWidth(next);
    };

    const onUp = (ev: PointerEvent) => {
      const start = resizeRef.current;
      resizeRef.current = null;
      setResizing(false);
      if (start) {
        const next = outlineRailWidthFromDrag(start.startWidth, start.startX, ev.clientX);
        const clamped = applyPanelWidth(next);
        writeOutlineRailWidth(clamped);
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

  // Struktur: volle Hierarchie ohne Erledigt-Filter, damit Umsortieren vorhersehbar bleibt.
  const rows = useMemo(
    () => buildBoardOutlineRows(roots, false, completedTag, collapsedIds),
    [roots, completedTag, collapsedIds],
  );

  const selectedNodeId = light ? (keyboardFocusNodeId ?? contextNodeId) : contextNodeId;

  const treeList = (
    <OutlineTreeList
      rows={rows}
      collapsedIds={collapsedIds}
      completedTag={completedTag}
      nestDropTargetId={nestDropTargetId}
      selectedNodeId={selectedNodeId}
      keyboardFocusNodeId={keyboardFocusNodeId}
      titleEditNodeId={titleEditNodeId}
      light={light}
      onSelectNode={onSelectNode}
      onToggleCollapsed={onToggleCollapsed}
      onTitleSave={onTitleSave}
      onTitleEditCancel={onTitleEditCancel}
      onOpenDetails={onOpenDetails}
    />
  );

  if (light) {
    return (
      <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-[var(--list-bg)] text-[var(--list-text)]">
        <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col px-3 sm:px-6">
          <div className="min-h-0 flex-1 overflow-y-auto py-3">
            {rows.length === 0 ? (
              <p className="px-2 py-10 text-center text-sm text-[var(--muted)]">
                Noch keine Karten.{" "}
                <kbd className="rounded border border-[var(--border)] bg-[var(--panel-solid)] px-1.5 py-0.5 font-mono text-[11px]">
                  Enter
                </kbd>{" "}
                legt die erste Karte an.
              </p>
            ) : (
              treeList
            )}
          </div>
        </div>
        <div className="shrink-0 border-t border-[var(--border)] bg-[var(--panel-solid)] px-3 py-2 sm:px-6">
          <p className="mx-auto flex max-w-3xl flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--muted)]">
            <span>
              <kbd className="rounded border border-[var(--border)] bg-[var(--bg)] px-1 font-mono text-[10px]">↑↓</kbd>{" "}
              navigieren
            </span>
            <span>
              <kbd className="rounded border border-[var(--border)] bg-[var(--bg)] px-1 font-mono text-[10px]">←→</kbd>{" "}
              auf/zu
            </span>
            <span>
              <kbd className="rounded border border-[var(--border)] bg-[var(--bg)] px-1 font-mono text-[10px]">Enter</kbd>{" "}
              Karte
            </span>
            <span>
              <kbd className="rounded border border-[var(--border)] bg-[var(--bg)] px-1 font-mono text-[10px]">Tab</kbd>{" "}
              Kind
            </span>
            <span>
              <kbd className="rounded border border-[var(--border)] bg-[var(--bg)] px-1 font-mono text-[10px]">⇧Enter</kbd>{" "}
              Notiz
            </span>
            <span>
              <kbd className="rounded border border-[var(--border)] bg-[var(--bg)] px-1 font-mono text-[10px]">F2</kbd>{" "}
              Details
            </span>
            <span>
              <kbd className="rounded border border-[var(--border)] bg-[var(--bg)] px-1 font-mono text-[10px]">Entf</kbd>{" "}
              löschen
            </span>
            <span>
              <kbd className="rounded border border-[var(--border)] bg-[var(--bg)] px-1 font-mono text-[10px]">?</kbd>{" "}
              Hilfe
            </span>
          </p>
        </div>
      </div>
    );
  }

  if (!open) {
    return (
      <div className="flex w-10 shrink-0 flex-col items-center border-r border-[var(--border)] bg-[var(--panel-solid)] py-2">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--muted)] hover:bg-[var(--control)] hover:text-[var(--text)]"
          title="Struktur zeigen"
          aria-label="Struktur zeigen"
        >
          <PanelLeft className="h-4 w-4" aria-hidden />
        </button>
      </div>
    );
  }

  return (
    <aside
      ref={asideRef}
      className="et2-panel group/outline-rail relative flex shrink-0 flex-none flex-col border-r"
      style={{ width: panelWidth }}
      data-et2-outline-rail
    >
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Struktur-Leiste Breite anpassen"
        title="Breite ziehen"
        className={[
          "et2-resize-handle et2-resize-handle--right",
          resizing ? "et2-resize-handle-active" : "",
        ].join(" ")}
        onPointerDown={onResizePointerDown}
      />
      <div className="et2-panel-header flex items-center justify-between gap-2">
        <div className="min-w-0 px-1">
          <p className="et2-eyebrow">Struktur</p>
          <p className="truncate text-[10px] text-[var(--muted)] opacity-80">
            Ziehen zum Umsortieren / Nesten
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="et2-icon-btn h-7 w-7 shrink-0"
          title="Struktur einklappen"
          aria-label="Struktur einklappen"
        >
          <PanelLeftClose className="h-3.5 w-3.5" aria-hidden />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-1 py-1">
        {rows.length === 0 ? (
          <p className="px-2 py-4 text-xs text-[var(--muted)]">Noch keine Karten.</p>
        ) : (
          treeList
        )}
        {hideCompletedTasks ? (
          <p className="px-2 pb-2 pt-1 text-[10px] text-[var(--muted)]">
            Erledigte sind in der Liste ausgeblendet, in der Struktur weiterhin sichtbar.
          </p>
        ) : null}
      </div>
    </aside>
  );
}
