import { NextRequest, NextResponse } from "next/server";
import { and, eq, inArray, isNull } from "drizzle-orm";

import { db } from "@/db";
import { transactions } from "@/db/schema";
import { parseIdArray, parseRequestJsonObject } from "@/app/api/json-body";
import { BadRequestError } from "@/app/api/query-params";
import { requireUser } from "@/lib/auth";

/** Undoes a clear: marks the rows it returned pending again. */
export async function POST(request: NextRequest) {
  try {
    const { user, response } = await requireUser();
    if (!user) return response;

    const data = await parseRequestJsonObject(request);
    const ids = parseIdArray(data.ids, "ids");
    if (ids.length === 0) return NextResponse.json({ restored: 0 });

    const restored = await db
      .update(transactions)
      .set({ isPending: true, updatedAt: new Date() })
      .where(
        and(
          eq(transactions.userId, user.id),
          isNull(transactions.deletedAt),
          inArray(transactions.id, ids),
        ),
      )
      .returning({ parentId: transactions.parentId });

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
