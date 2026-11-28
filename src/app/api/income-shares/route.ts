import { NextRequest, NextResponse } from "next/server";
import { and, eq, inArray, isNull } from "drizzle-orm";

import { db } from "@/db";
import { funds, incomeShares, wallets } from "@/db/schema";
import { lockUserFunds, readIncomeShares } from "@/db/income-shares";
import {
  parseObjectArray,
  parseRequiredId,
  parseRequestJsonObject,
} from "@/app/api/json-body";
import { BadRequestError } from "@/app/api/query-params";
import { requireUser } from "@/lib/auth";
import { incomeSharesError, type IncomeShareRow } from "@/lib/income-shares";

export async function GET() {
  try {
    const { user, response } = await requireUser();
    if (!user) return response;

    return NextResponse.json({ rows: await readIncomeShares(db, user.id) });
  } catch (error) {
    console.error("API: Error fetching income shares", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

/** Replaces all of the user's income shares. */
export async function PUT(request: NextRequest) {
  try {
    const { user, response } = await requireUser();
    if (!user) return response;

    const data = await parseRequestJsonObject(request);
    const rows: IncomeShareRow[] = parseObjectArray(data.rows, "rows").map(
      (entry) => ({
        fundId: parseRequiredId(entry.fundId, "fund id in rows"),
        walletId: parseRequiredId(entry.walletId, "wallet id in rows"),
        share: typeof entry.share === "number" ? entry.share : NaN,
      }),
    );

    const invalid = incomeSharesError(rows);
    if (invalid) {
      return NextResponse.json({ error: invalid }, { status: 400 });
    }

    const fundIds = Array.from(new Set(rows.map((row) => row.fundId)));
    const walletIds = Array.from(new Set(rows.map((row) => row.walletId)));

    const saved = await db.transaction(async (tx) => {
      await lockUserFunds(tx, user.id);

      const liveFunds = await tx
        .select({ id: funds.id })
        .from(funds)
        .where(
          and(
            eq(funds.userId, user.id),
            inArray(funds.id, fundIds),
            isNull(funds.deletedAt),
          ),
        );
      if (liveFunds.length !== fundIds.length) {
        throw new BadRequestError("One or more funds not found");
      }

      const liveWallets = await tx
        .select({ id: wallets.id })
        .from(wallets)
        .where(
          and(
            eq(wallets.userId, user.id),
            inArray(wallets.id, walletIds),
            isNull(wallets.deletedAt),
          ),
        );
      if (liveWallets.length !== walletIds.length) {
        throw new BadRequestError("One or more wallets not found");
      }

      await tx.delete(incomeShares).where(eq(incomeShares.userId, user.id));
      await tx
        .insert(incomeShares)
        .values(rows.map((row) => ({ userId: user.id, ...row })));

      return readIncomeShares(tx, user.id);
    });

    return NextResponse.json({ rows: saved });
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    console.error("API: Error saving income shares", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
