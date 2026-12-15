import { asc, eq, sql } from "drizzle-orm";

import { db } from "@/db";
import { incomeShares } from "@/db/schema";
import { FUND_LOCK_NAMESPACE } from "@/lib/income-shares";

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Serialises a user's fund, wallet and income share writes until commit. */
export function lockUserFunds(tx: Tx, userId: number) {
  return tx.execute(
    sql`select pg_advisory_xact_lock(${FUND_LOCK_NAMESPACE}, ${userId})`,
  );
}

/** The user's income shares in row order. */
export function readIncomeShares(executor: Pick<Tx, "select">, userId: number) {
  return executor
    .select({
      fundId: incomeShares.fundId,
      walletId: incomeShares.walletId,
      share: incomeShares.share,
    })
    .from(incomeShares)
    .where(eq(incomeShares.userId, userId))
    .orderBy(asc(incomeShares.fundId), asc(incomeShares.walletId));
}
