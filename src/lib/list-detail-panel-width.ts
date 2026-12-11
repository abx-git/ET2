const LS_KEY = "et2-list-detail-panel-width";

export const LIST_DETAIL_PANEL_DEFAULT_WIDTH = 320;
export const LIST_DETAIL_PANEL_MIN_WIDTH = 256;
export const LIST_DETAIL_PANEL_MAX_WIDTH = 640;

export function clampListDetailPanelWidth(px: number): number {
  return Math.min(LIST_DETAIL_PANEL_MAX_WIDTH, Math.max(LIST_DETAIL_PANEL_MIN_WIDTH, px));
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