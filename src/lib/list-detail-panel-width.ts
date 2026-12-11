const LS_KEY = "et2-list-detail-panel-width";

export const LIST_DETAIL_PANEL_DEFAULT_WIDTH = 320;
export const LIST_DETAIL_PANEL_MIN_WIDTH = 256;
export const LIST_DETAIL_PANEL_MAX_WIDTH = 640;
/** Minimum pixel width reserved for the center list column beside outline + detail. */
export const LIST_VIEW_MIN_COLUMN_WIDTH = 224;

export function clampListDetailPanelWidth(px: number): number {
  return Math.min(LIST_DETAIL_PANEL_MAX_WIDTH, Math.max(LIST_DETAIL_PANEL_MIN_WIDTH, px));
}

/**
 * Width after dragging the inner edge: moving the pointer right (+Δx) widens the detail panel 1:1.
 */
export function listDetailPanelWidthFromDrag(
  startWidth: number,
  startClientX: number,
  clientX: number,
): number {
  return clampListDetailPanelWidth(startWidth + (clientX - startClientX));
}

/**
 * Pointer-anchored width (inner edge at clientX); hostRight is the panel’s right edge in viewport X.
 */
export function listDetailPanelWidthFromPointer(hostRight: number, clientX: number): number {
  return clampListDetailPanelWidth(hostRight - clientX);
}

export function maxDetailPanelWidthForWorkspace(
  workspaceWidthPx: number,
  outlineWidthPx: number,
  listMinWidthPx: number = LIST_VIEW_MIN_COLUMN_WIDTH,
): number {
  const available = workspaceWidthPx - outlineWidthPx - listMinWidthPx;
  return Math.max(LIST_DETAIL_PANEL_MIN_WIDTH, Math.min(LIST_DETAIL_PANEL_MAX_WIDTH, available));
}

export function constrainDetailPanelWidth(
  desiredWidth: number,
  workspaceWidthPx: number,
  outlineWidthPx: number,
  listMinWidthPx: number = LIST_VIEW_MIN_COLUMN_WIDTH,
): number {
  const maxW = maxDetailPanelWidthForWorkspace(
    workspaceWidthPx,
    outlineWidthPx,
    listMinWidthPx,
  );
  return clampListDetailPanelWidth(Math.min(desiredWidth, maxW));
}

export function readListDetailPanelWidth(): number {
  if (typeof window === "undefined") return LIST_DETAIL_PANEL_DEFAULT_WIDTH;
  try {
    const raw = window.localStorage.getItem(LS_KEY);
    if (!raw) return LIST_DETAIL_PANEL_DEFAULT_WIDTH;
    const n = Number(raw);
    if (!Number.isFinite(n)) return LIST_DETAIL_PANEL_DEFAULT_WIDTH;
    return clampListDetailPanelWidth(n);
  } catch {
    return LIST_DETAIL_PANEL_DEFAULT_WIDTH;
  }
}

export function writeListDetailPanelWidth(px: number): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LS_KEY, String(clampListDetailPanelWidth(px)));
  } catch {
    /* quota / private mode */
  }
}