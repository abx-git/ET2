import { describe, expect, it } from "vitest";

import {
  clampListDetailPanelWidth,
  LIST_DETAIL_PANEL_MAX_WIDTH,
  LIST_DETAIL_PANEL_MIN_WIDTH,
} from "@/lib/list-detail-panel-width";

describe("clampListDetailPanelWidth", () => {
  it("clamps to min and max", () => {
    expect(clampListDetailPanelWidth(100)).toBe(LIST_DETAIL_PANEL_MIN_WIDTH);
    expect(clampListDetailPanelWidth(9999)).toBe(LIST_DETAIL_PANEL_MAX_WIDTH);
    expect(clampListDetailPanelWidth(400)).toBe(400);
  });
});