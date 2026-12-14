import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { POST as clearPending } from "@/app/api/transactions/clear-pending/route";
import { PATCH } from "@/app/api/transactions/[id]/route";
import { POST } from "@/app/api/transactions/route";

const query = vi.hoisted(() =>
  vi.fn<(sql: string, params: unknown[]) => Promise<{ rows: unknown[][] }>>(),
);

vi.mock("@/lib/auth", () => ({
  requireUser: async () => ({ user: { id: 42 } }),
}));
vi.mock("@/db", async () => {
  const { drizzle } = await import("drizzle-orm/pg-proxy");
  const tx = drizzle(query, { casing: "snake_case" });
  return {
    db: {
      select: tx.select.bind(tx),
      transaction: (run: (client: typeof tx) => Promise<unknown>) => run(tx),
    },
  };
});

const date = "2026-01-01 00:00:00";
const parent = [7, 42, null, date, null, false, true, null, null, null, 0];
const line = { walletId: 3, fundId: 5, amount: 12 };
const ctx = { params: Promise.resolve({ id: "7" }) };

function request(method: string, body: object) {
  return new NextRequest("http://localhost/api/transactions", {
    method,
    body: JSON.stringify(body),
  });
}

function mockSplit(children: unknown[][]) {
  query.mockImplementation(async (sql) => {
    if (sql.includes('from "transactions"')) {
      return { rows: sql.includes("limit") ? [parent] : children };
    }
    if (sql.includes('from "wallets"')) return { rows: [[3], [4]] };
    if (sql.includes('from "funds"')) return { rows: [[5]] };
    return { rows: [] };
  });
}

describe("transaction writes", () => {
  beforeEach(() => {
    query.mockReset().mockResolvedValue({ rows: [] });
  });

  it("rejects a clear when more events match than were confirmed", async () => {
    query.mockImplementation(async (sql) => ({
      rows: sql.startsWith("update")
        ? [
            [7, null, 3, 5],
            [8, null, 3, 5],
          ]
        : [],
    }));
    const response = await clearPending(
      new NextRequest(
        "http://localhost/api/transactions/clear-pending?expectedCount=1",
        { method: "POST" },
      ),
    );
    expect(response.status).toBe(400);
    expect((await response.json()).error).toContain("Pending count changed");
  });

  it("counts the parent once when clearing a split", async () => {
    query.mockImplementation(async (sql) => ({
      rows: sql.startsWith("update")
        ? [
            [7, null, null, null],
            [8, 7, 3, 5],
          ]
        : [],
    }));
    const response = await clearPending(
      new NextRequest(
        "http://localhost/api/transactions/clear-pending?expectedCount=1",
        { method: "POST" },
      ),
    );
    expect(await response.json()).toEqual({ cleared: 1, ids: [7, 8] });
  });

  it("locks before checking a new posting's wallet", async () => {
    const response = await POST(
      request("POST", { occurredAt: "2026-01-01 00:00:00", lines: [line] }),
    );
    expect(response.status).toBe(400);
    expect(query.mock.calls[0][0]).toContain("pg_advisory_xact_lock");
    expect(query.mock.calls[1][0]).toContain('from "wallets"');
    expect(query.mock.calls[1][1]).toEqual([42, 3]);
    expect(query).toHaveBeenCalledTimes(2);
  });

  it("refuses to save income to a different wallet than previewed", async () => {
    query.mockImplementation(async (sql) => ({
      rows: sql.includes('from "income_shares"') ? [[5, 4, 100]] : [],
    }));
    const response = await POST(
      request("POST", {
        type: "income",
        occurredAt: date,
        amount: 100,
        shares: [{ fundId: 5, walletId: 3, share: 100 }],
      }),
    );
    expect(response.status).toBe(400);
    expect((await response.json()).field).toBe("shares");
    expect(query.mock.calls.some(([sql]) => sql.startsWith("insert"))).toBe(
      false,
    );
  });

  it("preserves fractional-cent postings when the income total is unchanged", async () => {
    mockSplit([
      [8, date, null, true, 6.012, 60, 3, 5],
      [9, date, null, true, 4.008, 40, 4, 5],
    ]);
    const response = await PATCH(
      request("PATCH", {
        type: "income",
        amount: 10.02,
        description: "Paycheck",
      }),
      ctx,
    );
    expect(response.status).toBe(200);
    const updates = query.mock.calls.filter(([sql]) =>
      sql.startsWith("update"),
    );
    expect(updates).toHaveLength(2);
    expect(updates.every(([sql]) => !sql.includes('"amount"'))).toBe(true);
  });

  it("keeps mixed pending flags on a description-only edit", async () => {
    mockSplit([
      [8, date, null, false, -12, null, 3, 5],
      [9, date, null, true, 12, null, 4, 5],
    ]);
    const response = await PATCH(
      request("PATCH", { description: "Move" }),
      ctx,
    );
    expect(response.status).toBe(200);
    const children = query.mock.calls.find(
      ([sql]) => sql.startsWith("update") && sql.includes('"parent_id"'),
    );
    expect(children?.[0]).not.toContain('"is_pending"');
  });

  it.each([{ lines: [line] }, { isPending: false }])(
    "blocks edits to a deleted wallet, including %j",
    async (body) => {
      query.mockImplementation(async (sql, params) => {
        if (sql.includes('from "transactions"') && sql.includes("limit")) {
          return {
            rows: [[7, 42, null, date, null, true, true, null, 5, 9, 12]],
          };
        }
        if (sql.includes('from "wallets"'))
          return { rows: params.includes(3) ? [[3]] : [] };
        return { rows: [] };
      });
      const response = await PATCH(request("PATCH", body), ctx);
      expect(response.status).toBe(400);
      expect(query.mock.calls[0][0]).toContain("pg_advisory_xact_lock");
      expect(
        query.mock.calls.find(([sql]) => sql.includes('from "wallets"'))?.[1],
      ).toContain(9);
      expect(query.mock.calls.some(([sql]) => sql.startsWith("update"))).toBe(
        false,
      );
    },
  );
});
