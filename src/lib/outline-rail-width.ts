import { LIST_VIEW_MIN_COLUMN_WIDTH } from "@/lib/list-detail-panel-width";

const LS_KEY = "et2-outline-rail-width";

/** Matches the previous default (`md:w-72`). */
export const OUTLINE_RAIL_DEFAULT_WIDTH = 288;
export const OUTLINE_RAIL_MIN_WIDTH = 200;
export const OUTLINE_RAIL_MAX_WIDTH = 520;

export function clampOutlineRailWidth(px: number): number {
  return Math.min(OUTLINE_RAIL_MAX_WIDTH, Math.max(OUTLINE_RAIL_MIN_WIDTH, px));
}

/** Right-edge handle: pointer right (+Δx) widens, left narrows. */
export function outlineRailWidthFromDrag(
  startWidth: number,
  startClientX: number,
  clientX: number,
): number {
  return clampOutlineRailWidth(startWidth + (clientX - startClientX));
}

export function maxOutlineRailWidthForWorkspace(
  workspaceWidthPx: number,
  detailPanelWidthPx: number = 0,
  listMinWidthPx: number = LIST_VIEW_MIN_COLUMN_WIDTH,
): number {
  const available = workspaceWidthPx - detailPanelWidthPx - listMinWidthPx;
  return Math.max(OUTLINE_RAIL_MIN_WIDTH, Math.min(OUTLINE_RAIL_MAX_WIDTH, available));
}

export function constrainOutlineRailWidth(
  desiredWidth: number,
  workspaceWidthPx: number,
  detailPanelWidthPx: number = 0,
  listMinWidthPx: number = LIST_VIEW_MIN_COLUMN_WIDTH,
): number {
  const maxW = maxOutlineRailWidthForWorkspace(
    workspaceWidthPx,
    detailPanelWidthPx,
    listMinWidthPx,
  );
  return clampOutlineRailWidth(Math.min(desiredWidth, maxW));
}

export function readOutlineRailWidth(): number {
  if (typeof window === "undefined") return OUTLINE_RAIL_DEFAULT_WIDTH;
  try {
    const raw = window.localStorage.getItem(LS_KEY);
    if (!raw) return OUTLINE_RAIL_DEFAULT_WIDTH;
    const n = Number(raw);
    if (!Number.isFinite(n)) return OUTLINE_RAIL_DEFAULT_WIDTH;
    return clampOutlineRailWidth(n);
  } catch {
    return OUTLINE_RAIL_DEFAULT_WIDTH;
  }
}

export function writeOutlineRailWidth(px: number): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LS_KEY, String(clampOutlineRailWidth(px)));
  } catch {
    /* quota / private mode */
  }
}