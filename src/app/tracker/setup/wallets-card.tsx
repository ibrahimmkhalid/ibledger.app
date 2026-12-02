"use client";

import { Swatch } from "@/components/ui/swatch";
import { EntriesCard, type EntryKind } from "@/app/tracker/setup/entries-card";
import { entryColor } from "@/app/tracker/lib/series-colors";
import type { Wallet } from "@/app/tracker/types";
import { STILL_GETS_INCOME_REASON } from "@/lib/income-shares";
import { holdsMoney } from "@/lib/money";

const WALLET: EntryKind = {
  noun: "wallet",
  Noun: "Wallet",
  title: "Wallets",
  endpoint: "/api/wallets",
  placeholder: "e.g. Checking",
};

function deleteReason(
  wallet: Wallet,
  walletCount: number,
  getsIncome: boolean,
): string | null {
  if (walletCount <= 1) return "Your last wallet can't be deleted";
  // Weighed apart so they cannot cancel out: $500 against a pending -$500 bill
  // nets to zero while the wallet still holds $500.
  if (
    holdsMoney(Number(wallet.balance)) ||
    holdsMoney(Number(wallet.balanceWithPending))
  ) {
    return "Still holds money (including pending). Move it to another wallet first.";
  }
  if (getsIncome) return STILL_GETS_INCOME_REASON;
  return null;
}

export function WalletsCard(args: {
  wallets: Wallet[];
  /** Wallets with a row in the saved or draft income shares. */
  incomeWalletIds: Set<number>;
  onReload: () => Promise<boolean>;
}) {
  const { wallets, incomeWalletIds, onReload } = args;
  const ids = wallets.map((w) => w.id);
  return (
    <EntriesCard
      kind={WALLET}
      entries={wallets}
      swatch={(w) => <Swatch color={entryColor(ids, w.id).bg} />}
      deleteReason={(w) =>
        deleteReason(w, wallets.length, incomeWalletIds.has(w.id))
      }
      onReload={onReload}
    />
  );
}
