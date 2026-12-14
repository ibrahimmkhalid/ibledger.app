import { NextRequest, NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";

import { db } from "@/db";
import { funds, incomeShares, transactions } from "@/db/schema";
import { lockUserFunds } from "@/db/income-shares";
import {
  parseOptionalName,
  parseRequiredId,
  parseRequiredName,
  parseRequestJsonObject,
} from "@/app/api/json-body";
import { BadRequestError } from "@/app/api/query-params";
import { clearedBalanceSql, pendingBalanceSql } from "@/db/balances";
import { requireUser } from "@/lib/auth";
import { applySavingsDeficitClamp } from "@/lib/fund-balances";
import { FUND_DISPLAY_ORDER } from "@/lib/fund-order";
import { STILL_GETS_INCOME_REASON } from "@/lib/income-shares";
import { HOLDS_MONEY_REASON, holdsMoney } from "@/lib/money";

export async function GET(request: NextRequest) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const includeSummary = searchParams.get("summary") !== "false";

    const { user, response } = await requireUser();
    if (!user) return response;

    if (!includeSummary) {
      const userFunds = await db
        .select({
          id: funds.id,
          name: funds.name,
          isSavings: funds.isSavings,
          createdAt: funds.createdAt,
          updatedAt: funds.updatedAt,
        })
        .from(funds)
        .where(and(eq(funds.userId, user.id), isNull(funds.deletedAt)))
        .orderBy(...FUND_DISPLAY_ORDER);

      return NextResponse.json({ funds: userFunds });
    }

    const userFundsRaw = await db
      .select({
        id: funds.id,
        name: funds.name,
        isSavings: funds.isSavings,
        createdAt: funds.createdAt,
        updatedAt: funds.updatedAt,
        balance: clearedBalanceSql().as("balance"),
        balanceWithPending: pendingBalanceSql().as("balanceWithPending"),
      })
      .from(funds)
      .leftJoin(
        transactions,
        and(
          eq(transactions.userId, user.id),
          eq(transactions.fundId, funds.id),
          eq(transactions.isPosting, true),
          isNull(transactions.deletedAt),
        ),
      )
      .where(and(eq(funds.userId, user.id), isNull(funds.deletedAt)))
      .groupBy(
        funds.id,
        funds.name,
        funds.isSavings,
        funds.createdAt,
        funds.updatedAt,
      )
      .orderBy(...FUND_DISPLAY_ORDER);

    return NextResponse.json({
      funds: applySavingsDeficitClamp(userFundsRaw),
    });
  } catch (error) {
    console.error("API: Error fetching funds", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user, response } = await requireUser();
    if (!user) return response;

    const data = await parseRequestJsonObject(request);
    const name = parseRequiredName(data.name, "name");

    const newFund = await db
      .insert(funds)
      .values({ userId: user.id, name, isSavings: false })
      .returning()
      .then((res) => res[0]);

    return NextResponse.json({ fund: newFund });
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json(
        { error: error.message, field: error.field },
        { status: 400 },
      );
    }

    console.error("API: Error creating fund", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const { user, response } = await requireUser();
    if (!user) return response;

    const data = await parseRequestJsonObject(request);
    const fundId = parseRequiredId(data.id, "fund id");
    const name = parseOptionalName(data.name, "name");

    const updatedFund = await db
      .update(funds)
      .set({
        ...(name ? { name } : {}),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(funds.id, fundId),
          eq(funds.userId, user.id),
          isNull(funds.deletedAt),
        ),
      )
      .returning()
      .then((res) => res[0]);

    if (!updatedFund) {
      return NextResponse.json({ error: "Fund not found" }, { status: 404 });
    }

    return NextResponse.json({ fund: updatedFund });
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json(
        { error: error.message, field: error.field },
        { status: 400 },
      );
    }

    console.error("API: Error updating fund", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { user, response } = await requireUser();
    if (!user) return response;

    const data = await parseRequestJsonObject(request);
    const fundId = parseRequiredId(data.id, "fund id");

    const deletedFund = await db.transaction(async (tx) => {
      await lockUserFunds(tx, user.id);

      const selectedFund = await tx
        .select({ id: funds.id, isSavings: funds.isSavings })
        .from(funds)
        .where(
          and(
            eq(funds.id, fundId),
            eq(funds.userId, user.id),
            isNull(funds.deletedAt),
          ),
        )
        .limit(1)
        .then((res) => res[0]);

      if (!selectedFund) return null;

      if (selectedFund.isSavings) {
        throw new BadRequestError("Cannot delete savings fund");
      }

      const fundBalanceRow = await tx
        .select({
          balance: clearedBalanceSql().as("balance"),
          balanceWithPending: pendingBalanceSql().as("balanceWithPending"),
        })
        .from(transactions)
        .where(
          and(
            eq(transactions.userId, user.id),
            eq(transactions.fundId, fundId),
            eq(transactions.isPosting, true),
            isNull(transactions.deletedAt),
          ),
        )
        .then((res) => res[0]);

      // Both figures, because they can cancel out: $100 against a pending
      // -$100 expense nets to zero while the fund still holds $100.
      if (
        holdsMoney(Number(fundBalanceRow?.balance ?? 0)) ||
        holdsMoney(Number(fundBalanceRow?.balanceWithPending ?? 0))
      ) {
        throw new BadRequestError(HOLDS_MONEY_REASON);
      }

      const incomeRow = await tx
        .select({ fundId: incomeShares.fundId })
        .from(incomeShares)
        .where(
          and(
            eq(incomeShares.userId, user.id),
            eq(incomeShares.fundId, fundId),
          ),
        )
        .limit(1)
        .then((res) => res[0]);

      if (incomeRow) throw new BadRequestError(STILL_GETS_INCOME_REASON);

      return tx
        .update(funds)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(
          and(
            eq(funds.id, fundId),
            eq(funds.userId, user.id),
            isNull(funds.deletedAt),
          ),
        )
        .returning()
        .then((res) => res[0] ?? null);
    });

    if (!deletedFund) {
      return NextResponse.json({ error: "Fund not found" }, { status: 404 });
    }

    return NextResponse.json({ fund: deletedFund });
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json(
        { error: error.message, field: error.field },
        { status: 400 },
      );
    }

    console.error("API: Error deleting fund", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
