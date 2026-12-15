import { afterEach, expect, it, vi } from "vitest";

import { fetchEntryOptions } from "@/app/tracker/lib/entry-options";

const incomeShares = [{ fundId: 2, walletId: 4, share: 100 }];
const entryDefaults = { walletId: 4, fundId: 2 };

afterEach(() => vi.unstubAllGlobals());

it.each([
  [true, false],
  [false, true],
  [false, false],
  [true, true],
])(
  "loads entry options independently (shares %s, defaults %s)",
  async (sharesOk, defaultsOk) => {
    vi.stubGlobal("fetch", async (path: string) => {
      if (path === "/api/income-shares" && sharesOk)
        return Response.json({ rows: incomeShares });
      if (path === "/api/entry-defaults" && defaultsOk)
        return Response.json(entryDefaults);
      return new Response(null, { status: 500 });
    });

    expect(await fetchEntryOptions()).toEqual({
      incomeShares: sharesOk ? incomeShares : undefined,
      entryDefaults: defaultsOk ? entryDefaults : undefined,
    });
  },
);

it("distinguishes an empty split from a failed request", async () => {
  vi.stubGlobal("fetch", async (path: string) =>
    Response.json(path === "/api/income-shares" ? { rows: [] } : entryDefaults),
  );
  expect((await fetchEntryOptions()).incomeShares).toEqual([]);
});
