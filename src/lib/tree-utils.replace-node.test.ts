import { describe, expect, it } from "vitest";

import { replaceNodeById } from "@/lib/tree-utils";
import type { TaskNode } from "@/types/task-node";

function n(id: string, title: string, children: TaskNode[] = []): TaskNode {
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

describe("replaceNodeById", () => {
  it("ersetzt einen Knoten an der Wurzel", () => {
    const roots = [n("a", "A"), n("b", "B")];
    const next = replaceNodeById(roots, "a", n("a", "A2", [n("c", "C")]));
    expect(next[0]?.title).toBe("A2");
    expect(next[0]?.children[0]?.title).toBe("C");
    expect(next[1]?.id).toBe("b");
  });

  it("ersetzt einen verschachtelten Knoten", () => {
    const roots = [n("a", "A", [n("b", "B")])];
    const next = replaceNodeById(roots, "b", n("b", "B neu"));
    expect(next[0]?.children[0]?.title).toBe("B neu");
  });
});