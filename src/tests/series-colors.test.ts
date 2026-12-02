import { describe, expect, it } from "vitest";

import {
  SAVINGS_COLOR,
  SERIES_COLORS,
  entryColor,
} from "@/app/tracker/lib/series-colors";

describe("entryColor", () => {
  it("gives every entry in a list of 14 its own colour", () => {
    const ids = Array.from({ length: 14 }, (_, i) => 100 + i * 7);
    const colours = ids.map((id) => entryColor(ids, id).bg);
    expect(new Set(colours).size).toBe(SERIES_COLORS.length);
  });

  it("keeps Savings neutral", () => {
    expect(entryColor([3, 5], 5, true)).toBe(SAVINGS_COLOR);
  });

  it("gives an id missing from the list the next colour along", () => {
    expect(entryColor([3, 5], 9)).toBe(SERIES_COLORS[2]);
  });
});
