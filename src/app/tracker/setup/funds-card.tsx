"use client";

import { Swatch } from "@/components/ui/swatch";
import { EntriesCard, type EntryKind } from "@/app/tracker/setup/entries-card";
import { fmtAmount } from "@/app/tracker/lib/format";
import { entryColor } from "@/app/tracker/lib/series-colors";
import type { Fund } from "@/app/tracker/types";
import { STILL_GETS_INCOME_REASON } from "@/lib/income-shares";
import { holdsMoney } from "@/lib/money";

const FUND: EntryKind = {
  noun: "fund",
  Noun: "Fund",
  title: "Funds",
  endpoint: "/api/funds",
  placeholder: "e.g. Groceries",
};

function deleteReason(fund: Fund, getsIncome: boolean): string | null {
  if (fund.isSavings) return "Savings can't be deleted";
  // The shown balance is clamped at $0.00; the guard needs the real one.
  const raw = Number(fund.rawBalanceWithPending ?? fund.balanceWithPending);
  if (holdsMoney(raw) && raw < 0) return `Overspent by ${fmtAmount(-raw)}`;
  if (holdsMoney(raw)) {
    return "Still holds money (including pending). Move it out first.";
  }
  if (getsIncome) return STILL_GETS_INCOME_REASON;
  return null;
}

export function FundsCard(args: {
  funds: Fund[];
  /** Funds with a row in the saved or draft income shares. */
  incomeFundIds: Set<number>;
  onReload: () => Promise<boolean>;
}) {
  const { funds, incomeFundIds, onReload } = args;
  const ids = funds.map((f) => f.id);
  return (
    <EntriesCard
      kind={FUND}
      entries={funds}
      swatch={(f) => (
        <Swatch
          color={entryColor(ids, f.id, f.isSavings).bg}
          hatched={f.isSavings}
        />
      )}
      deleteReason={(f) => deleteReason(f, incomeFundIds.has(f.id))}
      onReload={onReload}
    />
  );
}
