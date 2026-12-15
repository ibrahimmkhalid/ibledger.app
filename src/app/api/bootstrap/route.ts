import { NextResponse } from "next/server";
import { and, asc, eq, isNull, or } from "drizzle-orm";

import { db } from "@/db";
import { funds, incomeShares, transactions, users, wallets } from "@/db/schema";
import { lockUserFunds } from "@/db/income-shares";
import { EMAIL_TAKEN_ERROR, currentUser } from "@/lib/auth";

export async function POST() {
  try {
    const authUser = await currentUser();
    if (!authUser) {
      return NextResponse.json(
        { error: "You're signed out. Sign in again." },
        { status: 401 },
      );
    }

    const clerkId = authUser.id as string | undefined;
    const email = authUser.emailAddresses?.[0]?.emailAddress as
      | string
      | undefined;

    if (!clerkId) {
      return NextResponse.json({ error: "Missing clerk id" }, { status: 400 });
    }

    if (!email) {
      return NextResponse.json({ error: "Missing email" }, { status: 400 });
    }

    const usernameCandidate =
      (authUser.username as string | undefined) ??
      (authUser.fullName as string | undefined)
        ?.replaceAll(" ", "_")
        .toLowerCase() ??
      email;

    const existingRows = await db
      .select()
      .from(users)
      .where(or(eq(users.clerkId, clerkId), eq(users.email, email)))
      .limit(2);

    const existingByClerkId = existingRows.find(
      (row) => row.clerkId === clerkId,
    );
    const existingByEmail = existingRows.find((row) => row.email === email);

    // An email-matched row bound to another Clerk ID belongs to someone else, so
    // claiming it would lock them out and rebinding would collide on email.
    if (
      existingByClerkId?.deletedAt ||
      existingByEmail?.deletedAt ||
      (!existingByClerkId && existingByEmail?.clerkId) ||
      (existingByClerkId &&
        existingByEmail &&
        existingByEmail.id !== existingByClerkId.id)
    ) {
      return NextResponse.json({ error: EMAIL_TAKEN_ERROR }, { status: 409 });
    }

    const existing = existingByClerkId ?? existingByEmail;

    const existingNeedsUpdate =
      existing &&
      (existing.clerkId !== clerkId ||
        existing.email !== email ||
        !existing.username);

    let dbUser = existing;
    let isNewUser = false;
    if (!existing) {
      [dbUser] = await db
        .insert(users)
        .values({ clerkId, email, username: usernameCandidate })
        .onConflictDoNothing()
        .returning();
      isNewUser = Boolean(dbUser);
    } else if (existingNeedsUpdate) {
      [dbUser] = await db
        .update(users)
        .set({
          clerkId,
          email,
          username: existing.username ?? usernameCandidate,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(users.id, existing.id),
            isNull(users.deletedAt),
            or(isNull(users.clerkId), eq(users.clerkId, clerkId)),
          ),
        )
        .returning();
    }

    if (!dbUser) {
      // A concurrent first load may have created the same user.
      [dbUser] = await db
        .select()
        .from(users)
        .where(
          and(
            eq(users.clerkId, clerkId),
            eq(users.email, email),
            isNull(users.deletedAt),
          ),
        )
        .limit(1);
      if (!dbUser) {
        return NextResponse.json({ error: EMAIL_TAKEN_ERROR }, { status: 409 });
      }
    }

    if (dbUser.onboarded) {
      return NextResponse.json({
        user: dbUser,
        funds: {},
        onboarding: {
          required: false,
        },
        isNewUser: false,
      });
    }

    const hasTransactions = await db
      .select({ id: transactions.id })
      .from(transactions)
      .where(
        and(eq(transactions.userId, dbUser.id), isNull(transactions.deletedAt)),
      )
      .limit(1)
      .then((res) => res[0]);

    if (hasTransactions) {
      await db
        .update(users)
        .set({ onboarded: true })
        .where(and(eq(users.id, dbUser.id)));
      return NextResponse.json({
        user: dbUser,
        funds: {},
        onboarding: {
          required: false,
        },
        isNewUser: false,
      });
    }

    // Under the lock, two first loads can't each create the defaults.
    const savingsFundId = await db.transaction(async (tx) => {
      await lockUserFunds(tx, dbUser.id);

      let savingsFund = await tx
        .select({ id: funds.id })
        .from(funds)
        .where(
          and(
            eq(funds.userId, dbUser.id),
            eq(funds.isSavings, true),
            isNull(funds.deletedAt),
          ),
        )
        .limit(1)
        .then((res) => res[0]);

      if (!savingsFund) {
        savingsFund = await tx
          .insert(funds)
          .values({
            userId: dbUser.id,
            name: "Savings",
            isSavings: true,
          })
          .returning({ id: funds.id })
          .then((res) => res[0]);
      }

      let firstWallet = await tx
        .select({ id: wallets.id })
        .from(wallets)
        .where(and(eq(wallets.userId, dbUser.id), isNull(wallets.deletedAt)))
        .orderBy(asc(wallets.id))
        .limit(1)
        .then((res) => res[0]);

      if (!firstWallet) {
        firstWallet = await tx
          .insert(wallets)
          .values({
            userId: dbUser.id,
            name: "Bank",
          })
          .returning({ id: wallets.id })
          .then((res) => res[0]);
      }

      // Keyed on having no rows, so users created before the table get one too.
      const hasIncomeShares = await tx
        .select({ fundId: incomeShares.fundId })
        .from(incomeShares)
        .where(eq(incomeShares.userId, dbUser.id))
        .limit(1)
        .then((res) => res[0]);

      if (!hasIncomeShares) {
        await tx
          .insert(incomeShares)
          .values({
            userId: dbUser.id,
            fundId: savingsFund.id,
            walletId: firstWallet.id,
            share: 100,
          })
          .onConflictDoNothing();
      }

      return savingsFund.id;
    });

    return NextResponse.json({
      user: dbUser,
      funds: { savingsFundId },
      onboarding: {
        required: true,
        redirectTo: "/tracker/onboarding",
      },
      isNewUser,
    });
  } catch (error) {
    console.error("API: Error bootstrapping user", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}
