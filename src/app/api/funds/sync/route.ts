import { NextRequest, NextResponse } from "next/server";
import { and, eq, inArray, isNull } from "drizzle-orm";

import { db } from "@/db";
import { funds, incomeShares, transactions } from "@/db/schema";
import { lockUserFunds } from "@/db/income-shares";
import {
  parseIdArray,
  parseNullableId,
  parseObjectArray,
  parseRequestJsonObject,
} from "@/app/api/json-body";
import { BadRequestError } from "@/app/api/query-params";
import { pendingBalanceSql } from "@/db/balances";
import { requireUser } from "@/lib/auth";
import { STILL_GETS_INCOME_REASON } from "@/lib/income-shares";
import { holdsMoney } from "@/lib/money";

type FundSyncInput = {
  id: number | null;
  name: string;
};

type FundUpdateInput = FundSyncInput & { id: number };

/** Creates, updates, and soft-deletes funds in one transaction. */
export async function PUT(request: NextRequest) {
  try {
    const { user, response } = await requireUser();
    if (!user) return response;

    const data = await parseRequestJsonObject(request);

    const fundInputs: FundSyncInput[] = parseObjectArray(
      data.funds,
      "funds",
    ).map((entry) => ({
      id: parseNullableId(entry.id, "fund id in funds"),
      name: typeof entry.name === "string" ? entry.name : "",
    }));

    const deletedIds = parseIdArray(data.deletedIds, "fund id in deletedIds");

    for (const f of fundInputs) {
      if (!f.name.trim()) {
        return NextResponse.json(
          { error: "All funds must have a name" },
          { status: 400 },
        );
      }
    }

    const updateInputs = fundInputs.filter(
      (fund): fund is FundUpdateInput => fund.id !== null,
    );
    const createInputs = fundInputs.filter((fund) => fund.id === null);
    const deletedFundIds = Array.from(new Set(deletedIds));
    const deletedFundIdSet = new Set(deletedFundIds);
    const overlappingFundId = updateInputs
      .map((fund) => fund.id)
      .find((id) => deletedFundIdSet.has(id));

    if (overlappingFundId !== undefined) {
      return NextResponse.json(
        { error: `Fund ${overlappingFundId} cannot be updated and deleted` },
        { status: 400 },
      );
    }

    await db.transaction(async (tx) => {
      // Serialise fund writes per user; the lock releases on commit or
      // rollback. See FUND_LOCK_NAMESPACE for why.
      await lockUserFunds(tx, user.id);

      const now = new Date();

      const activeFunds = await tx
        .select({
          id: funds.id,
          name: funds.name,
          isSavings: funds.isSavings,
        })
        .from(funds)
        .where(and(eq(funds.userId, user.id), isNull(funds.deletedAt)));

      const existingById = new Map(activeFunds.map((fund) => [fund.id, fund]));

      for (const id of deletedFundIds) {
        const target = existingById.get(id);
        if (!target) throw new Error(`Fund ${id} not found`);
        if (target.isSavings) throw new Error("Cannot delete savings fund");
      }

      for (const fund of updateInputs) {
        if (!existingById.has(fund.id)) {
          throw new Error(`Fund ${fund.id} not found`);
        }
      }

      // Verify zero balance for all deletions in one grouped read.
      const balanceRows =
        deletedFundIds.length === 0
          ? []
          : await tx
              .select({
                fundId: transactions.fundId,
                bal: pendingBalanceSql().as("bal"),
              })
              .from(transactions)
              .where(
                and(
                  eq(transactions.userId, user.id),
                  inArray(transactions.fundId, deletedFundIds),
                  eq(transactions.isPosting, true),
                  isNull(transactions.deletedAt),
                ),
              )
              .groupBy(transactions.fundId);

      const balanceByFundId = new Map<number, number>();
      for (const row of balanceRows) {
        if (row.fundId !== null) {
          balanceByFundId.set(row.fundId, Number(row.bal ?? 0));
        }
      }

      for (const id of deletedFundIds) {
        const bal = balanceByFundId.get(id) ?? 0;
        if (holdsMoney(bal)) {
          const name = existingById.get(id)?.name ?? "This fund";
          throw new Error(
            `"${name}" still holds money (including pending). Move it out before deleting.`,
          );
        }
      }

      const incomeRow =
        deletedFundIds.length === 0
          ? undefined
          : await tx
              .select({ fundId: incomeShares.fundId })
              .from(incomeShares)
              .where(
                and(
                  eq(incomeShares.userId, user.id),
                  inArray(incomeShares.fundId, deletedFundIds),
                ),
              )
              .limit(1)
              .then((res) => res[0]);

      if (incomeRow) {
        const name = existingById.get(incomeRow.fundId)?.name ?? "This fund";
        throw new BadRequestError(`${name}: ${STILL_GETS_INCOME_REASON}`);
      }

      if (deletedFundIds.length > 0) {
        await tx
          .update(funds)
          .set({ deletedAt: now, updatedAt: now })
          .where(
            and(
              eq(funds.userId, user.id),
              inArray(funds.id, deletedFundIds),
              isNull(funds.deletedAt),
            ),
          );
      }

      for (const f of updateInputs) {
        const target = existingById.get(f.id);
        if (!target) throw new Error(`Fund ${f.id} not found`);

        await tx
          .update(funds)
          .set({ name: f.name.trim(), updatedAt: now })
          .where(
            and(
              eq(funds.id, f.id),
              eq(funds.userId, user.id),
              isNull(funds.deletedAt),
            ),
          );
      }

      if (createInputs.length > 0) {
        await tx.insert(funds).values(
          createInputs.map((fund) => ({
            userId: user.id,
            name: fund.name.trim(),
            isSavings: false,
          })),
        );
      }
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json(
        { error: error.message, field: error.field },
        { status: 400 },
      );
    }

    // Domain errors thrown inside the transaction still surface as 500s with
    // their raw message.
    const message =
      error instanceof Error ? error.message : "Internal server error";
    console.error("API: Error syncing funds", error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
