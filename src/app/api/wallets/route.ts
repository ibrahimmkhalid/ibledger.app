import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq, isNull, sql } from "drizzle-orm";

import { db } from "@/db";
import { incomeShares, transactions, wallets } from "@/db/schema";
import { lockUserFunds } from "@/db/income-shares";
import { clearedBalanceSql, pendingBalanceSql } from "@/db/balances";
import {
  parseOptionalName,
  parseRequiredId,
  parseRequiredName,
  parseRequestJsonObject,
} from "@/app/api/json-body";
import { BadRequestError } from "@/app/api/query-params";
import { requireUser } from "@/lib/auth";
import { STILL_GETS_INCOME_REASON } from "@/lib/income-shares";
import { holdsMoney } from "@/lib/money";

export async function GET(request: NextRequest) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const includeSummary = searchParams.get("summary") !== "false";

    const { user, response } = await requireUser();
    if (!user) return response;

    if (!includeSummary) {
      const userWallets = await db
        .select({
          id: wallets.id,
          name: wallets.name,
          createdAt: wallets.createdAt,
          updatedAt: wallets.updatedAt,
        })
        .from(wallets)
        .where(and(eq(wallets.userId, user.id), isNull(wallets.deletedAt)))
        .orderBy(asc(wallets.id));

      return NextResponse.json({ wallets: userWallets });
    }

    const userWallets = await db
      .select({
        id: wallets.id,
        name: wallets.name,
        createdAt: wallets.createdAt,
        updatedAt: wallets.updatedAt,
        balance: clearedBalanceSql().as("balance"),
        balanceWithPending: pendingBalanceSql().as("balanceWithPending"),
      })
      .from(wallets)
      .leftJoin(
        transactions,
        and(
          eq(transactions.userId, user.id),
          eq(transactions.walletId, wallets.id),
          eq(transactions.isPosting, true),
          isNull(transactions.deletedAt),
        ),
      )
      .where(and(eq(wallets.userId, user.id), isNull(wallets.deletedAt)))
      .groupBy(wallets.id, wallets.name, wallets.createdAt, wallets.updatedAt)
      .orderBy(asc(wallets.id));

    return NextResponse.json({ wallets: userWallets });
  } catch (error) {
    console.error("API: Error fetching wallets", error);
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

    const newWallet = await db
      .insert(wallets)
      .values({
        userId: user.id,
        name,
      })
      .returning();

    return NextResponse.json({ wallet: newWallet[0] });
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    console.error("API: Error creating wallet", error);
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
    const walletId = parseRequiredId(data.id, "wallet id");
    const name = parseOptionalName(data.name, "name");

    const updatedWallet = await db
      .update(wallets)
      .set({
        ...(name ? { name } : {}),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(wallets.id, walletId),
          eq(wallets.userId, user.id),
          isNull(wallets.deletedAt),
        ),
      )
      .returning()
      .then((res) => res[0]);

    if (!updatedWallet) {
      return NextResponse.json({ error: "Wallet not found" }, { status: 404 });
    }

    return NextResponse.json({ wallet: updatedWallet });
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    console.error("API: Error updating wallet", error);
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
    const walletId = parseRequiredId(data.id, "wallet id");

    const deletedWallet = await db.transaction(async (tx) => {
      await lockUserFunds(tx, user.id);

      const walletCountRow = await tx
        .select({
          count: sql<number>`COUNT(*)`.as("count"),
        })
        .from(wallets)
        .where(and(eq(wallets.userId, user.id), isNull(wallets.deletedAt)))
        .then((res) => res[0]);

      if (Number(walletCountRow?.count ?? 0) <= 1) {
        throw new BadRequestError("Cannot delete last wallet");
      }

      const selectedWallet = await tx
        .select({ id: wallets.id })
        .from(wallets)
        .where(
          and(
            eq(wallets.id, walletId),
            eq(wallets.userId, user.id),
            isNull(wallets.deletedAt),
          ),
        )
        .limit(1)
        .then((res) => res[0]);

      if (!selectedWallet) return null;

      const walletBalanceRow = await tx
        .select({
          balance: clearedBalanceSql().as("balance"),
          balanceWithPending: pendingBalanceSql().as("balanceWithPending"),
        })
        .from(transactions)
        .where(
          and(
            eq(transactions.userId, user.id),
            eq(transactions.walletId, walletId),
            eq(transactions.isPosting, true),
            isNull(transactions.deletedAt),
          ),
        )
        .then((res) => res[0]);

      // Both figures, because they can cancel out: $500 against a pending -$500
      // bill nets to zero while the wallet still holds $500.
      const cleared = Number(walletBalanceRow?.balance ?? 0);
      const bal = Number(walletBalanceRow?.balanceWithPending ?? 0);
      if (holdsMoney(cleared) || holdsMoney(bal)) {
        throw new BadRequestError(
          "Wallet has a non-zero balance. Move the money to another wallet, then try again.",
        );
      }

      const incomeRow = await tx
        .select({ walletId: incomeShares.walletId })
        .from(incomeShares)
        .where(
          and(
            eq(incomeShares.userId, user.id),
            eq(incomeShares.walletId, walletId),
          ),
        )
        .limit(1)
        .then((res) => res[0]);

      if (incomeRow) throw new BadRequestError(STILL_GETS_INCOME_REASON);

      return tx
        .update(wallets)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(
          and(
            eq(wallets.id, walletId),
            eq(wallets.userId, user.id),
            isNull(wallets.deletedAt),
          ),
        )
        .returning()
        .then((res) => res[0] ?? null);
    });

    if (!deletedWallet) {
      return NextResponse.json({ error: "Wallet not found" }, { status: 404 });
    }

    return NextResponse.json({ wallet: deletedWallet });
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    console.error("API: Error deleting wallet", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
