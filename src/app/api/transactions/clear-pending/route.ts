import { NextRequest, NextResponse } from "next/server";
import { and, eq, inArray, isNull, or } from "drizzle-orm";

import { db } from "@/db";
import { transactions } from "@/db/schema";
import { BadRequestError, parseIntegerParam } from "@/app/api/query-params";
import { buildEventFilterConditions } from "@/app/api/transactions/event-filters";
import { deletedEntryHoldsMoney } from "@/db/balances";
import { lockUserFunds } from "@/db/income-shares";
import { requireUser } from "@/lib/auth";
import { LEAVES_DELETED_ENTRY_HOLDING_MONEY } from "@/lib/money";

/**
 * Settles pending transactions, filtered by the same query params as
 * GET /api/transactions. No params clears the whole ledger. Responds with
 * `{ cleared, ids }`: the number of events settled, and every row it touched
 * so POST /api/transactions/mark-pending can undo it.
 */
export async function POST(request: NextRequest) {
  try {
    const { user, response } = await requireUser();
    if (!user) return response;

    const searchParams = new URL(request.url).searchParams;

    const expectedCount = searchParams.has("expectedCount")
      ? parseIntegerParam(searchParams, "expectedCount", -1)
      : null;
    const conditions = buildEventFilterConditions(searchParams, user.id);
    // Whatever the caller filtered on, only pending rows are candidates.
    conditions.push(eq(transactions.isPending, true));

    // A subquery rather than a bound id list: an unfiltered clear would bind
    // two parameters per event against PostgreSQL's cap of 65,535. Built fresh
    // per use so the two calls cannot share a builder.
    const matchingEvents = () =>
      db
        .select({ id: transactions.id })
        .from(transactions)
        .where(and(...conditions));

    // An event's postings carry their own pending flag, so settling the event
    // has to settle its children too or the balances never move.
    const result = await db.transaction(async (tx) => {
      await lockUserFunds(tx, user.id);
      const rows = await tx
        .update(transactions)
        .set({ isPending: false, updatedAt: new Date() })
        .where(
          and(
            eq(transactions.userId, user.id),
            eq(transactions.isPending, true),
            isNull(transactions.deletedAt),
            or(
              inArray(transactions.id, matchingEvents()),
              inArray(transactions.parentId, matchingEvents()),
            ),
          ),
        )
        .returning({
          id: transactions.id,
          parentId: transactions.parentId,
          walletId: transactions.walletId,
          fundId: transactions.fundId,
        });

      const cleared = rows.filter((row) => row.parentId === null).length;
      if (expectedCount !== null && cleared !== expectedCount) {
        throw new BadRequestError(
          "Pending count changed. Refresh and try again.",
        );
      }
      if (await deletedEntryHoldsMoney(tx, user.id, rows)) {
        throw new BadRequestError(LEAVES_DELETED_ENTRY_HOLDING_MONEY);
      }
      return { cleared, ids: rows.map((row) => row.id) };
    });

    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    console.error("API: Error clearing pending transactions", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}
