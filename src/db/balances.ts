import { and, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";

import type { Tx } from "@/db/income-shares";
import { funds, transactions, wallets } from "@/db/schema";
import { holdsMoney } from "@/lib/money";

// The ledger's definition of "how much money is here", in one place. Callers
// add their own .as(alias) and still have to select or join transactions.

// Cleared balance: pending postings excluded.
export function clearedBalanceSql() {
  return sql<number>`COALESCE(SUM(CASE WHEN ${transactions.isPending} = false THEN ${transactions.amount} ELSE 0 END), 0)`;
}

// Balance including pending postings.
export function pendingBalanceSql() {
  return sql<number>`COALESCE(SUM(${transactions.amount}), 0)`;
}

type LineEntries = { walletId: number | null; fundId: number | null };

function uniqueIds(ids: (number | null)[]) {
  return Array.from(new Set(ids.filter((id): id is number => id !== null)));
}

/** True when a deleted wallet or fund these lines use holds money, cleared or with pending. */
export async function deletedEntryHoldsMoney(
  tx: Tx,
  userId: number,
  lines: LineEntries[],
) {
  const walletIds = uniqueIds(lines.map((l) => l.walletId));
  const fundIds = uniqueIds(lines.map((l) => l.fundId));
  const postings = and(
    eq(transactions.userId, userId),
    eq(transactions.isPosting, true),
    isNull(transactions.deletedAt),
  );
  const figures = {
    cleared: clearedBalanceSql().as("cleared"),
    withPending: pendingBalanceSql().as("withPending"),
  };

  const walletRows =
    walletIds.length === 0
      ? []
      : await tx
          .select(figures)
          .from(transactions)
          .innerJoin(wallets, eq(wallets.id, transactions.walletId))
          .where(
            and(
              postings,
              inArray(wallets.id, walletIds),
              isNotNull(wallets.deletedAt),
            ),
          )
          .groupBy(wallets.id);
  const fundRows =
    fundIds.length === 0
      ? []
      : await tx
          .select(figures)
          .from(transactions)
          .innerJoin(funds, eq(funds.id, transactions.fundId))
          .where(
            and(
              postings,
              inArray(funds.id, fundIds),
              isNotNull(funds.deletedAt),
            ),
          )
          .groupBy(funds.id);

  return [...walletRows, ...fundRows].some(
    (row) =>
      holdsMoney(Number(row.cleared)) || holdsMoney(Number(row.withPending)),
  );
}
