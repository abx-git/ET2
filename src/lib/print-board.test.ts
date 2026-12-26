/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from "vitest";

import { printBoardView } from "@/lib/print-board";

describe("printBoardView", () => {
  afterEach(() => {
    document.body.removeAttribute("data-et2-print-surface");
    vi.restoreAllMocks();
  });

  it("setzt Print-Surface und ruft window.print auf", () => {
    const printSpy = vi.spyOn(window, "print").mockImplementation(() => {
      window.dispatchEvent(new Event("afterprint"));
    });

    printBoardView("presentation");

    expect(document.body.getAttribute("data-et2-print-surface")).toBe(null);
    expect(printSpy).toHaveBeenCalledTimes(1);
  });

  it("räumt das body-Attribut nach afterprint auf", () => {
    vi.spyOn(window, "print").mockImplementation(() => {
      expect(document.body.getAttribute("data-et2-print-surface")).toBe("canvas");
      window.dispatchEvent(new Event("afterprint"));
    });

    printBoardView("canvas");
    expect(document.body.getAttribute("data-et2-print-surface")).toBe(null);
  });
});