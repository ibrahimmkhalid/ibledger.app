import { NextRequest, NextResponse } from "next/server";
import { and, asc, count, desc, eq, inArray, isNull } from "drizzle-orm";

import { db } from "@/db";
import { funds, transactions, wallets } from "@/db/schema";
import {
  parseIncomeShareRows,
  parseRequestJsonObject,
} from "@/app/api/json-body";
import { BadRequestError, parseIntegerParam } from "@/app/api/query-params";
import {
  parseCreateTransactionLines,
  parseOccurredAt,
} from "@/app/api/transactions/validation";
import { buildEventFilters } from "@/app/api/transactions/event-filters";
import { lockUserFunds, readIncomeShares } from "@/db/income-shares";
import { requireUser } from "@/lib/auth";
import {
  rowsEqual,
  sortRows,
  splitIncome,
  totalShare,
} from "@/lib/income-shares";

export async function GET(request: NextRequest) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const page = parseIntegerParam(searchParams, "page", 0);

    if (page < 0) {
      return NextResponse.json({ error: "Invalid page" }, { status: 400 });
    }

    const { user, response } = await requireUser();
    if (!user) return response;

    const allowedPageSizes = [20, 50, 100];
    const pageSize = parseIntegerParam(searchParams, "pageSize", 20);

    if (!allowedPageSizes.includes(pageSize)) {
      return NextResponse.json({ error: "Invalid pageSize" }, { status: 400 });
    }

    const filters = buildEventFilters(searchParams, user.id);

    const [countRows, events] = await Promise.all([
      db.select({ value: count() }).from(transactions).where(filters),
      db
        .select({
          id: transactions.id,
          occurredAt: transactions.occurredAt,
          description: transactions.description,
          amount: transactions.amount,
          isPosting: transactions.isPosting,
          isPending: transactions.isPending,
          incomePull: transactions.incomePull,
          walletId: transactions.walletId,
          walletName: wallets.name,
          fundId: transactions.fundId,
          fundName: funds.name,
        })
        .from(transactions)
        .leftJoin(wallets, eq(wallets.id, transactions.walletId))
        .leftJoin(funds, eq(funds.id, transactions.fundId))
        .where(filters)
        .orderBy(desc(transactions.occurredAt), desc(transactions.id))
        .offset(page * pageSize)
        .limit(pageSize),
    ]);
    const countRow = countRows[0];

    const totalCount = Number(countRow?.value ?? 0);
    const totalPages = totalCount === 0 ? 0 : Math.ceil(totalCount / pageSize);

    if (totalPages > 0 && page >= totalPages) {
      return NextResponse.json({ error: "Invalid page" }, { status: 400 });
    }

    const parentEventIds = events.filter((e) => !e.isPosting).map((e) => e.id);

    const children =
      parentEventIds.length === 0
        ? []
        : await db
            .select({
              id: transactions.id,
              parentId: transactions.parentId,
              occurredAt: transactions.occurredAt,
              description: transactions.description,
              isPending: transactions.isPending,
              amount: transactions.amount,
              incomePull: transactions.incomePull,
              walletId: transactions.walletId,
              walletName: wallets.name,
              fundId: transactions.fundId,
              fundName: funds.name,
            })
            .from(transactions)
            .leftJoin(wallets, eq(wallets.id, transactions.walletId))
            .leftJoin(funds, eq(funds.id, transactions.fundId))
            .where(
              and(
                eq(transactions.userId, user.id),
                eq(transactions.isPosting, true),
                inArray(transactions.parentId, parentEventIds),
                isNull(transactions.deletedAt),
              ),
            )
            .orderBy(asc(transactions.id));

    const childrenByParentId = new Map<number, typeof children>();
    for (const child of children) {
      const pid = child.parentId;
      if (!pid) {
        continue;
      }
      const list = childrenByParentId.get(pid) ?? [];
      list.push(child);
      childrenByParentId.set(pid, list);
    }

    const eventsWithChildren = events.map((event) => ({
      ...event,
      children: childrenByParentId.get(event.id) ?? [],
    }));

    return NextResponse.json({
      events: eventsWithChildren,
      currentPage: page,
      nextPage: page + 1 < totalPages ? page + 1 : -1,
      prevPage: page > 0 ? page - 1 : -1,
      totalCount,
      totalPages,
      pageSize,
    });
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    console.error("API: Error fetching transactions", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user, response } = await requireUser();
    if (!user) return response;

    const body = await parseRequestJsonObject(request);

    const occurredAt = parseOccurredAt(body.occurredAt);
    const description = body.description ? String(body.description) : null;
    const eventIsPending =
      body.isPending === undefined ? true : Boolean(body.isPending);

    const type = body.type ? String(body.type) : "expense";

    if (type === "income") {
      const amount = Number(body.amount);

      if (!amount || Number.isNaN(amount) || amount <= 0) {
        return NextResponse.json(
          { error: "Income amount must be > 0" },
          { status: 400 },
        );
      }
      // The split the caller previewed; any other split is refused.
      const previewed = sortRows(parseIncomeShareRows(body.shares, "shares"));

      const eventId = await db.transaction(async (tx) => {
        // Under the lock, no row can point at an entry deleted mid-request.
        await lockUserFunds(tx, user.id);
        const rows = await readIncomeShares(tx, user.id);

        if (rows.length === 0) {
          throw new BadRequestError(
            "Set your income shares on the Setup page first.",
          );
        }
        if (!rowsEqual(previewed, rows)) {
          throw new BadRequestError(
            "Income shares changed. Check the split and save again.",
            "shares",
          );
        }
        if (totalShare(rows) !== 100) {
          throw new Error("Income shares don't add up to 100%");
        }

        const parent = await tx
          .insert(transactions)
          .values({
            userId: user.id,
            parentId: null,
            occurredAt,
            description,
            isPosting: false,
            isPending: eventIsPending,
            incomePull: null,
            fundId: null,
            walletId: null,
            amount: 0,
          })
          .returning()
          .then((res) => res[0]);

        if (!parent) {
          throw new Error("Failed to create event");
        }

        const amounts = splitIncome(
          amount,
          rows.map((row) => row.share),
        );

        await tx.insert(transactions).values(
          rows.map((row, i) => ({
            userId: user.id,
            parentId: parent.id,
            occurredAt,
            description: null,
            isPosting: true,
            isPending: eventIsPending,
            incomePull: row.share,
            walletId: row.walletId,
            fundId: row.fundId,
            amount: amounts[i],
          })),
        );

        return parent.id;
      });

      return NextResponse.json({ eventId });
    }

    const lines = parseCreateTransactionLines(body.lines, eventIsPending);
    if (!lines || lines.length === 0) {
      return NextResponse.json({ error: "Missing lines" }, { status: 400 });
    }

    const neededWalletIds = Array.from(
      new Set(lines.map((l) => l.walletId).filter((id): id is number => !!id)),
    );
    const neededFundIds = Array.from(
      new Set(lines.map((l) => l.fundId).filter((id): id is number => !!id)),
    );

    const [ownedWallets, fundRows] = await Promise.all([
      neededWalletIds.length === 0
        ? Promise.resolve([])
        : db
            .select({ id: wallets.id })
            .from(wallets)
            .where(
              and(
                eq(wallets.userId, user.id),
                inArray(wallets.id, neededWalletIds),
                isNull(wallets.deletedAt),
              ),
            ),
      neededFundIds.length === 0
        ? Promise.resolve([])
        : db
            .select({ id: funds.id })
            .from(funds)
            .where(
              and(
                eq(funds.userId, user.id),
                inArray(funds.id, neededFundIds),
                isNull(funds.deletedAt),
              ),
            ),
    ]);

    if (neededWalletIds.length > 0) {
      if (ownedWallets.length !== neededWalletIds.length) {
        return NextResponse.json(
          { error: "One or more wallets not found" },
          { status: 400 },
        );
      }
    }

    if (fundRows.length !== neededFundIds.length) {
      return NextResponse.json(
        { error: "One or more funds not found" },
        { status: 400 },
      );
    }

    // If this is a single-line event, store it as a posting-only event
    // (no child rows) to reduce inserts.
    if (lines.length === 1) {
      const line = lines[0];
      const posting = await db
        .insert(transactions)
        .values({
          userId: user.id,
          parentId: null,
          occurredAt,
          description,
          isPosting: true,
          isPending: line.isPending,
          incomePull: null,
          walletId: line.walletId ?? null,
          fundId: line.fundId ?? null,
          amount: line.amount,
        })
        .returning()
        .then((res) => res[0]);

      if (!posting) {
        return NextResponse.json(
          { error: "Failed to create event" },
          { status: 500 },
        );
      }

      return NextResponse.json({ eventId: posting.id });
    }

    const eventId = await db.transaction(async (tx) => {
      const parent = await tx
        .insert(transactions)
        .values({
          userId: user.id,
          parentId: null,
          occurredAt,
          description,
          isPosting: false,
          isPending: eventIsPending,
          incomePull: null,
          fundId: null,
          walletId: null,
          amount: 0,
        })
        .returning()
        .then((res) => res[0]);

      if (!parent) {
        throw new Error("Failed to create event");
      }

      await tx.insert(transactions).values(
        lines.map((line) => ({
          userId: user.id,
          parentId: parent.id,
          occurredAt,
          description: line.description ?? null,
          isPosting: true,
          isPending: line.isPending,
          incomePull: null,
          walletId: line.walletId ?? null,
          fundId: line.fundId ?? null,
          amount: line.amount,
        })),
      );

      return parent.id;
    });

    return NextResponse.json({ eventId });
  } catch (error) {
    if (error instanceof BadRequestError) {
      return NextResponse.json(
        { error: error.message, field: error.field },
        { status: 400 },
      );
    }

    const message =
      error instanceof Error ? error.message : "Internal Server Error";
    if (
      message.startsWith("Invalid") ||
      message.includes("Line must") ||
      message.includes("Fund not found")
    ) {
      return NextResponse.json({ error: message }, { status: 400 });
    }

    console.error("API: Error creating transaction", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}
