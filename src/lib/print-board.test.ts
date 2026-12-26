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

  it("setzt list Print-Surface für printListView", () => {
    const printSpy = vi.spyOn(window, "print").mockImplementation(() => {
      window.dispatchEvent(new Event("afterprint"));
    });

    printListView();

    expect(document.body.getAttribute("data-et2-print-surface")).toBe(null);
    expect(printSpy).toHaveBeenCalledTimes(1);
  });
});