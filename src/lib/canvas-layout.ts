import { defaultCardSize } from "@/lib/card-type-registry";
import { findNodeById, updateNodeFields } from "@/lib/tree-utils";
import type { TaskNode } from "@/types/task-node";

const COLS = 4;
const GAP_X = 40;
const GAP_Y = 36;
const ORIGIN_X = 80;
const ORIGIN_Y = 80;

export function nodeHasCanvasPosition(node: TaskNode): boolean {
  return typeof node.x === "number" && typeof node.y === "number" && Number.isFinite(node.x) && Number.isFinite(node.y);
}

/** Weist fehlenden Geschwistern ein einfaches Grid-Layout zu (immutable). */
export function ensureCanvasLayout(nodes: TaskNode[]): TaskNode[] {
  let nextIndex = 0;
  let changed = false;
  const out = nodes.map((node) => {
    if (nodeHasCanvasPosition(node)) return node;
    const size = defaultCardSize(node.kind, node.symbolType);
    const col = nextIndex % COLS;
    const row = Math.floor(nextIndex / COLS);
    nextIndex += 1;
    changed = true;
    return {
      ...node,
      x: ORIGIN_X + col * (size.width + GAP_X),
      y: ORIGIN_Y + row * (size.height + GAP_Y),
      width: node.width ?? size.width,
      height: node.height ?? size.height,
    };
  });
  return changed ? out : nodes;
}

/** Layout für den gesamten Wald (jede Geschwisterebene), z. B. nach T2-Import. */
export function ensureForestCanvasLayout(roots: TaskNode[]): TaskNode[] {
  function walk(nodes: TaskNode[]): TaskNode[] {
    const withChildren = nodes.map((n) =>
      n.children.length === 0 ? n : { ...n, children: walk(n.children) },
    );
    return ensureCanvasLayout(withChildren);
  }
  return walk(roots);
}

/** Ersetzt Geschwister unter `parentId` (`null` = roots) durch `siblings`. */
export function replaceSiblingsInForest(
  roots: TaskNode[],
  parentId: string | null,
  siblings: TaskNode[],
): TaskNode[] {
  if (parentId === null) return siblings;

  function walk(nodes: TaskNode[]): TaskNode[] {
    return nodes.map((n) => {
      if (n.id === parentId) {
        return { ...n, children: siblings };
      }
      if (n.children.length === 0) return n;
      return { ...n, children: walk(n.children) };
    });
  }
  return walk(roots);
}

const CHILD_OFFSET_X = 40;
const CHILD_ROW_Y = 28;
const CHILD_GAP_X = 24;
const ANCESTOR_GAP_Y = 56;

function layoutChildrenUnderParent(parent: TaskNode, children: TaskNode[]): TaskNode[] {
  if (children.length === 0) return children;
  const parentSize = defaultCardSize(parent.kind, parent.symbolType);
  const px = parent.x ?? ORIGIN_X;
  const py = parent.y ?? ORIGIN_Y;
  const pw = parent.width ?? parentSize.width;
  const ph = parent.height ?? parentSize.height;
  let col = 0;
  let changed = false;
  const out = children.map((child) => {
    if (nodeHasCanvasPosition(child)) return child;
    const size = defaultCardSize(child.kind, child.symbolType);
    col += 1;
    changed = true;
    return {
      ...child,
      x: px + CHILD_OFFSET_X + (col - 1) * (size.width + CHILD_GAP_X),
      y: py + ph + CHILD_ROW_Y,
      width: child.width ?? size.width,
      height: child.height ?? size.height,
    };
  });
  return changed ? out : children;
}

/** Fehlende Positionen für direkte Kinder eines Knotens (Nachfahren-Vorschau). */
export function layoutMissingChildPositions(
  roots: TaskNode[],
  parentId: string,
): TaskNode[] {
  const parent = findNodeById(roots, parentId);
  if (!parent || parent.children.length === 0) return roots;
  const laid = layoutChildrenUnderParent(parent, parent.children);
  if (laid === parent.children) return roots;
  return replaceSiblingsInForest(roots, parentId, laid);
}

/**
 * Fehlende Positionen für Vorfahren entlang des Pfads (root → context).
 * Knoten ohne Position werden oberhalb des nächsten positionierten Nachfahren gestapelt.
 */
export function layoutMissingAncestorPositions(
  roots: TaskNode[],
  pathIds: readonly string[],
): TaskNode[] {
  if (pathIds.length === 0) return roots;
  let nextRoots = roots;
  let belowY: number | null = null;
  let belowX = ORIGIN_X;

  for (let i = pathIds.length - 1; i >= 0; i--) {
    const id = pathIds[i]!;
    const node = findNodeById(nextRoots, id);
    if (!node) continue;
    if (nodeHasCanvasPosition(node)) {
      belowY = (node.y ?? ORIGIN_Y) - ANCESTOR_GAP_Y;
      belowX = node.x ?? ORIGIN_X;
      continue;
    }
    const size = defaultCardSize(node.kind, node.symbolType);
    const height = node.height ?? size.height;
    const y: number = belowY ?? ORIGIN_Y;
    belowY = y - height - ANCESTOR_GAP_Y;
    nextRoots = updateNodeFields(nextRoots, id, {
      x: belowX,
      y,
      width: node.width ?? size.width,
      height,
    });
  }
  return nextRoots;
}
