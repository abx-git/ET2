import {
  clampListDetailPanelWidth,
  constrainDetailPanelWidth,
} from "@/lib/list-detail-panel-width";

/** Workspace width + outline offset for a right-hand detail sidebar element. */
export function totalRightSidebarWidthPx(workspace: HTMLElement): number {
  return Array.from(workspace.querySelectorAll<HTMLElement>("[data-et2-right-sidebar]")).reduce(
    (sum, el) => sum + el.offsetWidth,
    0,
  );
}

export function detailSidebarWidthContext(host: HTMLElement): {
  workspaceWidthPx: number;
  outlineWidthPx: number;
} {
  const workspace = host.closest<HTMLElement>("[data-et2-workspace-row]");
  const outline = workspace?.querySelector<HTMLElement>("[data-et2-outline-rail]");
  const workspaceWidthPx =
    workspace?.clientWidth ?? host.parentElement?.clientWidth ?? host.clientWidth;
  return { workspaceWidthPx, outlineWidthPx: outline?.offsetWidth ?? 0 };
}

export function applyDetailSidebarWidth(host: HTMLElement | null, desiredWidth: number): number {
  if (!host) {
    return clampListDetailPanelWidth(desiredWidth);
  }
  const { workspaceWidthPx, outlineWidthPx } = detailSidebarWidthContext(host);
  return constrainDetailPanelWidth(desiredWidth, workspaceWidthPx, outlineWidthPx);
}