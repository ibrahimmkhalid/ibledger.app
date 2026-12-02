import { and, asc, count, eq, gte, isNull } from "drizzle-orm";

import { db } from "@/db";
import { funds, transactions, users, wallets } from "@/db/schema";
import {
  ENTRY_DEFAULTS_LOOKBACK_MS,
  ENTRY_DEFAULTS_MAX_AGE_MS,
  pickMostUsed,
  type EntryDefaults,
} from "@/lib/entry-defaults";
import { FUND_DISPLAY_ORDER } from "@/lib/fund-order";

/**
 * The wallet and fund new transactions start on. Cached on users and
 * recomputed when the cache is a month old or names a deleted entry.
 */
export async function getEntryDefaults(userId: number): Promise<EntryDefaults> {
  const [cached, liveWallets, liveFunds] = await Promise.all([
    db
      .select({
        walletId: users.defaultWalletId,
        fundId: users.defaultFundId,
        computedAt: users.defaultsComputedAt,
      })
      .from(users)
      .where(eq(users.id, userId))
      .then((rows) => rows[0]),
    db
      .select({ id: wallets.id })
      .from(wallets)
      .where(and(eq(wallets.userId, userId), isNull(wallets.deletedAt)))
      .orderBy(asc(wallets.id)),
    db
      .select({ id: funds.id })
      .from(funds)
      .where(and(eq(funds.userId, userId), isNull(funds.deletedAt)))
      .orderBy(...FUND_DISPLAY_ORDER),
  ]);
  const walletIds = liveWallets.map((w) => w.id);
  const fundIds = liveFunds.map((f) => f.id);

  const fresh =
    cached?.computedAt &&
    Date.now() - cached.computedAt.getTime() < ENTRY_DEFAULTS_MAX_AGE_MS &&
    cached.walletId !== null &&
    walletIds.includes(cached.walletId) &&
    cached.fundId !== null &&
    fundIds.includes(cached.fundId);
  if (fresh) return { walletId: cached.walletId, fundId: cached.fundId };

  // Single-line entries only: income, moves and splits say little about
  // where everyday spending goes.
  const recent = and(
    eq(transactions.userId, userId),
    eq(transactions.isPosting, true),
    isNull(transactions.parentId),
    isNull(transactions.deletedAt),
    gte(
      transactions.occurredAt,
      new Date(Date.now() - ENTRY_DEFAULTS_LOOKBACK_MS),
    ),
  );
  const [walletCounts, fundCounts] = await Promise.all([
    db
      .select({ id: transactions.walletId, n: count() })
      .from(transactions)
      .where(recent)
      .groupBy(transactions.walletId),
    db
      .select({ id: transactions.fundId, n: count() })
      .from(transactions)
      .where(recent)
      .groupBy(transactions.fundId),
  ]);

  const defaults = {
    walletId: pickMostUsed(walletCounts, walletIds),
    fundId: pickMostUsed(fundCounts, fundIds),
  };
  // Nothing to learn from yet, so ask again next time instead of caching.
  if (walletCounts.length === 0) return defaults;

  await db
    .update(users)
    .set({
      defaultWalletId: defaults.walletId,
      defaultFundId: defaults.fundId,
      defaultsComputedAt: new Date(),
    })
    .where(eq(users.id, userId));
  return defaults;
}
