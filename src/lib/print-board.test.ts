/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from "vitest";

import { printBoardView, printListView } from "@/lib/print-board";

describe("printBoardView", () => {
  afterEach(() => {
    document.body.removeAttribute("data-et2-print-surface");
    vi.restoreAllMocks();
  });

  it("setzt canvas Print-Surface und ruft window.print auf", () => {
    const printSpy = vi.spyOn(window, "print").mockImplementation(() => {
      window.dispatchEvent(new Event("afterprint"));
    });

    printBoardView();

    expect(document.body.getAttribute("data-et2-print-surface")).toBe(null);
    expect(printSpy).toHaveBeenCalledTimes(1);
  });

  it("druckt Liste über isoliertes Iframe mit Dokumentinhalt", () => {
    const root = document.createElement("div");
    root.setAttribute("data-et2-list-print", "");
    const article = document.createElement("article");
    article.className = "et2-list-print-article";
    article.innerHTML = "<h1>Test</h1>";
    root.appendChild(article);
    document.body.appendChild(root);

    printListView();

    const iframe = document.getElementById("et2-list-print-iframe") as HTMLIFrameElement | null;
    expect(iframe).not.toBeNull();
    const iframeDoc = iframe?.contentDocument;
    expect(iframeDoc?.querySelector(".et2-list-print-article h1")?.textContent).toBe("Test");
    expect(iframeDoc?.querySelector("style")?.textContent).toContain("@page");

    iframe?.remove();
    root.remove();
  });

  it("printListView ohne Dokument ist no-op", () => {
    document.querySelectorAll("[data-et2-list-print]").forEach((el) => el.remove());
    const printSpy = vi.spyOn(window, "print").mockImplementation(() => {});

    printListView();

    expect(printSpy).not.toHaveBeenCalled();
    expect(document.getElementById("et2-list-print-iframe")).toBeNull();
  });
});