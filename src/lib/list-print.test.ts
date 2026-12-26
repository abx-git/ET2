/**
 * @vitest-environment node
 */
import { describe, expect, it } from "vitest";

import type { TaskNode } from "@/types/task-node";

import {
  buildListPrintSnapshot,
  buildVisibleListPrintEntries,
  summarizeBoardFiltersForPrint,
} from "./list-print";

function node(id: string, title: string, children: TaskNode[] = []): TaskNode {
  return {
    id,
    title,
    description: "",
    markdown: "",
    tags: [],
    children,
    effort: 0,
    effortUnit: "h",
    effortSource: "manual",
    dueDate: null,
    reminderDate: null,
    color: null,
    cardType: "default",
    canvas: null,
    meta: {},
  };
}

describe("buildVisibleListPrintEntries", () => {
  const tree = [
    node("a", "A", [node("a1", "A1")]),
    node("b", "B"),
  ];

  it("flatten in expand mode respects collapsed", () => {
    const entries = buildVisibleListPrintEntries(tree, "expand", new Set(["a"]), {});
    expect(entries.map((e) => [e.node.id, e.depth])).toEqual([
      ["a", 0],
      ["b", 0],
    ]);
  });

  it("navigate mode lists context nodes flat at depth 0", () => {
    const ctx = [node("x", "X"), node("y", "Y")];
    const entries = buildVisibleListPrintEntries(ctx, "navigate", new Set(), {});
    expect(entries.map((e) => e.node.id)).toEqual(["x", "y"]);
    expect(entries.every((e) => e.depth === 0)).toBe(true);
  });
});

describe("summarizeBoardFiltersForPrint", () => {
  it("summarizes active filters", () => {
    const lines = summarizeBoardFiltersForPrint({
      hideCompletedTasks: true,
      filterTags: ["arbeit"],
      filterExcludeTags: [],
      filterColors: [],
      filterScheduleKinds: [],
      filterCombineMode: "and",
    });
    expect(lines.some((l) => l.includes("ohne Erledigte"))).toBe(true);
    expect(lines.some((l) => l.includes("arbeit"))).toBe(true);
  });
});

describe("buildListPrintSnapshot", () => {
  it("marks keyboard focus when visible", () => {
    const roots = [node("a", "Alpha"), node("b", "Beta")];
    const snap = buildListPrintSnapshot({
      contextTitle: "Wurzelkarten",
      breadcrumbNodes: [],
      contextNodes: roots,
      interactionMode: "navigate",
      collapsedIds: new Set(),
      keyboardFocusNodeId: "b",
      hideCompletedTasks: false,
      completedTag: "done",
      filterTags: [],
      filterExcludeTags: [],
      filterColors: [],
      filterScheduleKinds: [],
      filterCombineMode: "and",
      fieldVisibility: {
        description: false,
        tags: true,
        dueDate: true,
        reminderDate: true,
        effort: true,
        completedCheck: true,
      },
      effortOnTasksEnabled: true,
      printedAt: new Date("2026-01-15T10:00:00Z"),
    });
    const beta = snap.rows.find((r) => r.node.id === "b");
    expect(beta?.selected).toBe(true);
    expect(snap.selectedLabel).toContain("Fokus:");
    expect(snap.selectedLabel).toContain("Beta");
  });
});