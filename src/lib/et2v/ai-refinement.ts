import { contextPathNodes } from "@/lib/board-context";
import { copyTextToClipboard } from "@/lib/clipboard-text";
import { collectSubtreeNodeIds, findNodeById } from "@/lib/tree-utils";
import { nodeDisplayTitle } from "@/lib/tree-node-kind";
import type { BoardImportPayload } from "@/lib/task-tree-json";
import { taskNodeFromJson, taskNodeToJson } from "@/lib/task-tree-json";
import type { TaskNode } from "@/types/task-node";
import type { TaskRelation } from "@/types/task-relation";

import { encodeEt2vFromPayload } from "@/lib/et2v/encode";
import { ET2V_FORMAT, ET2V_VERSION } from "@/lib/et2v/constants";
import { ET2V_ENGLISH_LLM_PROMPT, stringifyEt2vSchema } from "@/lib/et2v/schema";
import { extractEt2vFromClipboardText } from "@/lib/et2v/package";

export const ET2V_AI_REFINEMENT_PROMPT = `${ET2V_ENGLISH_LLM_PROMPT.trim()}

## Refinement task (this export)
You receive one **existing task branch**: the selected card and **all descendants** (ET2V \`@scope subtree\`).
- Refine structure, titles, descriptions/notes, tags, effort, dates, and dependencies as the user asks.
- Preserve **node IDs** when you only edit content; add/remove/rename children when the breakdown should change.
- Keep canvas **x/y/width/height** when possible; adjust layout if the structure changes substantially.
- Keep **relations** (\`r\` rows) only between **siblings** under the same parent inside this branch.
- Output **only** the refined branch as ET2V with \`@scope subtree\` (or a package with \`## data\` containing that ET2V).
- Wrap that output in a **single fenced code block** (\`\`\`et2v … \`\`\`) so it is easy to copy from the chat.

The user pastes your result back via **Apply AI refinement** on the same card. The branch will be **replaced** by your subtree root.
`;

export function buildSubtreePayloadForNode(
  boardRoots: TaskNode[],
  relations: ReadonlyArray<TaskRelation>,
  nodeId: string,
): BoardImportPayload | null {
  const node = findNodeById(boardRoots, nodeId);
  if (!node) return null;
  const subtreeIds = collectSubtreeNodeIds(node);
  const filteredRelations = relations.filter(
    (r) => subtreeIds.has(r.sourceId) && subtreeIds.has(r.targetId),
  );
  const clone = taskNodeFromJson(taskNodeToJson(node));
  return {
    roots: [clone],
    pathIds: [],
    columnTitleOverrides: {},
    relations: filteredRelations.map((r) => ({ ...r })),
  };
}

export function buildEt2vAiRefinementPackage(
  boardRoots: TaskNode[],
  relations: ReadonlyArray<TaskRelation>,
  nodeId: string,
): string | null {
  const payload = buildSubtreePayloadForNode(boardRoots, relations, nodeId);
  if (!payload) return null;
  const path = contextPathNodes(boardRoots, nodeId);
  const pathTitle =
    path.length === 0
      ? nodeDisplayTitle(payload.roots[0]!)
      : path.map((n) => nodeDisplayTitle(n)).join(" › ");
  const title = nodeDisplayTitle(payload.roots[0]!);
  const data = encodeEt2vFromPayload(payload, {
    scope: "subtree",
    title,
    pathTitle,
  });
  return [
    "ET2 AI refinement package (ET2V)",
    `Wire format: ${ET2V_FORMAT} v${ET2V_VERSION}. Scope: subtree (one card + descendants).`,
    "Paste the user instructions below the package into your chat, then paste the ## data block back into ET2 (Kontextmenü → Apply AI refinement).",
    "",
    "## prompt",
    ET2V_AI_REFINEMENT_PROMPT.trim(),
    "",
    "## schema",
    "```json",
    stringifyEt2vSchema(),
    "```",
    "",
    "## context",
    pathTitle,
    `Selected card id: ${nodeId}`,
    "",
    "## data",
    "```et2v",
    data.trimEnd(),
    "```",
    "",
  ].join("\n");
}

export async function copyAiRefinementPackageForNode(
  boardRoots: TaskNode[],
  relations: ReadonlyArray<TaskRelation>,
  nodeId: string,
): Promise<boolean> {
  const pack = buildEt2vAiRefinementPackage(boardRoots, relations, nodeId);
  if (!pack) return false;
  return copyTextToClipboard(pack);
}

/** LLM-Antwort → Roh-ET2V (ohne Package-Hülle). */
export function extractAiRefinementEt2vText(paste: string): string {
  return extractEt2vFromClipboardText(paste);
}