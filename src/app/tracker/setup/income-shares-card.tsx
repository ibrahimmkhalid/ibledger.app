"use client";

import { useState } from "react";

import { toast } from "sonner";
import { CheckIcon, RefreshCwIcon, RotateCcwIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { apiJson } from "@/app/tracker/lib/api";
import { IncomeSharesGrid } from "@/app/tracker/components/income-shares-grid";
import type { Fund, Wallet } from "@/app/tracker/types";
import {
  rowsEqual,
  totalShare,
  type IncomeShareRow,
} from "@/lib/income-shares";

export function IncomeSharesCard(args: {
  funds: Fund[];
  wallets: Wallet[];
  savedShares: IncomeShareRow[] | null;
  draftShares: IncomeShareRow[];
  onDraftChange: (rows: IncomeShareRow[]) => void;
  onSaved: (rows: IncomeShareRow[]) => void;
  onRefresh: () => Promise<boolean>;
}) {
  const {
    funds,
    wallets,
    savedShares,
    draftShares,
    onDraftChange,
    onSaved,
    onRefresh,
  } = args;
  const [busy, setBusy] = useState(false);

  const stale = savedShares === null;
  const dirty = !stale && !rowsEqual(savedShares, draftShares);
  const canConfirm = dirty && totalShare(draftShares) === 100;

  async function refresh() {
    setBusy(true);
    await onRefresh();
    setBusy(false);
  }

  async function confirmChanges() {
    setBusy(true);
    try {
      const res = await apiJson<{ rows: IncomeShareRow[] }>(
        "/api/income-shares",
        { method: "PUT", body: JSON.stringify({ rows: draftShares }) },
      );
      onSaved(res.rows);
      toast.success("Income shares saved");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            Income shares
            {dirty && (
              <span className="text-2xs rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-800 dark:bg-amber-900/30 dark:text-amber-200">
                Unsaved changes
              </span>
            )}
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            {stale && (
              <span className="text-muted-foreground text-xs">Out of date</span>
            )}
            {dirty ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => savedShares && onDraftChange(savedShares)}
                disabled={busy}
              >
                <RotateCcwIcon />
                Revert
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={() => void refresh()}
                disabled={busy}
              >
                <RefreshCwIcon />
                Refresh
              </Button>
            )}
            <Button
              size="sm"
              onClick={() => void confirmChanges()}
              disabled={busy || !canConfirm}
            >
              <CheckIcon />
              Confirm
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <IncomeSharesGrid
          funds={funds}
          wallets={wallets}
          rows={draftShares}
          disabled={busy || stale}
          onChange={onDraftChange}
        />
      </CardContent>
    </Card>
  );
}
