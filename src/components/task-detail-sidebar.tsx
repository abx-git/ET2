"use client";

import { Check, Copy, Pencil, Trash2 } from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";

import { applyDetailSidebarWidth } from "@/lib/detail-sidebar-layout";
import {
  LIST_DETAIL_PANEL_DEFAULT_WIDTH,
  listDetailPanelWidthFromDrag,
  readListDetailPanelWidth,
  writeListDetailPanelWidth,
} from "@/lib/list-detail-panel-width";

import { NoteMarkdownContent } from "@/components/note-markdown-content";
import { CardIconBadge } from "@/components/card-icon-badge";
import { contextChildren } from "@/lib/board-context";
import { mergeCardFieldVisibility } from "@/lib/card-field-visibility";
import { CARD_COLOR_OPTIONS, type CardColorId } from "@/lib/card-color";
import { CARD_ICON_OPTIONS, type CardIconId } from "@/lib/card-icon";
import {
  containedNodeIds,
  GROUP_COLOR_OPTIONS,
  parseGroupColor,
  type GroupColorId,
} from "@/lib/canvas-group";
import { fromInputDateTimeLocal, toInputDateTimeLocal } from "@/lib/task-datetime";
import {
  EFFORT_UNIT_LABELS,
  EFFORT_UNITS,
  getEffortSource,
  getEffortUnit,
  type EffortUnit,
} from "@/lib/task-effort";
import { formatTaskIdForDisplay } from "@/lib/task-id";
import { normalizeTaskCommand } from "@/lib/task-command";
import { normalizeTaskLink } from "@/lib/task-link";
import { findNodeById } from "@/lib/tree-utils";
import {
  collectAllTagsFromForest,
  isTaskMarkedDone,
  setCompletedTagOnTags,
  tagsAvailableForFilter,
  uniqNonEmptyTags,
} from "@/lib/task-tags";
import { isCardNode, isNoteNode, isSymbolNode } from "@/lib/tree-node-kind";
import { getSymbolTypeDefinition } from "@/lib/diagram-symbol";
import type { EntityAttribute } from "@/lib/entity-attribute";
import {
  entityTableMinHeight,
  entityTableMinWidth,
  isEntitySymbol,
  parseEntityAttributesText,
  serializeEntityAttributes,
} from "@/lib/entity-attribute";
import { useTaskTreeStore } from "@/store/task-tree-store";
import {
  TASK_RELATION_TYPE_LABELS,
  TASK_RELATION_TYPES,
  type TaskRelationType,
} from "@/types/task-relation";

const fieldClass =
  "mt-1 w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-900 outline-none ring-sky-500/25 placeholder:text-slate-400 focus:border-sky-300 focus:ring-2";
const labelClass = "block text-[11px] font-medium text-slate-500";

function EntityAttributesField({
  nodeId,
  attributes,
  width,
  height,
}: {
  nodeId: string;
  attributes: EntityAttribute[] | undefined;
  width?: number;
  height?: number;
}) {
  const updateCard = useTaskTreeStore((s) => s.updateCard);
  const serialized = serializeEntityAttributes(attributes ?? []);
  const [draft, setDraft] = useState(serialized);

  useEffect(() => {
    setDraft(serialized);
  }, [nodeId, serialized]);

  const commit = () => {
    const next = parseEntityAttributesText(draft);
    const minH = entityTableMinHeight(next);
    const minW = entityTableMinWidth();
    updateCard(nodeId, {
      entityAttributes: next,
      ...((height ?? 0) < minH ? { height: minH } : {}),
      ...((width ?? 0) < minW ? { width: minW } : {}),
    });
    setDraft(serializeEntityAttributes(next));
  };

  return (
    <div>
      <label className={labelClass} htmlFor="et2-entity-attrs">
        Attribute
      </label>
      <textarea
        id="et2-entity-attrs"
        className={`${fieldClass} min-h-[7.5rem] font-mono text-[11px] leading-5`}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        spellCheck={false}
        placeholder={"* id\nname : text\n~ kunden_id"}
      />
      <p className="mt-1 text-[11px] text-slate-400">
        Eine Zeile pro Attribut. <span className="font-mono">*</span> oder PK für Schlüssel,{" "}
        <span className="font-mono">~</span> oder FK für Fremdschlüssel, optional „: Typ“. Objekte mit dem
        Verbindungswerkzeug verknüpfen; Pfeilbeschriftung z. B. 1 oder n.
      </p>
    </div>
  );
}

