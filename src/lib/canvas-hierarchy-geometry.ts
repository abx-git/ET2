import { displayCardRect } from "@/lib/canvas-depth-style";
import { rectAnchorToward, rectCenter, type Point } from "@/lib/connector-geometry";
import type { CanvasVisibleNode } from "@/lib/canvas-visible-nodes";

export interface HierarchyEdge {
  parentId: string;
  childId: string;
  from: Point;
  to: Point;
}

export function hierarchyEdgesForVisible(
  visible: readonly CanvasVisibleNode[],
): HierarchyEdge[] {
  const depthById = new Map(visible.map((v) => [v.node.id, v.treeDepth]));
  const byId = new Map(visible.map((v) => [v.node.id, v]));
  const edges: HierarchyEdge[] = [];

  for (const entry of visible) {
    const parentId = entry.parentId;
    if (!parentId || !byId.has(parentId)) continue;
    const parentEntry = byId.get(parentId)!;
    const parentRect = displayCardRect(parentEntry.node, parentEntry.treeDepth);
    const childRect = displayCardRect(entry.node, entry.treeDepth);
    const childCenter = rectCenter(childRect);
    const parentCenter = rectCenter(parentRect);
    const from = rectAnchorToward(parentRect, childCenter);
    const to = rectAnchorToward(childRect, parentCenter);
    if (!depthById.has(parentId) || !depthById.has(entry.node.id)) continue;
    edges.push({
      parentId,
      childId: entry.node.id,
      from,
      to,
    });
  }

  return edges;
}