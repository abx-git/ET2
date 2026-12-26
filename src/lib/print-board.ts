/**
 * Drucken des sichtbaren Canvas-Ausschnitts.
 * Styles: `globals.css` @media print + `:has([data-et2-print-surface="canvas"])`.
 */

const BODY_ATTR = "data-et2-print-surface";

/** Setzt Print-Surface auf `body` bis nach `afterprint`. */
export function printBoardView(): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  document.body.setAttribute(BODY_ATTR, "canvas");
  const cleanup = () => {
    document.body.removeAttribute(BODY_ATTR);
    window.removeEventListener("afterprint", cleanup);
  };
  window.addEventListener("afterprint", cleanup);
  window.print();
}