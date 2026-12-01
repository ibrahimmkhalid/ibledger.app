import { describe, expect, it } from "vitest";

import {
  DEFAULT_TRANSACTIONS_FILTERS,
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
        direction: "out",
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
