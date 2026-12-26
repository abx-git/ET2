/**
 * Drucken des sichtbaren Board-Ausschnitts (Canvas oder Liste).
 * Styles: `globals.css` @media print; Liste setzt `data-et2-print-surface` auf `body`.
 */

const BODY_ATTR = "data-et2-print-surface";

export type PrintSurface = "canvas" | "list";

function printWithSurface(surface: PrintSurface): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  document.body.setAttribute(BODY_ATTR, surface);
  const cleanup = () => {
    document.body.removeAttribute(BODY_ATTR);
    window.removeEventListener("afterprint", cleanup);
  };
  window.addEventListener("afterprint", cleanup);
  window.print();
}

/** Setzt Print-Surface auf `body` bis nach `afterprint`. */
export function printBoardView(): void {
  printWithSurface("canvas");
}

/** Druckt die vorbereitete Listenansicht (`ListPrintDocument`). */
export function printListView(): void {
  printWithSurface("list");
}