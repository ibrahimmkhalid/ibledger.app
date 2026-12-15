import { describe, expect, it } from "vitest";

import { periodKeysBetween } from "@/app/api/analytics/periods";

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

describe("periodKeysBetween", () => {
  it("lists every day, ends included", () => {
    expect(
      periodKeysBetween(day("2026-02-27"), day("2026-03-02"), "day"),
    ).toEqual(["2026-02-27", "2026-02-28", "2026-03-01", "2026-03-02"]);
  });

  it("lists weeks by their Monday", () => {
    expect(
      periodKeysBetween(day("2026-08-12"), day("2026-08-24"), "week"),
    ).toEqual(["2026-08-10", "2026-08-17", "2026-08-24"]);
  });

  it("lists months across a year end, from a late start day", () => {
    expect(
      periodKeysBetween(day("2025-11-30"), day("2026-02-01"), "month"),
    ).toEqual(["2025-11", "2025-12", "2026-01", "2026-02"]);
  });

  it("stops at the last date a filter accepts", () => {
    expect(
      periodKeysBetween(day("9999-12-30"), day("9999-12-31"), "day"),
    ).toEqual(["9999-12-30", "9999-12-31"]);
    expect(
      periodKeysBetween(day("9999-11-15"), day("9999-12-31"), "month"),
    ).toEqual(["9999-11", "9999-12"]);
  });

  it("gives up on a range with too many periods", () => {
    expect(
      periodKeysBetween(day("2000-01-01"), day("9999-12-31"), "day"),
    ).toBeNull();
  });
});
