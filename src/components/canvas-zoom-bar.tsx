"use client";

import { Maximize2, Minus, Plus } from "lucide-react";

export interface CanvasZoomBarProps {
  zoom: number;
  minZoom: number;
  maxZoom: number;
  onZoomOut: () => void;
  onZoomIn: () => void;
  onFitAll: () => void;
}

export function CanvasZoomBar({
  zoom,
  minZoom,
  maxZoom,
  onZoomOut,
  onZoomIn,
  onFitAll,
}: CanvasZoomBarProps) {
  const pct = `${Math.round(zoom * 100)} %`;
  const atMin = zoom <= minZoom + 1e-6;
  const atMax = zoom >= maxZoom - 1e-6;

  return (
    <div
      data-et2-export-hide="true"
      className="pointer-events-auto absolute bottom-4 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-0.5 rounded-xl border border-slate-200/90 bg-white/95 px-1 py-1 shadow-lg shadow-black/10 backdrop-blur-sm"
      role="toolbar"
      aria-label="Zoom"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        className="et2-canvas-btn min-w-8"
        title="Verkleinern"
        aria-label="Verkleinern"
        disabled={atMin}
        onClick={onZoomOut}
      >
        <Minus className="h-3.5 w-3.5" aria-hidden />
      </button>
      <span
        className="min-w-[3.25rem] px-1 text-center text-[11px] font-medium tabular-nums text-slate-600"
        aria-live="polite"
      >
        {pct}
      </span>
      <button
        type="button"
        className="et2-canvas-btn min-w-8"
        title="Vergrößern"
        aria-label="Vergrößern"
        disabled={atMax}
        onClick={onZoomIn}
      >
        <Plus className="h-3.5 w-3.5" aria-hidden />
      </button>
      <span className="mx-0.5 h-5 w-px bg-slate-200" aria-hidden />
      <button
        type="button"
        className="et2-canvas-btn gap-1 px-2"
        title="Alle sichtbaren Karten einpassen"
        onClick={onFitAll}
      >
        <Maximize2 className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span className="text-[11px] font-medium">Zeige alles</span>
      </button>
    </div>
  );
}