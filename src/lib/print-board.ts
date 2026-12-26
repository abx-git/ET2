/**
 * Drucken des sichtbaren Board-Ausschnitts (Canvas oder Liste).
 * Canvas: @media print auf der Hauptseite. Liste: isoliertes Iframe (Mehrseiten-A4).
 */

import { LIST_PRINT_IFRAME_STYLES } from "@/lib/list-print-styles";

const BODY_ATTR = "data-et2-print-surface";
const LIST_PRINT_IFRAME_ID = "et2-list-print-iframe";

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

/** Druckt die vorbereitete Listenansicht (`ListPrintDocument`) in einem eigenen Iframe. */
export function printListView(): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  const source = document.querySelector<HTMLElement>("[data-et2-list-print]");
  if (!source) return;

  const article = source.querySelector(".et2-list-print-article");
  const markup = article ? article.outerHTML : source.innerHTML;

  document.getElementById(LIST_PRINT_IFRAME_ID)?.remove();

  const iframe = document.createElement("iframe");
  iframe.id = LIST_PRINT_IFRAME_ID;
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.cssText =
    "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";

  document.body.appendChild(iframe);

  const win = iframe.contentWindow;
  const doc = iframe.contentDocument;
  if (!win || !doc) {
    iframe.remove();
    return;
  }

  doc.open();
  doc.write(`<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<title>ET2 Listenansicht</title>
<style>${LIST_PRINT_IFRAME_STYLES}</style>
</head>
<body>
<div class="et2-list-print-root">${markup}</div>
</body>
</html>`);
  doc.close();

  const cleanup = () => {
    iframe.remove();
    win.removeEventListener("afterprint", cleanup);
  };

  const runPrint = () => {
    win.addEventListener("afterprint", cleanup);
    win.focus();
    win.print();
  };

  if (doc.readyState === "complete") {
    requestAnimationFrame(runPrint);
  } else {
    iframe.onload = () => requestAnimationFrame(runPrint);
  }
}