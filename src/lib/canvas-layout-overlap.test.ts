import { describe, expect, it } from "vitest";

import {
  layoutVisibleCanvasNodes,
  nodeHasCanvasPosition,
  rectsOverlap,
} from "@/lib/canvas-layout";
import type { CanvasVisibleNode } from "@/lib/canvas-visible-nodes";
import { taskCardRect } from "@/lib/connector-geometry";
import type { TaskNode } from "@/types/task-node";

function card(
  id: string,
  children: TaskNode[] = [],
  pos?: { x: number; y: number },
): TaskNode {
  return {
    id,
    title: id,
    link: "",
    description: "",
    tags: [],
    dueDate: null,
    reminderDate: null,
    effort: 0,
    children,
    ...(pos ? { x: pos.x, y: pos.y, width: 120, height: 64 } : {}),
  };
}

describe("layoutVisibleCanvasNodes", () => {
  it("places new visible children without overlapping a positioned parent", () => {
    const parent = card("p", [card("c1"), card("c2")], { x: 100, y: 100 });
    const roots = [parent];
    const visible: CanvasVisibleNode[] = [
      { node: parent, role: "focus", treeDepth: 0, parentId: null },
      { node: parent.children[0]!, role: "descendant", treeDepth: 1, parentId: "p" },
      { node: parent.children[1]!, role: "descendant", treeDepth: 1, parentId: "p" },
    ];
    const next = layoutVisibleCanvasNodes(roots, visible);
    const c1 = next[0]!.children[0]!;
    const c2 = next[0]!.children[1]!;
    expect(nodeHasCanvasPosition(c1)).toBe(true);
    expect(nodeHasCanvasPosition(c2)).toBe(true);
    const pr = taskCardRect(parent);
    const r1 = taskCardRect(c1);
    const r2 = taskCardRect(c2);
    expect(rectsOverlap(pr, r1)).toBe(false);
    expect(rectsOverlap(r1, r2)).toBe(false);
  });
});