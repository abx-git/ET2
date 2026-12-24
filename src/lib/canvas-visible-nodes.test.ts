import { describe, expect, it } from "vitest";

import { flattenCanvasVisibleNodes } from "@/lib/canvas-visible-nodes";
import type { TaskNode } from "@/types/task-node";

function card(id: string, title: string, children: TaskNode[] = []): TaskNode {
  return {
    id,
    title,
    link: "",
    description: "",
    tags: [],
    dueDate: null,
    reminderDate: null,
    effort: 0,
    children,
    x: 10,
    y: 10,
    width: 100,
    height: 50,
  };
}

describe("flattenCanvasVisibleNodes", () => {
  const roots = [
    card("a", "A", [card("a1", "A1"), card("a2", "A2")]),
    card("b", "B"),
  ];

  it("shows only focus children at descendantLevels 1", () => {
    const visible = flattenCanvasVisibleNodes({
      roots,
      contextNodeId: null,
      descendantLevels: 1,
      showAncestors: false,
    });
    expect(visible.map((v) => v.node.id).sort()).toEqual(["a", "b"]);
    expect(visible.every((v) => v.role === "focus")).toBe(true);
  });

  it("includes grandchildren at descendantLevels 2", () => {
    const visible = flattenCanvasVisibleNodes({
      roots,
      contextNodeId: null,
      descendantLevels: 2,
      showAncestors: false,
    });
    expect(visible.map((v) => v.node.id).sort()).toEqual(["a", "a1", "a2", "b"]);
    const grand = visible.find((v) => v.node.id === "a1");
    expect(grand?.role).toBe("descendant");
    expect(grand?.treeDepth).toBe(1);
  });

  it("shows ancestor path when drilled into child", () => {
    const nested = [card("root", "Root", roots)];
    const visible = flattenCanvasVisibleNodes({
      roots: nested,
      contextNodeId: "a",
      descendantLevels: 1,
      showAncestors: true,
    });
    const ids = visible.map((v) => v.node.id);
    expect(ids).toContain("root");
    expect(ids).toContain("a");
    expect(ids).toContain("a1");
    expect(ids).toContain("a2");
    expect(ids).not.toContain("b");
    const ctx = visible.find((v) => v.node.id === "a");
    expect(ctx?.role).toBe("ancestor");
    expect(ctx?.treeDepth).toBe(-1);
  });
});