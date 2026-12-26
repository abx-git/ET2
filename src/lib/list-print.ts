import type { CardInteractionMode, VisibleCardEntry } from "@/lib/card-expand";
import { flattenVisibleCards } from "@/lib/card-expand";
import type { CardFieldVisibility } from "@/lib/card-field-visibility";
import {
  SCHEDULE_FILTER_LABELS,
  type FilterCombineMode,
  type ScheduleFilterKind,
} from "@/lib/board-filters";
import { CARD_COLOR_OPTIONS, type CardColorId } from "@/lib/card-color";
import { formatDueHint } from "@/lib/aggregates";
import { formatEffortValue, getEffortUnit } from "@/lib/task-effort";
import { isTaskMarkedDone } from "@/lib/task-tags";
import { isNoteNode, nodeDisplayTitle } from "@/lib/tree-node-kind";
import type { TaskNode } from "@/types/task-node";

export type ListPrintRow = {
  node: TaskNode;
  depth: number;
  selected: boolean;
};

export type ListPrintSnapshot = {
  contextTitle: string;
  breadcrumb: string;
  interactionLabel: string;
  filterLines: string[];
  selectedLabel: string | null;
  rows: ListPrintRow[];
  fieldVisibility: CardFieldVisibility;
  completedTag: string;
  effortOnTasksEnabled: boolean;
  printedAt: string;
};

export function summarizeBoardFiltersForPrint(opts: {
  hideCompletedTasks: boolean;
  filterTags: string[];
  filterExcludeTags: string[];
  filterColors: CardColorId[];
  filterScheduleKinds: ScheduleFilterKind[];
  filterCombineMode: FilterCombineMode;
}): string[] {
  const lines: string[] = [];
  if (opts.hideCompletedTasks) {
    lines.push("Erledigte Karten sind ausgeblendet");
  }
  const combine =
    opts.filterCombineMode === "or"
      ? "mindestens eines der Kriterien"
      : "alle Kriterien";
  const facets: string[] = [];
  if (opts.filterTags.length) {
    facets.push(`Tags: ${opts.filterTags.join(", ")}`);
  }
  if (opts.filterExcludeTags.length) {
    facets.push(`ohne Tags: ${opts.filterExcludeTags.join(", ")}`);
  }
  if (opts.filterColors.length) {
    const labels = opts.filterColors.map(
      (id) => CARD_COLOR_OPTIONS.find((o) => o.id === id)?.label ?? id,
    );
    facets.push(`Farben: ${labels.join(", ")}`);
  }
  if (opts.filterScheduleKinds.length) {
    facets.push(
      `Termine: ${opts.filterScheduleKinds.map((k) => SCHEDULE_FILTER_LABELS[k]).join(", ")}`,
    );
  }
  if (facets.length) {
    lines.push(`Filter (${combine}): ${facets.join(" · ")}`);
  }
  return lines;
}

export function buildVisibleListPrintEntries(
  contextNodes: ReadonlyArray<TaskNode>,
  interactionMode: CardInteractionMode,
  collapsedIds: ReadonlySet<string>,
  options: { hideCompleted?: boolean; completedTag?: string },
): Pick<VisibleCardEntry, "node" | "depth">[] {
  if (interactionMode === "expand") {
    return flattenVisibleCards(contextNodes, collapsedIds, options);
  }
  return contextNodes.map((node) => ({ node, depth: 0 }));
}

export function buildListPrintSnapshot(input: {
  contextTitle: string;
  breadcrumbNodes: TaskNode[];
  contextNodes: ReadonlyArray<TaskNode>;
  interactionMode: CardInteractionMode;
  collapsedIds: ReadonlySet<string>;
  keyboardFocusNodeId: string | null;
  hideCompletedTasks: boolean;
  completedTag: string;
  filterTags: string[];
  filterExcludeTags: string[];
  filterColors: CardColorId[];
  filterScheduleKinds: ScheduleFilterKind[];
  filterCombineMode: FilterCombineMode;
  fieldVisibility: CardFieldVisibility;
  effortOnTasksEnabled: boolean;
  printedAt?: Date;
}): ListPrintSnapshot {
  const childOptions = {
    hideCompleted: input.hideCompletedTasks,
    completedTag: input.completedTag,
  };
  const entries = buildVisibleListPrintEntries(
    input.contextNodes,
    input.interactionMode,
    input.collapsedIds,
    childOptions,
  );
  const visibleIds = new Set(entries.map((e) => e.node.id));
  const focusId =
    input.keyboardFocusNodeId && visibleIds.has(input.keyboardFocusNodeId)
      ? input.keyboardFocusNodeId
      : null;

  const rows: ListPrintRow[] = entries.map((e) => ({
    node: e.node,
    depth: e.depth,
    selected: e.node.id === focusId,
  }));

  const breadcrumb =
    input.breadcrumbNodes.length === 0
      ? "Wurzel"
      : input.breadcrumbNodes.map((n) => nodeDisplayTitle(n)).join(" › ");

  const interactionLabel =
    input.interactionMode === "expand"
      ? "Listenansicht · Aufklappen (sichtbare Äste wie am Bildschirm)"
      : "Listenansicht · Navigieren (Karten der aktuellen Ebene)";

  const selectedLabel = focusId
    ? `Auswahl: ${nodeDisplayTitle(entries.find((e) => e.node.id === focusId)!.node)}`
    : null;

  return {
    contextTitle: input.contextTitle,
    breadcrumb,
    interactionLabel,
    filterLines: summarizeBoardFiltersForPrint({
      hideCompletedTasks: input.hideCompletedTasks,
      filterTags: input.filterTags,
      filterExcludeTags: input.filterExcludeTags,
      filterColors: input.filterColors,
      filterScheduleKinds: input.filterScheduleKinds,
      filterCombineMode: input.filterCombineMode,
    }),
    selectedLabel,
    rows,
    fieldVisibility: input.fieldVisibility,
    completedTag: input.completedTag,
    effortOnTasksEnabled: input.effortOnTasksEnabled,
    printedAt: new Intl.DateTimeFormat("de-DE", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(input.printedAt ?? new Date()),
  };
}

export function listPrintRowMetaLine(
  node: TaskNode,
  snapshot: ListPrintSnapshot,
): string | null {
  const { fieldVisibility: v, completedTag, effortOnTasksEnabled } = snapshot;
  const parts: string[] = [];
  const done = isTaskMarkedDone(node, completedTag);

  if (v.completedCheck && done) {
    parts.push("erledigt");
  }
  if (!isNoteNode(node)) {
    if (v.dueDate && node.dueDate) {
      parts.push(`fällig ${formatDueHint(node.dueDate)}`);
    }
    if (v.reminderDate && node.reminderDate) {
      parts.push(`Erinnerung ${formatDueHint(node.reminderDate)}`);
    }
    if (v.effort && effortOnTasksEnabled && node.effort > 0) {
      const eff = formatEffortValue(node.effort, getEffortUnit(node));
      if (eff) parts.push(`Aufwand ${eff}`);
    }
    if (v.tags && node.tags.length > 0) {
      parts.push(node.tags.join(", "));
    }
  }
  return parts.length ? parts.join(" · ") : null;
}

export function listPrintRowBodyText(node: TaskNode, v: CardFieldVisibility): string {
  if (!v.description) return "";
  if (isNoteNode(node)) {
    return (node.markdown ?? "").trim();
  }
  return (node.description ?? "").trim();
}