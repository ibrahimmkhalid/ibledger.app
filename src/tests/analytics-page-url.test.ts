import { describe, expect, it } from "vitest";

import {
  analyticsDraftFromParams,
  analyticsDraftToSearch,
  createDefaultFilterDraft,
} from "@/app/tracker/analytics/lib/filters";

describe("analytics page URL", () => {
  it("leaves the defaults out", () => {
    expect(analyticsDraftToSearch(createDefaultFilterDraft())).toBe("");
  });

  it("round-trips a filtered view", () => {
    const search =
      "range=all&detail=coarse&groupBy=month&search=coffee&fundIds=2%2C5";
    const draft = analyticsDraftFromParams(new URLSearchParams(search));

    expect(draft).toMatchObject({
      datePreset: "all",
      startDate: "",
      endDate: "",
      granularityLevel: "coarse",
      groupBy: "month",
      search: "coffee",
      fundIds: [2, 5],
      walletIds: [],
    });
    expect(analyticsDraftToSearch(draft)).toBe(search);
  });

  it("falls back to the defaults on malformed values", () => {
    const draft = analyticsDraftFromParams(
      new URLSearchParams("range=forever&groupBy=hour&fundIds=x,-1"),
    );
    expect(draft).toEqual(createDefaultFilterDraft());
  });
});
