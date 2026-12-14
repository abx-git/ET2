import { describe, expect, it } from "vitest";

import {
  contextChildren,
  contextIdForRevealingNode,
  contextListGapInsertIndex,
  contextListNodes,
  contextParentId,
  contextPathIds,
  normalizeContextNodeId,
} from "@/lib/board-context";
import type { TaskNode } from "@/types/task-node";

function node(id: string, title: string, children: TaskNode[] = []): TaskNode {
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
  };
}

const roots = [
  node("a", "A", [node("a1", "A1", [node("a11", "A11")]), node("a2", "A2")]),
  node("b", "B"),
];

describe("board-context", () => {
  it("lists roots when context is null", () => {
    expect(contextChildren(roots, null).map((n) => n.id)).toEqual(["a", "b"]);
  });

  it("lists children of context node", () => {
    expect(contextChildren(roots, "a").map((n) => n.id)).toEqual(["a1", "a2"]);
  });

  it("contextListNodes includes context and children in navigate layout", () => {
    expect(contextListNodes(roots, "a1").map((n) => n.id)).toEqual(["a1", "a11"]);
    expect(contextListNodes(roots, "a11").map((n) => n.id)).toEqual(["a11"]);
    expect(contextListNodes(roots, null).map((n) => n.id)).toEqual(["a", "b"]);
  });

  it("contextListNodes shows only context in expand layout", () => {
    expect(contextListNodes(roots, "a", undefined, "expand").map((n) => n.id)).toEqual(["a"]);
  });

  it("maps gap insert indices when context row is present", () => {
    const list = contextListNodes(roots, "a");
    expect(contextListGapInsertIndex("a", list, null)).toBe(0);
    expect(contextListGapInsertIndex("a", list, 0)).toBe(0);
    expect(contextListGapInsertIndex("a", list, 1)).toBe(1);
    expect(contextListGapInsertIndex("a", list, 2)).toBe(2);
    expect(contextListGapInsertIndex(null, roots, 0)).toBe(1);
  });

  it("excludes symbols by default and includes them when asked", () => {
    const withSymbol: TaskNode[] = [
      node("a", "A"),
      {
        ...node("s", "Actor"),
        kind: "symbol",
        symbolType: "actor",
      },
    ];
    expect(contextChildren(withSymbol, null).map((n) => n.id)).toEqual(["a"]);
    expect(contextChildren(withSymbol, null, { includeSymbols: true }).map((n) => n.id)).toEqual([
      "a",
      "s",
    ]);
  });

  it("builds path ids", () => {
    expect(contextPathIds(roots, "a11")).toEqual(["a", "a1", "a11"]);
    expect(contextPathIds(roots, null)).toEqual([]);
  });

  it("resolves parent and reveal context", () => {
    expect(contextParentId(roots, "a1")).toBe("a");
    expect(contextParentId(roots, null)).toBeNull();
    expect(contextIdForRevealingNode(roots, "a11")).toBe("a1");
    expect(contextIdForRevealingNode(roots, "a")).toBeNull();
  });

  it("normalizes missing context", () => {
    expect(normalizeContextNodeId(roots, "a1")).toBe("a1");
    expect(normalizeContextNodeId(roots, "gone")).toBeNull();
  });
});
