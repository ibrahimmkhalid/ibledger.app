import { afterEach, describe, expect, it, vi } from "vitest";

import {
  DEFAULT_TRANSACTIONS_FILTERS,
  fetchTransactionsPage,
  transactionsQueryFromParams,
  transactionsQueryToSearch,
  type TransactionsPageQuery,
} from "@/app/tracker/lib/transactions-page-query";

describe("transactions page URL", () => {
  it("round-trips every filter, the page and the page size", () => {
    const query: TransactionsPageQuery = {
      page: 2,
      pageSize: 50,
      filters: {
        search: "coffee",
        fundIds: [3, 7],
        walletIds: [2],
        minAmount: 4.5,
        maxAmount: 120,
        startDate: "2026-01-01",
        endDate: "2026-03-31",
        pendingStatus: "pending",
        income: "not_income",
        direction: "both",
      },
    };

    const search = transactionsQueryToSearch(query);
    expect(search).toContain("page=3");
    expect(transactionsQueryFromParams(new URLSearchParams(search))).toEqual(
      query,
    );
  });

  it("leaves defaults out of the URL", () => {
    expect(
      transactionsQueryToSearch({
        page: 0,
        pageSize: 20,
        filters: DEFAULT_TRANSACTIONS_FILTERS,
      }),
    ).toBe("");
  });

  it("falls back to defaults on malformed values", () => {
    const params = new URLSearchParams(
      "page=-4&pageSize=13&minAmount=abc&startDate=yesterday&pendingStatus=maybe&walletIds=x,0,5",
    );
    expect(transactionsQueryFromParams(params)).toEqual({
      page: 0,
      pageSize: 20,
      filters: { ...DEFAULT_TRANSACTIONS_FILTERS, walletIds: [5] },
    });
  });
});

describe("transaction bookmarks", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("drops impossible dates but keeps leap days", () => {
    const { filters } = transactionsQueryFromParams(
      new URLSearchParams("startDate=2024-02-29&endDate=2026-02-30"),
    );
    expect(filters.startDate).toBe("2024-02-29");
    expect(filters.endDate).toBe("");
  });

  it("retries a missing page with the same filters and page size", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json(
          { error: "Invalid page", field: "page" },
          { status: 400 },
        ),
      )
      .mockResolvedValueOnce(Response.json({ currentPage: 0 }));
    vi.stubGlobal("fetch", fetch);
    const query = transactionsQueryFromParams(
      new URLSearchParams("page=5&pageSize=50&search=coffee"),
    );
    expect((await fetchTransactionsPage(query)).currentPage).toBe(0);
    expect(fetch.mock.calls[1][0]).toBe(
      "/api/transactions?page=0&pageSize=50&search=coffee",
    );
  });
});
