import { contextChildren, contextPathNodes } from "@/lib/board-context";
import {
  nodeMatchesBoardFilters,
  type FilterCombineMode,
  type ScheduleFilterKind,
} from "@/lib/board-filters";
import type { CardColorId } from "@/lib/card-color";
import { isNoteNode, isSymbolNode } from "@/lib/tree-node-kind";
import { isTaskMarkedDone } from "@/lib/task-tags";
import type { TaskNode } from "@/types/task-node";

export type CanvasVisibleRole = "ancestor" | "focus" | "descendant";

export interface CanvasVisibleNode {
  node: TaskNode;
  role: CanvasVisibleRole;
  /** 0 = Fokus-Ebene, &lt;0 = Vorfahren, &gt;0 = Nachfahren-Tiefe. */
  treeDepth: number;
  parentId: string | null;
}

export interface FlattenCanvasVisibleOptions {
  hideCompleted?: boolean;
  completedTag?: string;
  includeSymbols?: boolean;
  filterTags?: string[];
  filterExcludeTags?: string[];
  filterColors?: CardColorId[];
  filterScheduleKinds?: ScheduleFilterKind[];
  filterCombineMode?: FilterCombineMode;
}

export interface FlattenCanvasVisibleParams {
  roots: TaskNode[];
  contextNodeId: string | null;
  /** 1 = nur Fokus-Kinder; 2+ = zusätzliche Nachfahren-Ebenen; `null` = gesamter Unterbaum (mit Cap). */
  descendantLevels: number | null;
  showAncestors: boolean;
  options?: FlattenCanvasVisibleOptions;
  /** Max. Nachfahren-Knoten bei descendantLevels === null. */
  descendantCap?: number;
}

const DEFAULT_DESCENDANT_CAP = 200;

function passesVisibility(
  node: TaskNode,
  options: FlattenCanvasVisibleOptions | undefined,
  forceSymbols: boolean,
): boolean {
  if (forceSymbols && isSymbolNode(node)) return true;
  if (isSymbolNode(node)) return Boolean(options?.includeSymbols);
  if (
    options?.hideCompleted &&
    options.completedTag &&
    isTaskMarkedDone(node, options.completedTag)
  ) {
    return false;
  }
  const filtersActive =
    (options?.filterTags?.length ?? 0) > 0 ||
    (options?.filterExcludeTags?.length ?? 0) > 0 ||
    (options?.filterColors?.length ?? 0) > 0 ||
    (options?.filterScheduleKinds?.length ?? 0) > 0;
  if (!filtersActive) return true;
  if (isNoteNode(node)) return (options?.filterExcludeTags?.length ?? 0) === 0;
  return nodeMatchesBoardFilters(node, {
    filterTags: options?.filterTags ?? [],
    filterExcludeTags: options?.filterExcludeTags ?? [],
    filterColors: options?.filterColors ?? [],
    filterScheduleKinds: options?.filterScheduleKinds ?? [],
    filterCombineMode: options?.filterCombineMode ?? "and",
  });
}

function pushUnique(
  out: CanvasVisibleNode[],
  seen: Set<string>,
  entry: CanvasVisibleNode,
): void {
  if (seen.has(entry.node.id)) return;
  seen.add(entry.node.id);
  out.push(entry);
}

/**
 * Alle auf dem Canvas darzustellenden Knoten inkl. Vorfahren, Fokus und Nachfahren.
 */
export function flattenCanvasVisibleNodes(params: FlattenCanvasVisibleParams): CanvasVisibleNode[] {
  const {
    roots,
    contextNodeId,
    descendantLevels,
    showAncestors,
    options,
    descendantCap = DEFAULT_DESCENDANT_CAP,
  } = params;

  const out: CanvasVisibleNode[] = [];
  const seen = new Set<string>();
  const includeSymbols = options?.includeSymbols !== false;

  if (showAncestors && contextNodeId) {
    const path = contextPathNodes(roots, contextNodeId);
    const len = path.length;
    path.forEach((node, index) => {
      const treeDepth = index - len;
      pushUnique(out, seen, {
        node,
        role: "ancestor",
        treeDepth,
        parentId:
          index === 0
            ? null
            : (path[index - 1]?.id ?? null),
      });
    });
  }

  const focusParentId = contextNodeId;
  const focusKids = contextChildren(roots, contextNodeId, {
    hideCompleted: options?.hideCompleted,
    completedTag: options?.completedTag,
    includeSymbols,
  });

  for (const node of focusKids) {
    if (!passesVisibility(node, options, true)) continue;
    pushUnique(out, seen, {
      node,
      role: "focus",
      treeDepth: 0,
      parentId: focusParentId,
    });
  }

  const maxDepth =
    descendantLevels === null
      ? Number.POSITIVE_INFINITY
      : Math.max(0, descendantLevels - 1);

  if (maxDepth <= 0) return out;

  let descendantCount = 0;
  const queue: { node: TaskNode; depth: number; parentId: string }[] = [];

  for (const focus of focusKids) {
    if (!seen.has(focus.id)) continue;
    for (const child of focus.children) {
      queue.push({ node: child, depth: 1, parentId: focus.id });
    }
  }

  while (queue.length > 0) {
    const item = queue.shift()!;
    if (item.depth > maxDepth) continue;
    if (descendantLevels === null && descendantCount >= descendantCap) break;
    if (!passesVisibility(item.node, options, false)) {
      if (item.depth < maxDepth) {
        for (const child of item.node.children) {
          queue.push({ node: child, depth: item.depth + 1, parentId: item.node.id });
        }
      }
      continue;
    }
    pushUnique(out, seen, {
      node: item.node,
      role: "descendant",
      treeDepth: item.depth,
      parentId: item.parentId,
    });
    descendantCount += 1;
    if (item.depth < maxDepth) {
      for (const child of item.node.children) {
        queue.push({ node: child, depth: item.depth + 1, parentId: item.node.id });
      }
    }
  }

  return out;
}

export function canvasVisibleNodeIds(entries: readonly CanvasVisibleNode[]): Set<string> {
  return new Set(entries.map((e) => e.node.id));
}

/** Max. sichtbare Nachfahren-Stufen unter dem aktuellen Kontext (1 = nur Fokus-Kinder). */
export function maxDescendantLevelsFromContext(
  roots: TaskNode[],
  contextNodeId: string | null,
): number {
  let max = 1;
  function walk(list: TaskNode[], depth: number) {
    max = Math.max(max, depth);
    for (const n of list) walk(n.children, depth + 1);
  }
  walk(
    contextChildren(roots, contextNodeId, { includeSymbols: true }),
    1,
  );
  return max;
}