"use client";

import { useMemo } from "react";

import { hierarchyEdgesForVisible } from "@/lib/canvas-hierarchy-geometry";
import type { CanvasVisibleNode } from "@/lib/canvas-visible-nodes";

export interface TaskHierarchyConnectorsProps {
  visible: readonly CanvasVisibleNode[];
  zIndex: number;
}

export function TaskHierarchyConnectors({ visible, zIndex }: TaskHierarchyConnectorsProps) {
  const edges = useMemo(() => hierarchyEdgesForVisible(visible), [visible]);

  if (edges.length === 0) return null;

  return (
    <svg
      className="pointer-events-none absolute left-0 top-0 h-full w-full overflow-visible"
      style={{ zIndex }}
      aria-hidden
    >
      {edges.map((edge) => (
        <line
          key={`${edge.parentId}-${edge.childId}`}
          x1={edge.from.x}
          y1={edge.from.y}
          x2={edge.to.x}
          y2={edge.to.y}
          stroke="#94a3b8"
          strokeWidth={1.5}
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
}