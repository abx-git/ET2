"use client";

import { useDraggable, useDroppable } from "@dnd-kit/core";
import {
  ChevronRight,
  Circle,
  CircleCheck,
  ClipboardPaste,
  Download,
  ExternalLink,
  FileStack,
  Sparkles,
  ListPlus,
  MoreHorizontal,
  Pencil,
  StickyNote,
  Terminal,
  Trash2,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { createPortal } from "react-dom";

import { NoteMarkdownContent } from "@/components/note-markdown-content";
import {
  aggregateNextDueOpen,
  aggregateOverdueDue,
  formatDueHint,
  isDueOverdue,
} from "@/lib/aggregates";
import type { CardFieldVisibility } from "@/lib/card-field-visibility";
import { listSchemeFromAppearance } from "@/lib/board-appearance";
import {
  CARD_COLOR_OPTIONS,
  cardColorAccentClass,
  cardColorClass,
  cardColorCssVars,
  type CardColorId,
} from "@/lib/card-color";
import { CardIconBadge } from "@/components/card-icon-badge";
import type { BoardPaneId } from "@/lib/board-pane";
import { isCoarsePointerDevice } from "@/lib/coarse-pointer";
import { writeClipboardText } from "@/lib/clipboard";
import { contextCardDragId, contextNestDropId } from "@/lib/context-list-dnd";
import {
  effortTotalsIsEmpty,
  formatEffortTotals,
  rollupDisplayTotals,
} from "@/lib/task-effort";
import { formatTaskIdForDisplay } from "@/lib/task-id";
import { getTaskCommand } from "@/lib/task-command";
import { taskLinkHref } from "@/lib/task-link";
import {
  isTaskMarkedDone,
  setCompletedTagOnTags,
  tagChipClass,
  tagsWithoutCompletedTag,
} from "@/lib/task-tags";
import { useTaskTreeStore } from "@/store/task-tree-store";
import type { TaskNode } from "@/types/task-node";

export type TaskTitleSaveMeta = { addSiblingAfter?: boolean };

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

export interface TaskRowProps {
  node: TaskNode;
  /** Pane for unique DnD ids when split view is on. */
  paneId: BoardPaneId;
  isSearchFocus?: boolean;
  isKeyboardFocus?: boolean;
  /** Cursor im inaktiven Split-Panel (gedimmt). */
  focusMuted?: boolean;
  isNestDropTarget?: boolean;
  fieldVisibility: CardFieldVisibility;
  isTitleEditing?: boolean;
  /** Einrückung in Ebenen (Expand-Modus). */
  nestDepth?: number;
  /** Expand-Modus: Knoten lokal eingeklappt. */
  isCollapsed?: boolean;
  /**
   * `navigate` = Chevron/Doppelklick = Hinein;
   * `expand` = Chevron/Doppelklick = Auf-/Zuklappen.
   */
  interactionMode?: "navigate" | "expand";
  onTitleSave?: (title: string, meta?: TaskTitleSaveMeta) => void;
  onTitleEditStart?: () => void;
  onTitleEditCancel?: () => void;
  onSelect: () => void;
  onDrillIn: () => void;
  onToggleExpand?: () => void;
  onAddChild: () => void;
  onOpenDetails: () => void;
  onRequestExport?: () => void;
  onRequestAiRefinementExport?: () => void;
  onRequestAiRefinementApply?: () => void;
  onRequestInsertTemplate?: () => void;
  onRequestConvertToNote?: () => void;
  onRequestDelete?: () => void;
}

export function TaskRow({
  node,
  paneId,
  isSearchFocus = false,
  isKeyboardFocus = false,
  focusMuted = false,
  isNestDropTarget = false,
  fieldVisibility,
  isTitleEditing = false,
  nestDepth = 0,
  isCollapsed = true,
  interactionMode = "navigate",
  onTitleSave,
  onTitleEditStart,
  onTitleEditCancel,
  onSelect,
  onDrillIn,
  onToggleExpand,
  onAddChild,
  onOpenDetails,
  onRequestExport,
  onRequestAiRefinementExport,
  onRequestAiRefinementApply,
  onRequestInsertTemplate,
  onRequestConvertToNote,
  onRequestDelete,
}: TaskRowProps) {
  const completedTag = useTaskTreeStore((s) => s.completedTag);
  const effortOnTasksEnabled = useTaskTreeStore((s) => s.effortOnTasksEnabled);
  const appearance = useTaskTreeStore((s) => s.appearance);
  const updateCard = useTaskTreeStore((s) => s.updateCard);
  const listScheme = listSchemeFromAppearance(appearance);
  const headingId = useId();
  const titleInputRef = useRef<HTMLInputElement>(null);
  const titleEditStartedAtRef = useRef(0);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuPanelRef = useRef<HTMLDivElement>(null);
  const [titleDraft, setTitleDraft] = useState(node.title);
  const [coarsePointer, setCoarsePointer] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState<{ top: number; left: number } | null>(null);
  const [commandCopied, setCommandCopied] = useState(false);

  const copyCardCommand = useCallback(async (command: string) => {
    const ok = await writeClipboardText(command);
    if (ok) {
      setCommandCopied(true);
      window.setTimeout(() => setCommandCopied(false), 2000);
      return;
    }
    window.alert("In die Zwischenablage kopieren ist in diesem Kontext nicht möglich.");
  }, []);

  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: contextCardDragId(paneId, node.id),
    data: { kind: "contextCard" as const, nodeId: node.id, paneId },
    disabled: isTitleEditing,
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
    if (!isTitleEditing) return;
    setTitleDraft(node.title);
    titleEditStartedAtRef.current = Date.now();
    const focusInput = () => {
      const el = titleInputRef.current;
      if (!el) return;
      el.focus({ preventScroll: true });
      if (node.title.trim()) el.select();
    };
    // Nach Layout (neue Karte ggf. erst gerendert) zuverlässig fokussieren.
    const t0 = window.setTimeout(focusInput, 0);
    const t1 = window.setTimeout(focusInput, 50);
    return () => {
      window.clearTimeout(t0);
      window.clearTimeout(t1);
    };
  }, [isTitleEditing, node.id]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDoc = (e: Event) => {
      const t = e.target as Node | null;
      if (menuRef.current?.contains(t) || menuPanelRef.current?.contains(t)) return;
      setMenuOpen(false);
    };
    document.addEventListener("pointerdown", onDoc, true);
    return () => document.removeEventListener("pointerdown", onDoc, true);
  }, [menuOpen]);

  const done = isTaskMarkedDone(node, completedTag);
  const hasChildren = node.children.length > 0;
  const expandMode = interactionMode === "expand";
  const activateChildren = () => {
    if (expandMode) onToggleExpand?.();
    else onDrillIn();
  };
  const cardLink = fieldVisibility.link ? taskLinkHref(node.link) : null;
  const cardCommand = fieldVisibility.command ? getTaskCommand(node.command) : null;
  const rollupDue = aggregateNextDueOpen(node, completedTag);
  const rollupOverdue = aggregateOverdueDue(node, completedTag);
  const dueHint = fieldVisibility.dueDate
    ? formatDueHint(rollupOverdue ?? rollupDue)
    : null;
  const reminderHint = fieldVisibility.reminderDate
    ? formatDueHint(node.reminderDate)
    : null;
  const visibleTags = fieldVisibility.tags
    ? tagsWithoutCompletedTag(node.tags, completedTag)
    : [];
  const descriptionText = fieldVisibility.description ? node.description.trim() : "";
  const effortTotals =
    fieldVisibility.effort && effortOnTasksEnabled
      ? rollupDisplayTotals(node, completedTag)
      : null;
  const effortLabel =
    effortTotals && !effortTotalsIsEmpty(effortTotals)
      ? formatEffortTotals(effortTotals)
      : "";
  const idLabel = fieldVisibility.id ? formatTaskIdForDisplay(node.id) : "";
  const showMeta =
    !isTitleEditing &&
    Boolean(
      dueHint ||
        reminderHint ||
        visibleTags.length > 0 ||
        descriptionText ||
        effortLabel ||
        idLabel ||
        cardLink ||
        cardCommand,
    );

  const style = {
    ...(transform
      ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
      : {}),
    ...(nestDepth > 0 ? { marginLeft: `${nestDepth * 12}px` } : {}),
    ...cardColorCssVars(node.cardColor, listScheme),
  };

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

  const openMenu = (top: number, left: number) => {
    setMenuAnchor({ top, left });
    setMenuOpen(true);
  };

  const handleContextMenu = (e: MouseEvent) => {
    if (coarsePointer || isTitleEditing || isDragging) return;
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

  const toggleDone = () => {
    updateCard(node.id, {
      tags: setCompletedTagOnTags(node.tags, completedTag, !done),
    });
  };

  const setCardColor = (color: CardColorId | undefined) => {
    updateCard(node.id, { cardColor: color });
  };

  const surface =
    cardColorClass(node.cardColor, listScheme) ??
    (nestDepth > 0 ? "bg-[var(--list-card-nested)]" : "bg-[var(--list-card)]");
  const accent = cardColorAccentClass(node.cardColor);

  const menu =
    menuOpen && menuAnchor ? (
      <div
        ref={menuPanelRef}
        role="menu"
        style={{ top: menuAnchor.top, left: menuAnchor.left }}
        className={rowMenuPanelClass}
      >
        <div className="flex flex-wrap gap-1 px-2.5 py-1.5" role="group" aria-label="Farbe">
          <button
            type="button"
            role="menuitemradio"
            aria-checked={!node.cardColor}
            className="flex h-5 w-5 items-center justify-center rounded-full border border-[var(--list-border)] text-[8px] text-[var(--list-muted)]"
            onClick={() => setCardColor(undefined)}
          >
            —
          </button>
          {CARD_COLOR_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              role="menuitemradio"
              aria-checked={node.cardColor === opt.id}
              className={["h-5 w-5 rounded-full", opt.swatchClass].join(" ")}
              title={opt.label}
              onClick={() => setCardColor(opt.id)}
            />
          ))}
        </div>
        <div className="my-0.5 border-t border-[var(--list-border)]" />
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
          Ändern
        </button>
        {onRequestConvertToNote ? (
          <button
            type="button"
            role="menuitem"
            className={rowMenuItemClass}
            onClick={() => {
              setMenuOpen(false);
              onRequestConvertToNote();
            }}
          >
            <StickyNote className="h-3.5 w-3.5" aria-hidden />
            In Notiz umwandeln
          </button>
        ) : null}
        {cardLink ? (
          <button
            type="button"
            role="menuitem"
            className={rowMenuItemClass}
            onClick={() => {
              setMenuOpen(false);
              window.open(cardLink, "_blank", "noopener,noreferrer");
            }}
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden />
            Link öffnen
          </button>
        ) : null}
        {cardCommand ? (
          <button
            type="button"
            role="menuitem"
            className={rowMenuItemClass}
            onClick={() => {
              setMenuOpen(false);
              void copyCardCommand(cardCommand);
            }}
          >
            <Terminal className="h-3.5 w-3.5" aria-hidden />
            {commandCopied ? "Kopiert" : "Befehl kopieren"}
          </button>
        ) : null}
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
        if (e.button !== 0 || isTitleEditing) return;
        onSelect();
      }}
      onClick={(e) => {
        if (isInteractiveTarget(e.target) || isTitleEditing) return;
        onSelect();
      }}
      onDoubleClick={(e) => {
        if (isInteractiveTarget(e.target) || isTitleEditing) return;
        e.preventDefault();
        if (hasChildren) activateChildren();
      }}
      onContextMenu={handleContextMenu}
      className={[
        "group relative flex touch-none cursor-grab items-stretch gap-1 px-2 py-1.5 transition active:cursor-grabbing list-strip-row",
        surface,
        isDragging ? "opacity-40" : "",
        isNestDropTarget || isOver ? "list-strip-nest-target" : "",
        isSearchFocus ? "list-strip-search" : "",
        isKeyboardFocus && !isSearchFocus
          ? focusMuted
            ? "list-strip-cursor-muted"
            : "list-strip-cursor"
          : "",
        isDueOverdue(rollupOverdue ?? null, done) &&
        !isSearchFocus &&
        !(isKeyboardFocus && !focusMuted)
          ? "list-strip-overdue"
          : "",
      ].join(" ")}
    >
      {accent ? (
        <span className={["list-strip-status-bar", accent].join(" ")} aria-hidden />
      ) : null}

      {fieldVisibility.completedCheck ? (
        <button
          type="button"
          className="flex h-7 w-7 shrink-0 items-center justify-center text-[var(--list-muted)] hover:bg-[var(--list-hover)] hover:text-[var(--list-text)]"
          aria-label={done ? "Als offen markieren" : "Als erledigt markieren"}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            toggleDone();
          }}
        >
          {done ? (
            <CircleCheck className="h-4 w-4 text-emerald-600" aria-hidden />
          ) : (
            <Circle className="h-4 w-4" aria-hidden />
          )}
        </button>
      ) : null}

      <div className="min-w-0 flex-1">
        {isTitleEditing ? (
          <input
            ref={titleInputRef}
            id={headingId}
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            onKeyDown={onTitleKeyDown}
            onBlur={() => {
              if (coarsePointer) return;
              // Kurz nach dem Öffnen: Fokus-Races (neue Karte) nicht als „fertig“ werten.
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
            className="w-full rounded border border-[var(--list-focus)] bg-[var(--list-card)] px-2 py-1 text-sm text-[var(--list-text)] outline-none ring-2 ring-[var(--list-ring)]"
            aria-label="Titel"
          />
        ) : (
          <h3 id={headingId} className="flex min-w-0 items-center gap-1.5">
            <CardIconBadge icon={node.cardIcon} />
            <button
              type="button"
              className={[
                "max-w-full w-fit cursor-text truncate rounded-sm text-left text-sm font-medium hover:underline decoration-[var(--list-muted)] underline-offset-2",
                done ? "text-[var(--list-muted)] line-through" : "text-[var(--list-text)]",
              ].join(" ")}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onSelect();
                onTitleEditStart?.();
              }}
            >
              {node.title.trim() || "(Ohne Titel)"}
            </button>
          </h3>
        )}
        {showMeta ? (
          <div className="mt-0.5 space-y-0.5">
            {descriptionText ? (
              <NoteMarkdownContent markdown={node.description} compact />
            ) : null}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              {dueHint ? (
                <span
                  className={[
                    "text-[10px]",
                    isDueOverdue(rollupOverdue ?? null, done) ? "font-medium text-red-600" : "text-[var(--list-muted)]",
                  ].join(" ")}
                  title="Fälligkeit"
                >
                  {dueHint}
                </span>
              ) : null}
              {reminderHint ? (
                <span className="text-[10px] text-amber-700/90" title="Erinnerung">
                  Erin. {reminderHint}
                </span>
              ) : null}
              {effortLabel ? (
                <span className="text-[10px] tabular-nums text-[var(--list-muted)]" title="Aufwand">
                  Σ {effortLabel}
                </span>
              ) : null}
              {idLabel ? (
                <span className="font-mono text-[10px] text-[var(--list-muted)] opacity-80" title="Karten-ID">
                  {idLabel}
                </span>
              ) : null}
              {cardLink ? (
                <a
                  href={cardLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-0.5 text-[10px] text-sky-600 hover:text-sky-800"
                  title="Link öffnen"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                >
                  <ExternalLink className="h-3 w-3" aria-hidden />
                  Link
                </a>
              ) : null}
              {cardCommand ? (
                <button
                  type="button"
                  className="inline-flex items-center gap-0.5 text-[10px] text-violet-700 hover:text-violet-900"
                  title="Befehl in Zwischenablage kopieren"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    void copyCardCommand(cardCommand);
                  }}
                >
                  <Terminal className="h-3 w-3" aria-hidden />
                  {commandCopied ? "Kopiert" : "Befehl"}
                </button>
              ) : null}
              {visibleTags.slice(0, 4).map((t) => (
                <span key={t} className={tagChipClass(t, completedTag)}>
                  {t}
                </span>
              ))}
            </div>
          </div>
        ) : null}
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
          className="list-icon-btn border border-[var(--list-border)] bg-[var(--list-add-bg)] text-[var(--list-add-text)] hover:opacity-90"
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
                  ? "Ast aufklappen"
                  : "Ast zuklappen"
                : "In diese Karte hinein"
            }
            aria-expanded={expandMode ? !isCollapsed : undefined}
            onClick={(e) => {
              e.stopPropagation();
              activateChildren();
            }}
          >
            <ChevronRight
              className={[
                "h-4 w-4 transition-transform",
                expandMode && !isCollapsed ? "rotate-90" : "",
              ].join(" ")}
              aria-hidden
            />
            <span className="sr-only">({node.children.length})</span>
          </button>
        ) : null}
        <div ref={menuRef}>
          <button
            type="button"
            className="list-icon-btn"
            aria-label="Aktionen"
            onClick={(e) => {
              e.stopPropagation();
              const rect = e.currentTarget.getBoundingClientRect();
              openMenu(rect.bottom + 4, rect.right - 160);
            }}
          >
            <MoreHorizontal className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>

      {typeof document !== "undefined" && menu ? createPortal(menu, document.body) : menu}
    </article>
  );
}
