import { describe, expect, it } from "vitest";

import { hierarchyEdgesForVisible } from "@/lib/canvas-hierarchy-geometry";
import type { CanvasVisibleNode } from "@/lib/canvas-visible-nodes";
import type { TaskNode } from "@/types/task-node";

function card(id: string, x: number, y: number, w = 100, h = 50): TaskNode {
  return {
    id,
    title: id,
    link: "",
    description: "",
    tags: [],
    dueDate: null,
    reminderDate: null,
    effort: 0,
    children: [],
    x,
    y,
    width: w,
    height: h,
  };
}

describe("hierarchyEdgesForVisible", () => {
  it("draws edge only when parent is also visible", () => {
    const parent = card("p", 0, 0);
    const child = card("c", 0, 120);
    const visible: CanvasVisibleNode[] = [
      { node: parent, role: "focus", treeDepth: 0, parentId: null },
      { node: child, role: "descendant", treeDepth: 1, parentId: "p" },
    ];
    const edges = hierarchyEdgesForVisible(visible);
    expect(edges).toHaveLength(1);
    expect(edges[0]!.parentId).toBe("p");
    expect(edges[0]!.childId).toBe("c");
  });
});