function splitTagInput(raw: string): string[] {
  return raw
    .split(/[,;\n]+/)
    .map((x) => x.trim())
    .filter(Boolean);
}

export function TaskDetailSidebar({
  onOpenNoteEditor,
  selectedGroupId = null,
  onClearGroupSelection,
  onFitGroupToContents,
}: {
  onOpenNoteEditor?: (nodeId: string) => void;
  selectedGroupId?: string | null;
  onClearGroupSelection?: () => void;
  onFitGroupToContents?: (groupId: string) => void;
} = {}) {
  const roots = useTaskTreeStore((s) => s.roots);
  const relations = useTaskTreeStore((s) => s.relations);
  const contextNodeId = useTaskTreeStore((s) => s.contextNodeId);
  const canvasGroups = useTaskTreeStore((s) => s.canvasGroups);
  const selectedCanvasNodeId = useTaskTreeStore((s) => s.selectedCanvasNodeId);
  const selectedRelationId = useTaskTreeStore((s) => s.selectedRelationId);
  const setSelectedCanvasNodeId = useTaskTreeStore((s) => s.setSelectedCanvasNodeId);
  const setSelectedRelationId = useTaskTreeStore((s) => s.setSelectedRelationId);
  const updateCard = useTaskTreeStore((s) => s.updateCard);
  const updateNote = useTaskTreeStore((s) => s.updateNote);
  const updateRelation = useTaskTreeStore((s) => s.updateRelation);
  const disconnectRelation = useTaskTreeStore((s) => s.disconnectRelation);
  const removeCard = useTaskTreeStore((s) => s.removeCard);
  const removeCanvasGroup = useTaskTreeStore((s) => s.removeCanvasGroup);
  const updateCanvasGroup = useTaskTreeStore((s) => s.updateCanvasGroup);
  const reorderCanvasNodeZIndex = useTaskTreeStore((s) => s.reorderCanvasNodeZIndex);
  const drillIntoNode = useTaskTreeStore((s) => s.drillIntoNode);
  const cardFieldVisibility = useTaskTreeStore((s) => s.cardFieldVisibility);
  const effortOnTasksEnabled = useTaskTreeStore((s) => s.effortOnTasksEnabled);
  const completedTag = useTaskTreeStore((s) => s.completedTag);
  const v = mergeCardFieldVisibility(cardFieldVisibility);

  const node = selectedCanvasNodeId ? findNodeById(roots, selectedCanvasNodeId) : null;
  const relation = selectedRelationId
    ? relations.find((r) => r.id === selectedRelationId) ?? null
    : null;
  const group = selectedGroupId
    ? (canvasGroups[contextNodeId ?? "__root__"] ?? []).find((g) => g.id === selectedGroupId) ?? null
    : null;
  const groupMembers = useMemo(() => {
    if (!group) return [];
    const siblings = contextChildren(roots, contextNodeId, { includeSymbols: true });
    return containedNodeIds(siblings, group);
  }, [group, roots, contextNodeId]);

  const [tagDraft, setTagDraft] = useState("");
  const [idCopied, setIdCopied] = useState(false);
  const [panelWidth, setPanelWidth] = useState(LIST_DETAIL_PANEL_DEFAULT_WIDTH);
  const [resizing, setResizing] = useState(false);
  const asideRef = useRef<HTMLElement>(null);
  const resizeRef = useRef<{ startX: number; startWidth: number } | null>(null);

  const applyPanelWidth = (next: number) => {
    const clamped = applyDetailSidebarWidth(asideRef.current, next);
    setPanelWidth(clamped);
    return clamped;
  };

  useEffect(() => {
    const stored = readListDetailPanelWidth();
    const frame = requestAnimationFrame(() => {
      applyPanelWidth(stored);
    });
    return () => cancelAnimationFrame(frame);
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
      applyPanelWidth(
        listDetailPanelWidthFromDrag(start.startWidth, start.startX, ev.clientX),
      );
    };

    const onUp = (ev: PointerEvent) => {
      const start = resizeRef.current;
      resizeRef.current = null;
      setResizing(false);
      if (start) {
        const clamped = applyPanelWidth(
          listDetailPanelWidthFromDrag(start.startWidth, start.startX, ev.clientX),
        );
        writeListDetailPanelWidth(clamped);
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
    setTagDraft("");
    setIdCopied(false);
  }, [selectedCanvasNodeId, selectedRelationId]);

  const allTags = useMemo(() => collectAllTagsFromForest(roots), [roots]);
  const pickableTags = useMemo(
    () => (node && isCardNode(node) ? tagsAvailableForFilter(allTags, node.tags) : []),
    [allTags, node],
  );

  const empty = !node && !relation && !group;

  return (
    <aside
      ref={asideRef}
      className="group/detail-panel relative flex shrink-0 flex-none flex-col border-l border-[var(--border)] bg-[var(--panel-solid)] text-[var(--text)]"
      style={{ width: panelWidth }}
      aria-label="Kartendetails"
      data-et2-right-sidebar
    >
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Panelbreite anpassen"
        title="Breite ziehen"
        className={["et2-resize-handle", resizing ? "et2-resize-handle-active" : ""].join(" ")}
        onPointerDown={onResizePointerDown}
      />
      <div className="flex shrink-0 items-center justify-between border-b border-[var(--border)] px-3 py-2.5">
        <h2 className="text-sm font-semibold text-[var(--text)]">Details</h2>
        {(node || relation || group) && (
          <button
            type="button"
            className="rounded px-1.5 py-0.5 text-[11px] text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            onClick={() => {
              setSelectedCanvasNodeId(null);
              setSelectedRelationId(null);
              onClearGroupSelection?.();
            }}
          >
            Auswahl aufheben
          </button>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3">
        {empty ? (
          <p className="text-xs leading-relaxed text-slate-500">
            Karte, Pfeil oder Gruppe auf dem Canvas auswählen, um Details zu bearbeiten.
          </p>
        ) : null}

        {group && !node && !relation ? (
          <div className="space-y-3">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Gruppe</p>
            <div>
              <label className={labelClass} htmlFor="et2-group-label">
                Name
              </label>
              <input
                id="et2-group-label"
                className={fieldClass}
                value={group.label}
                onChange={(e) => updateCanvasGroup(group.id, { label: e.target.value })}
                placeholder="Gruppe"
              />
            </div>
            <div>
              <span className={labelClass}>Farbe</span>
              <div className="mt-1 flex flex-wrap gap-1">
                {GROUP_COLOR_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    title={opt.label}
                    className={[
                      "h-6 w-6 rounded-full border",
                      opt.swatchClass,
                      (parseGroupColor(group.color) ?? "slate") === opt.id
                        ? "ring-2 ring-sky-400"
                        : "border-transparent",
                    ].join(" ")}
                    onClick={() => updateCanvasGroup(group.id, { color: opt.id as GroupColorId })}
                  />
                ))}
              </div>
            </div>
            <p className="text-xs text-slate-500">
              {groupMembers.length === 0
                ? "Keine Karten vollständig im Rahmen."
                : groupMembers.length === 1
                  ? "1 Karte im Rahmen — wird beim Verschieben mitgenommen."
                  : `${groupMembers.length} Karten im Rahmen — werden beim Verschieben mitgenommen.`}
            </p>
            <p className="text-[11px] leading-relaxed text-slate-400">
              Der Rahmen ist ein grafisches Element. Größe ändern verschiebt die Karten nicht.
              Entf entfernt nur den Rahmen.
            </p>
            <button
              type="button"
              className="w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-700 hover:bg-slate-50 disabled:text-slate-400"
              disabled={groupMembers.length === 0}
              onClick={() => onFitGroupToContents?.(group.id)}
            >
              An Inhalt anpassen
            </button>
            <button
              type="button"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-red-200 bg-white px-2 py-1.5 text-sm text-red-700 hover:bg-red-50"
              onClick={() => {
                removeCanvasGroup(group.id);
                onClearGroupSelection?.();
              }}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
              Gruppe löschen
            </button>
          </div>
        ) : null}

        {relation && !node ? (
          <div className="space-y-3">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Abhängigkeit</p>
            <div>
              <label className={labelClass} htmlFor="et2-rel-type">
                Typ
              </label>
              <select
                id="et2-rel-type"
                className={fieldClass}
                value={relation.type}
                onChange={(e) =>
                  updateRelation(relation.id, { type: e.target.value as TaskRelationType })
                }
              >
                {TASK_RELATION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {TASK_RELATION_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="et2-rel-label">
                Beschriftung
              </label>
              <input
                id="et2-rel-label"
                className={fieldClass}
                value={relation.label ?? ""}
                placeholder={
                  relation.type === "untyped"
                    ? "Optionale Beschriftung"
                    : TASK_RELATION_TYPE_LABELS[relation.type]
                }
                onChange={(e) => updateRelation(relation.id, { label: e.target.value })}
              />
            </div>
            <p className="text-[11px] text-slate-400">
              {relation.sourceId} → {relation.targetId}
            </p>
            <button
              type="button"
              className="flex w-full items-center justify-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2 py-1.5 text-xs font-medium text-rose-800 hover:bg-rose-100"
              onClick={() => disconnectRelation(relation.id)}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
              Pfeil löschen
            </button>
          </div>
        ) : null}

        {node && isNoteNode(node) ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Notiz</p>
              <button
                type="button"
                className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500 hover:bg-slate-200"
                title="ID kopieren"
                onClick={() => {
                  void navigator.clipboard.writeText(node.id);
                  setIdCopied(true);
                  window.setTimeout(() => setIdCopied(false), 1200);
                }}
              >
                {formatTaskIdForDisplay(node.id)}
                {idCopied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3 opacity-60" />}
              </button>
            </div>
            <div>
              <label className={labelClass} htmlFor="et2-note-title">
                Titel
              </label>
              <input
                id="et2-note-title"
                className={fieldClass}
                value={node.title}
                onChange={(e) => updateNote(node.id, { title: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>Inhalt</label>
              <div className="mt-1 max-h-48 overflow-y-auto rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm">
                {node.markdown?.trim() ? (
                  <NoteMarkdownContent markdown={node.markdown} compact />
                ) : (
                  <p className="text-xs italic text-slate-400">Leere Notiz</p>
                )}
              </div>
              <button
                type="button"
                className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100"
                onClick={() => onOpenNoteEditor?.(node.id)}
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden />
                WYSIWYG-Editor öffnen
              </button>
            </div>
            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                onClick={() => drillIntoNode(node.id)}
              >
                Hinein navigieren →
              </button>
              <button
                type="button"
                className="flex items-center justify-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2 py-1.5 text-xs font-medium text-rose-800 hover:bg-rose-100"
                onClick={() => {
                  if (window.confirm("Notiz inkl. Unterbaum löschen?")) removeCard(node.id);
                }}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden />
                Löschen
              </button>
            </div>
          </div>
        ) : null}

        {node && isSymbolNode(node) ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                Symbol
                {node.symbolType ? ` · ${getSymbolTypeDefinition(node.symbolType).label}` : ""}
              </p>
              <button
                type="button"
                className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500 hover:bg-slate-200"
                title="ID kopieren"
                onClick={() => {
                  void navigator.clipboard.writeText(node.id);
                  setIdCopied(true);
                  window.setTimeout(() => setIdCopied(false), 1200);
                }}
              >
                {formatTaskIdForDisplay(node.id)}
                {idCopied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3 opacity-60" />}
              </button>
            </div>
            <div>
              <label className={labelClass} htmlFor="et2-symbol-title">
                {isEntitySymbol(node) ? "Objektname" : "Beschriftung"}
              </label>
              <input
                id="et2-symbol-title"
                className={fieldClass}
                value={node.title}
                onChange={(e) => updateCard(node.id, { title: e.target.value })}
              />
            </div>
            {isEntitySymbol(node) ? (
              <EntityAttributesField
                nodeId={node.id}
                attributes={node.entityAttributes}
                width={node.width}
                height={node.height}
              />
            ) : null}
            <div>
              <p className={labelClass}>Ebene</p>
              <div className="mt-1 grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                  onClick={() => reorderCanvasNodeZIndex(node.id, "forward")}
                >
                  Nach vorne
                </button>
                <button
                  type="button"
                  className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                  onClick={() => reorderCanvasNodeZIndex(node.id, "backward")}
                >
                  Nach hinten
                </button>
                <button
                  type="button"
                  className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                  onClick={() => reorderCanvasNodeZIndex(node.id, "front")}
                >
                  Ganz nach vorne
                </button>
                <button
                  type="button"
                  className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                  onClick={() => reorderCanvasNodeZIndex(node.id, "back")}
                >
                  Ganz nach hinten
                </button>
              </div>
            </div>
            <p className="text-[11px] text-slate-400">Nur auf dem Canvas sichtbar — nicht in der Liste.</p>
            <button
              type="button"
              className="flex w-full items-center justify-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2 py-1.5 text-xs font-medium text-rose-800 hover:bg-rose-100"
              onClick={() => {
                if (window.confirm("Symbol löschen?")) removeCard(node.id);
              }}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
              Löschen
            </button>
          </div>
        ) : null}

        {node && isCardNode(node) ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Karte</p>
              <button
                type="button"
                className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500 hover:bg-slate-200"
                title="ID kopieren"
                onClick={() => {
                  void navigator.clipboard.writeText(node.id);
                  setIdCopied(true);
                  window.setTimeout(() => setIdCopied(false), 1200);
                }}
              >
                {formatTaskIdForDisplay(node.id)}
                {idCopied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3 opacity-60" />}
              </button>
            </div>

            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <label className={labelClass} htmlFor="et2-card-title">
                  Titel
                </label>
                <input
                  id="et2-card-title"
                  className={fieldClass}
                  value={node.title}
                  onChange={(e) => updateCard(node.id, { title: e.target.value })}
                />
              </div>
              {v.completedCheck ? (
                <button
                  type="button"
                  className={[
                    "mb-px flex h-[34px] shrink-0 items-center gap-1 rounded-md border px-2 text-[11px] font-medium",
                    isTaskMarkedDone(node, completedTag)
                      ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                  ].join(" ")}
                  aria-pressed={isTaskMarkedDone(node, completedTag)}
                  onClick={() =>
                    updateCard(node.id, {
                      tags: setCompletedTagOnTags(
                        node.tags,
                        completedTag,
                        !isTaskMarkedDone(node, completedTag),
                      ),
                    })
                  }
                >
                  <Check className="h-3.5 w-3.5" aria-hidden />
                </button>
              ) : null}
            </div>

            <div>
              <span className={labelClass}>Farbe</span>
              <div className="mt-1 flex flex-wrap gap-1">
                <button
                  type="button"
                  title="Keine Farbe"
                  className={[
                    "h-6 w-6 rounded-full border bg-white",
                    !node.cardColor ? "border-sky-500 ring-2 ring-sky-200" : "border-slate-200",
                  ].join(" ")}
                  onClick={() => updateCard(node.id, { cardColor: undefined })}
                />
                {CARD_COLOR_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    title={opt.label}
                    className={[
                      "h-6 w-6 rounded-full border",
                      opt.swatchClass,
                      node.cardColor === opt.id ? "ring-2 ring-sky-400" : "border-transparent",
                    ].join(" ")}
                    onClick={() => updateCard(node.id, { cardColor: opt.id as CardColorId })}
                  />
                ))}
              </div>
            </div>

            <div>
              <span className={labelClass}>Icon</span>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  title="Kein Icon"
                  className={[
                    "flex h-7 w-7 items-center justify-center rounded-full border bg-white text-[10px] text-slate-400",
                    !node.cardIcon ? "border-sky-500 ring-2 ring-sky-200" : "border-slate-200",
                  ].join(" ")}
                  onClick={() => updateCard(node.id, { cardIcon: undefined })}
                >
                  —
                </button>
                {CARD_ICON_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    title={opt.label}
                    className={[
                      "flex h-7 w-7 items-center justify-center rounded-full",
                      node.cardIcon === opt.id ? "ring-2 ring-sky-400 ring-offset-1" : "",
                    ].join(" ")}
                    onClick={() => updateCard(node.id, { cardIcon: opt.id as CardIconId })}
                  >
                    <CardIconBadge icon={opt.id} size="md" />
                  </button>
                ))}
              </div>
            </div>

            {v.description ? (
              <div>
                <label className={labelClass}>Beschreibung</label>
                <div className="mt-1 max-h-48 overflow-y-auto rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm">
                  {node.description.trim() ? (
                    <NoteMarkdownContent markdown={node.description} compact />
                  ) : (
                    <p className="text-xs italic text-slate-400">Keine Beschreibung</p>
                  )}
                </div>
                <button
                  type="button"
                  className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-md border border-sky-200 bg-sky-50 px-2 py-1.5 text-xs font-medium text-sky-900 hover:bg-sky-100"
                  onClick={() => onOpenNoteEditor?.(node.id)}
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden />
                  WYSIWYG-Editor öffnen
                </button>
              </div>
            ) : null}

            {v.tags ? (
              <div>
                <label className={labelClass} htmlFor="et2-card-tags">
                  Tags
                </label>
                <div className="mt-1 flex flex-wrap gap-1">
                  {node.tags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600 hover:bg-rose-50 hover:text-rose-700"
                      title="Tag entfernen"
                      onClick={() =>
                        updateCard(node.id, {
                          tags: node.tags.filter((t) => t.toLowerCase() !== tag.toLowerCase()),
                        })
                      }
                    >
                      {tag} ×
                    </button>
                  ))}
                </div>
                <input
                  id="et2-card-tags"
                  className={fieldClass}
                  value={tagDraft}
                  placeholder="Tag eingeben, Enter"
                  onChange={(e) => setTagDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter") return;
                    e.preventDefault();
                    const next = uniqNonEmptyTags([...node.tags, ...splitTagInput(tagDraft)]);
                    updateCard(node.id, { tags: next });
                    setTagDraft("");
                  }}
                />
                {pickableTags.length > 0 ? (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {pickableTags.slice(0, 8).map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        className="rounded border border-dashed border-slate-200 px-1.5 py-0.5 text-[10px] text-slate-500 hover:border-sky-300 hover:text-sky-800"
                        onClick={() =>
                          updateCard(node.id, { tags: uniqNonEmptyTags([...node.tags, tag]) })
                        }
                      >
                        + {tag}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}

            {(v.dueDate || v.reminderDate) && (
              <div className="grid grid-cols-1 gap-2">
                {v.dueDate ? (
                  <div>
                    <label className={labelClass} htmlFor="et2-card-due">
                      Fällig
                    </label>
                    <input
                      id="et2-card-due"
                      type="datetime-local"
                      className={fieldClass}
                      value={toInputDateTimeLocal(node.dueDate)}
                      onChange={(e) =>
                        updateCard(node.id, { dueDate: fromInputDateTimeLocal(e.target.value) })
                      }
                    />
                  </div>
                ) : null}
                {v.reminderDate ? (
                  <div>
                    <label className={labelClass} htmlFor="et2-card-rem">
                      Erinnerung
                    </label>
                    <input
                      id="et2-card-rem"
                      type="datetime-local"
                      className={fieldClass}
                      value={toInputDateTimeLocal(node.reminderDate)}
                      onChange={(e) =>
                        updateCard(node.id, {
                          reminderDate: fromInputDateTimeLocal(e.target.value),
                        })
                      }
                    />
                  </div>
                ) : null}
              </div>
            )}

            {effortOnTasksEnabled && v.effort ? (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className={labelClass} htmlFor="et2-card-effort">
                    Aufwand
                  </label>
                  <input
                    id="et2-card-effort"
                    type="number"
                    min={0}
                    step="any"
                    className={fieldClass}
                    value={node.effort}
                    disabled={getEffortSource(node) === "calculated"}
                    onChange={(e) =>
                      updateCard(node.id, {
                        effort: Math.max(0, Number(e.target.value) || 0),
                        effortSource: "manual",
                      })
                    }
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor="et2-card-unit">
                    Einheit
                  </label>
                  <select
                    id="et2-card-unit"
                    className={fieldClass}
                    value={getEffortUnit(node)}
                    onChange={(e) =>
                      updateCard(node.id, { effortUnit: e.target.value as EffortUnit })
                    }
                  >
                    {EFFORT_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {EFFORT_UNIT_LABELS[u] ?? u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : null}

            {v.link ? (
              <div>
                <label className={labelClass} htmlFor="et2-card-link">
                  Link
                </label>
                <input
                  id="et2-card-link"
                  className={fieldClass}
                  value={node.link}
                  onChange={(e) => updateCard(node.id, { link: normalizeTaskLink(e.target.value) })}
                />
              </div>
            ) : null}

            {v.command ? (
              <div>
                <label className={labelClass} htmlFor="et2-card-cmd">
                  Befehl
                </label>
                <input
                  id="et2-card-cmd"
                  className={fieldClass}
                  value={node.command ?? ""}
                  onChange={(e) =>
                    updateCard(node.id, { command: normalizeTaskCommand(e.target.value) })
                  }
                />
              </div>
            ) : null}

            <div className="flex flex-col gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                onClick={() => drillIntoNode(node.id)}
              >
                Hinein navigieren →
              </button>
              <button
                type="button"
                className="flex items-center justify-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2 py-1.5 text-xs font-medium text-rose-800 hover:bg-rose-100"
                onClick={() => {
                  if (window.confirm("Karte inkl. Unterbaum löschen?")) removeCard(node.id);
                }}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden />
                Löschen
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </aside>
  );
}
