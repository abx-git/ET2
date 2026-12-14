import { describe, expect, it } from "vitest";

import { LIST_VIEW_MIN_COLUMN_WIDTH } from "@/lib/list-detail-panel-width";
import {
  clampOutlineRailWidth,
  constrainOutlineRailWidth,
  outlineRailWidthFromDrag,
  OUTLINE_RAIL_MAX_WIDTH,
  OUTLINE_RAIL_MIN_WIDTH,
  maxOutlineRailWidthForWorkspace,
} from "@/lib/outline-rail-width";

describe("clampOutlineRailWidth", () => {
  it("clamps to min and max", () => {
    expect(clampOutlineRailWidth(100)).toBe(OUTLINE_RAIL_MIN_WIDTH);
    expect(clampOutlineRailWidth(9999)).toBe(OUTLINE_RAIL_MAX_WIDTH);
    expect(clampOutlineRailWidth(320)).toBe(320);
  });
});

describe("outlineRailWidthFromDrag", () => {
  it("widens when the pointer moves right on the outer edge", () => {
    expect(outlineRailWidthFromDrag(288, 100, 120)).toBe(308);
    expect(outlineRailWidthFromDrag(288, 100, 80)).toBe(268);
  });
});

describe("maxOutlineRailWidthForWorkspace", () => {
  it("reserves minimum list column width", () => {
    expect(maxOutlineRailWidthForWorkspace(1400, 320, LIST_VIEW_MIN_COLUMN_WIDTH)).toBe(
      OUTLINE_RAIL_MAX_WIDTH,
    );
    expect(maxOutlineRailWidthForWorkspace(900, 320, LIST_VIEW_MIN_COLUMN_WIDTH)).toBe(
      900 - 320 - LIST_VIEW_MIN_COLUMN_WIDTH,
    );
    expect(maxOutlineRailWidthForWorkspace(700, 320, LIST_VIEW_MIN_COLUMN_WIDTH)).toBe(
      OUTLINE_RAIL_MIN_WIDTH,
    );
  });

  it("constrainOutlineRailWidth caps desired width to available space", () => {
    expect(constrainOutlineRailWidth(520, 900, 320)).toBe(
      900 - 320 - LIST_VIEW_MIN_COLUMN_WIDTH,
    );
    expect(constrainOutlineRailWidth(520, 700, 320)).toBe(OUTLINE_RAIL_MIN_WIDTH);
    expect(constrainOutlineRailWidth(320, 1400, 0)).toBe(320);
  });
});