import { apiJson } from "@/app/tracker/lib/api";
import type { EntryDefaults } from "@/lib/entry-defaults";
import type { IncomeShareRow } from "@/lib/income-shares";

export async function fetchEntryOptions() {
  const [shares, entryDefaults] = await Promise.all([
    apiJson<{ rows: IncomeShareRow[] }>("/api/income-shares").catch(
      () => undefined,
    ),
    apiJson<EntryDefaults>("/api/entry-defaults").catch(() => undefined),
  ]);
  return { incomeShares: shares?.rows, entryDefaults };
}
