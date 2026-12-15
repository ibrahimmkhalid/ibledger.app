import { NextRequest } from "next/server";
import { expect, it, vi } from "vitest";

import { GET } from "@/app/api/analytics/route";
import type { AnalyticsResponse } from "@/app/tracker/analytics/types";

vi.mock("@/lib/auth", () => ({
  requireUser: async () => ({ user: { id: 42 } }),
}));

vi.mock("@/db", async () => {
  const { drizzle } = await import("drizzle-orm/pg-proxy");
  const posting = (
    id: number,
    date: string,
    amount: number,
    fundId: number,
  ) => [
    id,
    date + " 00:00:00",
    null,
    false,
    amount,
    null,
    3,
    "Cash",
    fundId,
    fundId === 1 ? "Savings" : "Deleted",
    false,
  ];
  const db = drizzle(
    async (sql) => {
      if (sql.includes('from "funds"')) return { rows: [[1, "Savings", true]] };
      if (sql.startsWith('select "transactions"."amount"')) {
        return {
          rows: [
            [100, 3, 1],
            [-40, 3, 2],
          ],
        };
      }
      if (sql.includes('from "transactions" left join')) {
        return {
          rows: [
            posting(1, "2026-01-02", 10, 1),
            posting(2, "2026-02-02", 40, 2),
          ],
        };
      }
      return { rows: [] };
    },
    { casing: "snake_case" },
  );
  return { db };
});

it.each([
  ["", [70, 110]],
  ["&pendingStatus=cleared", [70, 110]],
  ["&walletIds=3", [110, 110]],
])(
  "applies a deleted fund's deficit only to whole balances (%s)",
  async (filter, balances) => {
    const response = await GET(
      new NextRequest(
        `http://localhost/api/analytics?startDate=2026-01-01${filter}`,
      ),
    );
    expect(response.status).toBe(200);
    const { fundSeries }: AnalyticsResponse = await response.json();
    expect(fundSeries.map((fund) => fund.name)).toEqual(["Savings"]);
    expect(fundSeries[0].points.map((p) => p.raw)).toEqual(balances);
    expect(fundSeries[0].points.map((p) => p.cumulative)).toEqual([10, 10]);
  },
);
