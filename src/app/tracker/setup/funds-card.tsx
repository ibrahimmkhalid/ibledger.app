"use client";

import { useState } from "react";

import { toast } from "sonner";
import {
  CheckIcon,
  PlusIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  Trash2Icon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { apiJson } from "@/app/tracker/lib/api";
import { ClearedWithPending } from "@/app/tracker/components/cleared-with-pending";
import { fmtAmount } from "@/app/tracker/lib/format";
import { holdsMoney } from "@/lib/money";
import type { Fund } from "@/app/tracker/types";
import { seriesColorForKey } from "@/app/tracker/lib/series-colors";
import { Swatch } from "@/components/ui/swatch";
import { UnavailableActionButton } from "@/app/tracker/components/unavailable-action-button";
import {
  STILL_GETS_INCOME_REASON,
  type IncomeShareRow,
} from "@/lib/income-shares";

type DraftFund = {
  key: string;
  id?: number;
  name: string;
  isSavings: boolean;
  balance: number;
  balanceWithPending: number;
  rawBalance?: number;
  rawBalanceWithPending?: number;
};

function fundToDraft(f: Fund): DraftFund {
  return {
    key: String(f.id),
    id: f.id,
    name: f.name,
    isSavings: f.isSavings,
    balance: f.balance,
    balanceWithPending: f.balanceWithPending,
    rawBalance: f.rawBalance,
    rawBalanceWithPending: f.rawBalanceWithPending,
  };
}

function canDeleteFund(
  d: DraftFund,
  incomeFundIds: Set<number>,
): { ok: boolean; reason?: string } {
  if (d.isSavings) return { ok: false, reason: "Savings can't be deleted" };
  if (!d.id) return { ok: true };
  const raw = Number(d.rawBalanceWithPending ?? d.balanceWithPending);
  if (holdsMoney(raw) && raw < 0) {
    return { ok: false, reason: `Overspent by ${fmtAmount(-raw)}` };
  }
  if (holdsMoney(raw)) {
    return {
      ok: false,
      reason: "Still holds money (including pending). Move it out first.",
    };
  }
  if (incomeFundIds.has(d.id)) {
    return { ok: false, reason: STILL_GETS_INCOME_REASON };
  }
  return { ok: true };
}

/**
 * Edits are drafted here and committed by Confirm. The card is remounted on
 * every landed reload, so the draft is seeded from props and never resynced.
 */
export function FundsCard(args: {
  serverFunds: Fund[];
  /** Funds with a row in the saved or draft income shares. */
  incomeFundIds: Set<number>;
  draftShares: IncomeShareRow[];
  dirty: boolean;
  onDirtyChange: (dirty: boolean) => void;
  onReload: () => Promise<boolean>;
}) {
  const {
    serverFunds,
    incomeFundIds,
    draftShares,
    dirty,
    onDirtyChange: setDirty,
    onReload,
  } = args;

  const [initialDrafts] = useState(() => serverFunds.map(fundToDraft));
  const [draftFunds, setDraftFunds] = useState<DraftFund[]>(initialDrafts);
  const [deletedIds, setDeletedIds] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);

  /** Display order: non-savings first, savings last. */
  const orderedDraft = [
    ...draftFunds.filter((f) => !f.isSavings),
    ...draftFunds.filter((f) => f.isSavings),
  ];

  function updateDraft(key: string, updates: Partial<DraftFund>) {
    setDraftFunds((prev) =>
      prev.map((f) => (f.key === key ? { ...f, ...updates } : f)),
    );
    setDirty(true);
  }

  function addFund() {
    setDraftFunds((prev) => [
      ...prev,
      {
        key: crypto.randomUUID(),
        name: "",
        isSavings: false,
        balance: 0,
        balanceWithPending: 0,
      },
    ]);
    setDirty(true);
  }

  function removeFund(key: string) {
    const fund = draftFunds.find((f) => f.key === key);
    if (!fund || fund.isSavings) return;

    setDraftFunds((prev) => prev.filter((f) => f.key !== key));
    if (fund.id) {
      setDeletedIds((prev) => [...prev, fund.id!]);
    }
    setDirty(true);
  }

  function revert() {
    setDraftFunds(initialDrafts);
    setDeletedIds([]);
    setDirty(false);
  }

  async function confirmChanges() {
    // A fund marked for deletion can gain a draft share after its guard ran.
    const incomeFund = serverFunds.find(
      (f) =>
        deletedIds.includes(f.id) &&
        draftShares.some((row) => row.fundId === f.id),
    );
    if (incomeFund) {
      toast.error(`${incomeFund.name}: ${STILL_GETS_INCOME_REASON}`);
      return;
    }

    setBusy(true);

    try {
      for (const f of draftFunds) {
        if (!f.name.trim()) throw new Error("All funds must have a name");
      }

      await apiJson("/api/funds/sync", {
        method: "PUT",
        body: JSON.stringify({
          funds: draftFunds.map((f) => ({ id: f.id, name: f.name.trim() })),
          deletedIds,
        }),
      });

      toast.success("Changes saved");
      // A landed reload remounts this card, which is what clears busy and the
      // draft. When it fails the draft is the only copy of what was saved.
      if (!(await onReload())) setBusy(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to save");
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            Funds
            {dirty && (
              <span className="text-2xs rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-800 dark:bg-amber-900/30 dark:text-amber-200">
                Unsaved changes
              </span>
            )}
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={addFund}
              disabled={busy}
            >
              <PlusIcon />
              Add fund
            </Button>
            {dirty ? (
              <Button
                variant="outline"
                size="sm"
                onClick={revert}
                disabled={busy}
              >
                <RotateCcwIcon />
                Revert
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={() => void onReload()}
                disabled={busy}
              >
                <RefreshCwIcon />
                Refresh
              </Button>
            )}
            <Button
              size="sm"
              onClick={() => void confirmChanges()}
              disabled={busy || !dirty}
            >
              <CheckIcon />
              Confirm
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-0"></TableHead>
              <TableHead className="sm:w-1/2">Name</TableHead>
              <TableHead className="hidden text-right sm:table-cell">
                Balance
              </TableHead>
              <TableHead className="w-0"></TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {orderedDraft.map((f) => {
              const del = canDeleteFund(f, incomeFundIds);

              return (
                <TableRow key={f.key}>
                  <TableCell>
                    <Swatch
                      color={
                        f.id
                          ? seriesColorForKey(String(f.id), f.isSavings).bg
                          : "var(--border)"
                      }
                      hatched={f.isSavings}
                    />
                  </TableCell>

                  <TableCell>
                    <div className="flex min-w-0 items-center gap-2">
                      {/* This is the page for editing fund names, so the
                          field takes the width the table has spare rather
                          than truncating mid-name inside 200px. */}
                      <Input
                        value={f.name}
                        onChange={(e) =>
                          updateDraft(f.key, { name: e.target.value })
                        }
                        placeholder="Fund name"
                        aria-label={`Name of ${f.name || "new fund"}`}
                        disabled={busy}
                        className="w-full min-w-0"
                      />
                      {!f.id && (
                        <span className="text-2xs rounded bg-blue-100 px-1.5 py-0.5 font-semibold tracking-wider text-blue-800 uppercase dark:bg-blue-900/30 dark:text-blue-200">
                          New
                        </span>
                      )}
                    </div>
                    {/* Phones have no Balance column, so it sits under the name. */}
                    {f.id && (
                      <div className="mt-1 text-xs tabular-nums sm:hidden">
                        <ClearedWithPending
                          cleared={f.balance}
                          withPending={f.balanceWithPending}
                        />
                      </div>
                    )}
                  </TableCell>

                  <TableCell className="hidden text-right text-sm tabular-nums sm:table-cell">
                    {f.id ? (
                      <ClearedWithPending
                        cleared={f.balance}
                        withPending={f.balanceWithPending}
                      />
                    ) : (
                      "-"
                    )}
                  </TableCell>

                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-2 sm:gap-1">
                      {!f.isSavings &&
                        (del.ok ? (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => removeFund(f.key)}
                            disabled={busy}
                            aria-label={`Delete ${f.name || "fund"}`}
                            className="text-muted-foreground hover:text-destructive"
                          >
                            <Trash2Icon />
                          </Button>
                        ) : (
                          <UnavailableActionButton
                            label={`Can't delete ${f.name || "fund"}`}
                            reason={del.reason ?? "Unavailable"}
                          >
                            <Trash2Icon />
                          </UnavailableActionButton>
                        ))}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>

        {dirty && serverFunds.length > 0 && (
          <div className="rounded-md border border-dashed px-3 py-2.5 opacity-50">
            <div className="text-muted-foreground mb-1.5 text-sm font-medium">
              Previously saved
            </div>
            <div className="text-muted-foreground space-y-1.5 text-sm">
              {serverFunds.map((f) => (
                <div
                  key={f.id}
                  className="flex flex-wrap items-center gap-x-3 gap-y-0.5"
                >
                  <span className="min-w-[100px] font-medium">{f.name}</span>
                  <span className="tabular-nums">
                    {fmtAmount(f.balance)} balance
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
