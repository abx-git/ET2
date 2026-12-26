import { describe, expect, it } from "vitest";

import {
  buildEt2vAiRefinementPackage,
  ET2V_AI_REFINEMENT_PROMPT,
} from "@/lib/et2v/ai-refinement";
import { decodeEt2vText } from "@/lib/et2v/decode";
import { encodeEt2vFromPayload } from "@/lib/et2v/encode";
import { boardSnapshotToReplacePayload, buildBoardSnapshot } from "@/lib/task-tree-json";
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
  };
}

describe("buildEt2vAiRefinementPackage", () => {
  const roots = [card("a", "Root", [card("b", "Child")])];
  const relations = [{ id: "r1", type: "precedes" as const, sourceId: "b", targetId: "a" }];

  it("enthält Refinement-Prompt und subtree-Daten", () => {
    const pack = buildEt2vAiRefinementPackage(roots, relations, "a");
    expect(pack).toContain("ET2 AI refinement");
    expect(pack).toContain("## data");
    expect(pack).toContain(ET2V_AI_REFINEMENT_PROMPT.slice(0, 40));
    expect(pack).toContain("fenced markdown code block");
    const decoded = decodeEt2vText(pack!.match(/```et2v\n([\s\S]*?)\n```/)?.[1] ?? "");
    expect(decoded?.scope).toBe("subtree");
    expect(decoded?.subtreeRoot?.title).toBe("Root");
  });
});

describe("subtree ET2V relations", () => {
  it("round-trips relations inside subtree scope", () => {
    const roots = [card("a", "A", [card("b", "B"), card("c", "C")])];
    const payload = boardSnapshotToReplacePayload(
      buildBoardSnapshot(roots, [], {}, { completedCheck: true, id: false, description: true, link: true, command: true, tags: true, effort: true, dueDate: true, reminderDate: true }, false, true),
    );
    payload.relations = [
      { id: "r1", type: "precedes", sourceId: "b", targetId: "c" },
    ];
    const text = encodeEt2vFromPayload(payload, { scope: "subtree", title: "A" });
    const decoded = decodeEt2vText(text);
    expect(decoded?.subtreeRelations).toHaveLength(1);
    expect(decoded?.subtreeRelations?.[0]?.sourceId).toBe("b");
  });
});