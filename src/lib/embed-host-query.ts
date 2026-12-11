/** Query flags used by fsidx (`buildEt2EmbedUrl`) and the static `/embed/` route. */

export function readLocationSearch(search?: string): string {
  if (search !== undefined) return search.startsWith("?") ? search : search ? `?${search}` : "";
  if (typeof window === "undefined") return "";
  return window.location.search;
}

export function isEmbedPathname(pathname?: string): boolean {
  const path =
    pathname ??
    (typeof window !== "undefined" ? window.location.pathname : "");
  const normalized = path.replace(/\/+$/, "") || "/";
  return normalized.endsWith("/embed");
}

/**
 * When false, ET2 must not auto-restore Arbeitsdatei or show „Datei verknüpfen“
 * before the host sends `et2/embed-load`.
 */
export function shouldDeferInitialBoardLoad(search?: string, pathname?: string): boolean {
  const params = new URLSearchParams(
    readLocationSearch(search).replace(/^\?/, ""),
  );
  if (params.get("boardAutoLoad") === "0") return true;
  if (params.get("embed") === "1") return true;
  return isEmbedPathname(pathname);
}