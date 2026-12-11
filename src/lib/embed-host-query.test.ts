import { describe, expect, it } from "vitest";

import { isEmbedPathname, shouldDeferInitialBoardLoad } from "./embed-host-query";

describe("shouldDeferInitialBoardLoad", () => {
  it("defers when boardAutoLoad=0 or embed=1", () => {
    expect(shouldDeferInitialBoardLoad("?boardAutoLoad=0")).toBe(true);
    expect(shouldDeferInitialBoardLoad("?embed=1&editable=1")).toBe(true);
  });

  it("defers on /embed pathname even without query", () => {
    expect(shouldDeferInitialBoardLoad("", "/ET2/embed")).toBe(true);
    expect(shouldDeferInitialBoardLoad("", "/ET2/embed/")).toBe(true);
  });

  it("loads normally on the main app", () => {
    expect(shouldDeferInitialBoardLoad("?room=ABCD", "/ET2/")).toBe(false);
  });
});

describe("isEmbedPathname", () => {
  it("detects embed route suffix", () => {
    expect(isEmbedPathname("/embed")).toBe(true);
    expect(isEmbedPathname("/ET2/embed/")).toBe(true);
    expect(isEmbedPathname("/ET2/")).toBe(false);
  });
});