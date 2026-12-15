import { NextRequest, NextResponse } from "next/server";
import { and, eq, inArray, isNull } from "drizzle-orm";

import { db } from "@/db";
import { transactions } from "@/db/schema";
import { parseIdArray, parseRequestJsonObject } from "@/app/api/json-body";
import { BadRequestError } from "@/app/api/query-params";
import { deletedEntryHoldsMoney } from "@/db/balances";
import { lockUserFunds } from "@/db/income-shares";
import { requireUser } from "@/lib/auth";
import { LEAVES_DELETED_ENTRY_HOLDING_MONEY } from "@/lib/money";

/** Undoes a clear: marks the rows it returned pending again. */
export async function POST(request: NextRequest) {
  try {
    const { user, response } = await requireUser();
    if (!user) return response;

    const data = await parseRequestJsonObject(request);
    const ids = parseIdArray(data.ids, "ids");
    if (ids.length === 0) return NextResponse.json({ restored: 0 });

    const restored = await db.transaction(async (tx) => {
      await lockUserFunds(tx, user.id);
      const rows = await tx
        .update(transactions)
        .set({ isPending: true, updatedAt: new Date() })
        .where(
          and(
            eq(transactions.userId, user.id),
            isNull(transactions.deletedAt),
            inArray(transactions.id, ids),
          ),
        )
        .returning({
          parentId: transactions.parentId,
          walletId: transactions.walletId,
          fundId: transactions.fundId,
        });

      if (await deletedEntryHoldsMoney(tx, user.id, rows)) {
        throw new BadRequestError(LEAVES_DELETED_ENTRY_HOLDING_MONEY);
      }
      return rows;
    });

    return NextResponse.json({
      restored: restored.filter((row) => row.parentId === null).length,
    });
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    console.error("API: Error restoring pending transactions", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}
