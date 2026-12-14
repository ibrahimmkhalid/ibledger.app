import { and, eq, inArray, isNull } from "drizzle-orm";

import { BadRequestError } from "@/app/api/query-params";
import type { Tx } from "@/db/income-shares";
import { funds, wallets } from "@/db/schema";

type Line = { walletId: number | null; fundId: number | null };

/** Check both sides of an edit while holding the user's fund lock. */
export async function assertLiveEntries(tx: Tx, userId: number, lines: Line[]) {
  const walletIds = [
    ...new Set(lines.map((line) => line.walletId).filter((id) => id !== null)),
  ];
  const fundIds = [
    ...new Set(lines.map((line) => line.fundId).filter((id) => id !== null)),
  ];

  const liveWallets = await tx
    .select({ id: wallets.id })
    .from(wallets)
    .where(
      and(
        eq(wallets.userId, userId),
        inArray(wallets.id, walletIds),
        isNull(wallets.deletedAt),
      ),
    );
  if (liveWallets.length !== walletIds.length) {
    throw new BadRequestError("One or more wallets not found");
  }

  const liveFunds = await tx
    .select({ id: funds.id })
    .from(funds)
    .where(
      and(
        eq(funds.userId, userId),
        inArray(funds.id, fundIds),
        isNull(funds.deletedAt),
      ),
    );
  if (liveFunds.length !== fundIds.length) {
    throw new BadRequestError("One or more funds not found");
  }
}
