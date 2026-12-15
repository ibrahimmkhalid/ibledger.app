import { describe, expect, it } from "vitest";

import { hasLiveUsage, pickMostUsed } from "@/lib/entry-defaults";

describe("pickMostUsed", () => {
  it("picks the live id with the most postings", () => {
    expect(
      pickMostUsed(
        [
          { id: 1, n: 3 },
          { id: 2, n: 9 },
        ],
        [1, 2],
      ),
    ).toBe(2);
  });

  it("breaks a tie on the lowest id", () => {
    expect(
      pickMostUsed(
        [
          { id: 7, n: 4 },
          { id: 3, n: 4 },
        ],
        [3, 7],
      ),
    ).toBe(3);
  });

  it("skips deleted entries and null groups", () => {
    expect(
      pickMostUsed(
        [
          { id: 5, n: 20 },
          { id: null, n: 10 },
          { id: 1, n: 2 },
        ],
        [1, 2],
      ),
    ).toBe(1);
  });

  it("falls back to the first live id, then to null", () => {
    expect(pickMostUsed([], [4, 2])).toBe(4);
    expect(pickMostUsed([], [])).toBeNull();
  });
});

describe("hasLiveUsage", () => {
  it("ignores usage on deleted ids", () => {
    expect(hasLiveUsage([{ id: 9, n: 4 }], [1, 2])).toBe(false);
    expect(hasLiveUsage([{ id: null, n: 4 }], [1, 2])).toBe(false);
    expect(
      hasLiveUsage(
        [
          { id: 9, n: 4 },
          { id: 2, n: 1 },
        ],
        [1, 2],
      ),
    ).toBe(true);
  });
});
