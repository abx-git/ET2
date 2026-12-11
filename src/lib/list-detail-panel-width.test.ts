import { describe, expect, it } from "vitest";

import {
  clampListDetailPanelWidth,
  constrainDetailPanelWidth,
  listDetailPanelWidthFromDrag,
  listDetailPanelWidthFromPointer,
  LIST_DETAIL_PANEL_MAX_WIDTH,
  LIST_DETAIL_PANEL_MIN_WIDTH,
  LIST_VIEW_MIN_COLUMN_WIDTH,
  maxDetailPanelWidthForWorkspace,
} from "@/lib/list-detail-panel-width";

describe("clampListDetailPanelWidth", () => {
  it("clamps to min and max", () => {
    expect(clampListDetailPanelWidth(100)).toBe(LIST_DETAIL_PANEL_MIN_WIDTH);
    expect(clampListDetailPanelWidth(9999)).toBe(LIST_DETAIL_PANEL_MAX_WIDTH);
    expect(clampListDetailPanelWidth(400)).toBe(400);
  });
});

describe("listDetailPanelWidthFromDrag", () => {
  it("narrows when the pointer moves right on the inner edge", () => {
    expect(listDetailPanelWidthFromDrag(320, 500, 520)).toBe(300);
    expect(listDetailPanelWidthFromDrag(320, 500, 480)).toBe(340);
  });
});

describe("listDetailPanelWidthFromPointer", () => {
  it("anchors the inner edge at the pointer", () => {
    expect(listDetailPanelWidthFromPointer(1200, 880)).toBe(320);
    expect(listDetailPanelWidthFromPointer(1200, 900)).toBe(300);
  });
});

describe("maxDetailPanelWidthForWorkspace", () => {
  it("reserves minimum list column width", () => {
    expect(maxDetailPanelWidthForWorkspace(1200, 288, LIST_VIEW_MIN_COLUMN_WIDTH)).toBe(
      LIST_DETAIL_PANEL_MAX_WIDTH,
    );
    expect(maxDetailPanelWidthForWorkspace(900, 288, LIST_VIEW_MIN_COLUMN_WIDTH)).toBe(
      900 - 288 - LIST_VIEW_MIN_COLUMN_WIDTH,
    );
  });

  it("constrainDetailPanelWidth caps desired width to available space", () => {
    expect(constrainDetailPanelWidth(640, 900, 288)).toBe(
      900 - 288 - LIST_VIEW_MIN_COLUMN_WIDTH,
    );
    expect(constrainDetailPanelWidth(400, 1400, 288)).toBe(400);
  });
});