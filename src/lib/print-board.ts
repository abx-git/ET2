/**
 * Drucken der aktuellen Board-Ansicht (Präsentation / Canvas).
 * Styles: `globals.css` @media print + `:has([data-et2-print-surface])`.
 */

export type PrintBoardSurface = "presentation" | "canvas";

const BODY_ATTR = "data-et2-print-surface";

/** Setzt Print-Surface auf `body` bis nach `afterprint` (für Canvas-Zusatzlogik). */
export function printBoardView(surface: PrintBoardSurface): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  document.body.setAttribute(BODY_ATTR, surface);
  const cleanup = () => {
    document.body.removeAttribute(BODY_ATTR);
    window.removeEventListener("afterprint", cleanup);
  };
  window.addEventListener("afterprint", cleanup);
  window.print();
}