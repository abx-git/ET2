import { taskCardRect, type ElementRect } from "@/lib/connector-geometry";
import type { TaskNode } from "@/types/task-node";

/** treeDepth: 0 = Fokus (direkte Kontext-Kinder), &lt;0 = Vorfahren, &gt;0 = tiefere Nachfahren. */
export function scaleForTreeDepth(treeDepth: number): number {
  const steps = Math.abs(treeDepth);
  const base = 0.78;
  const scale = base ** steps;
  return Math.max(0.45, Math.min(1, scale));
}

/** Skaliertes Rechteck (top-left Origin) für Hit-Tests und Hierarchie-Linien. */
export function displayCardRect(node: TaskNode, treeDepth: number): ElementRect {
  const raw = taskCardRect(node);
  const scale = scaleForTreeDepth(treeDepth);
  if (scale >= 0.999) return raw;
  return {
    x: raw.x,
    y: raw.y,
    w: raw.w * scale,
    h: raw.h * scale,
  };
}