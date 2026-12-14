/**
 * Drill-down context: which node’s children are shown in the main list.
 */

import {
  findDirectParentId,
  findNodeById,
  getSiblingsList,
  pathFromRootToNode,
} from "@/lib/tree-utils";
import { isTaskMarkedDone } from "@/lib/task-tags";
import { isSymbolNode } from "@/lib/tree-node-kind";
import type { TaskNode } from "@/types/task-node";

export interface ContextChildrenOptions {
  hideCompleted?: boolean;
  completedTag?: string;
  /** Canvas-only Symbole; Standard false (Liste/Outline). */
  includeSymbols?: boolean;
}

/** Children visible in the context list (`null` context = board roots). */
export function contextChildren(
  roots: TaskNode[],
  contextNodeId: string | null,
  options?: ContextChildrenOptions,
): TaskNode[] {
  const raw =
    contextNodeId === null
      ? roots
      : (findNodeById(roots, contextNodeId)?.children ?? []);
  let out = raw;
  if (!options?.includeSymbols) {
    out = out.filter((n) => !isSymbolNode(n));
  }
  if (!options?.hideCompleted || !options.completedTag) return out;
  return out.filter((n) => !isTaskMarkedDone(n, options.completedTag!));
}

export type ContextListLayout = "navigate" | "expand";

function contextNodeVisibleInList(
  node: TaskNode,
  options?: ContextChildrenOptions,
): boolean {
  if (!options?.includeSymbols && isSymbolNode(node)) return false;
  if (
    options?.hideCompleted &&
    options.completedTag &&
    isTaskMarkedDone(node, options.completedTag)
  ) {
    return false;
  }
  return true;
}

/**
 * Top-level rows in the main card list for a drill context.
 * Navigate: context node plus its children (flat) so leaf contexts are not empty.
 * Expand: only the context node — descendants nest in the card UI.
 */
export function contextListNodes(
  roots: TaskNode[],
  contextNodeId: string | null,
  options?: ContextChildrenOptions,
  layout: ContextListLayout = "navigate",
): TaskNode[] {
  if (contextNodeId === null) return contextChildren(roots, null, options);
  const ctx = findNodeById(roots, contextNodeId);
  if (!ctx) return [];
  const children = contextChildren(roots, contextNodeId, options);
  if (layout === "expand") {
    return contextNodeVisibleInList(ctx, options) ? [ctx] : children;
  }
  if (!contextNodeVisibleInList(ctx, options)) return children;
  return [ctx, ...children];
}

/** Child insert index for a context-list gap (when the context row is shown). */
export function contextListGapInsertIndex(
  contextNodeId: string | null,
  nodes: ReadonlyArray<TaskNode>,
  afterRowIndex: number | null,
): number {
  if (contextNodeId === null) {
    return afterRowIndex === null ? 0 : afterRowIndex + 1;
  }
  if (afterRowIndex === null) return 0;
  const node = nodes[afterRowIndex];
  if (!node || node.id === contextNodeId) return 0;
  const childIdx = nodes
    .filter((n) => n.id !== contextNodeId)
    .findIndex((n) => n.id === node.id);
  return childIdx >= 0 ? childIdx + 1 : 0;
}

/** Breadcrumb path ids from root to context (empty when at roots). */
export function contextPathIds(roots: TaskNode[], contextNodeId: string | null): string[] {
  if (!contextNodeId) return [];
  return pathFromRootToNode(roots, contextNodeId) ?? [];
}

export function contextPathNodes(
  roots: TaskNode[],
  contextNodeId: string | null,
): TaskNode[] {
  return contextPathIds(roots, contextNodeId)
    .map((id) => findNodeById(roots, id))
    .filter((n): n is TaskNode => Boolean(n));
}

/** Parent of current context (`null` = already at roots). */
export function contextParentId(
  roots: TaskNode[],
  contextNodeId: string | null,
): string | null {
  if (!contextNodeId) return null;
  const parent = findDirectParentId(roots, contextNodeId);
  if (parent === undefined) return null;
  return parent;
}

/**
 * After search/select: show the hit among its siblings (context = parent).
 * Returns the context to set.
 */
export function contextIdForRevealingNode(
  roots: TaskNode[],
  nodeId: string,
): string | null {
  const parent = findDirectParentId(roots, nodeId);
  if (parent === undefined) return null;
  return parent;
}

/** Normalize context after tree edits — drop if node vanished. */
export function normalizeContextNodeId(
  roots: TaskNode[],
  contextNodeId: string | null,
): string | null {
  if (!contextNodeId) return null;
  return findNodeById(roots, contextNodeId) ? contextNodeId : null;
}

export function siblingIndexInContext(
  roots: TaskNode[],
  contextNodeId: string | null,
  nodeId: string,
): number {
  return getSiblingsList(roots, contextNodeId).findIndex((n) => n.id === nodeId);
}
