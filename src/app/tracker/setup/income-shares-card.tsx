"use client";

import { useState } from "react";

import { toast } from "sonner";
import { PencilIcon, RefreshCwIcon, RotateCcwIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Swatch } from "@/components/ui/swatch";

import { apiJson } from "@/app/tracker/lib/api";
import { entryColor } from "@/app/tracker/lib/series-colors";
import {
  IncomeSharesGrid,
  ShareLeftPill,
} from "@/app/tracker/components/income-shares-grid";
import { ResponsiveModal } from "@/app/tracker/components/responsive-modal";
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
  const [editing, setEditing] = useState(false);

  const stale = savedShares === null;
  const dirty = !stale && !rowsEqual(savedShares, draftShares);
  const canSave = dirty && totalShare(draftShares) === 100;

  const fundIds = funds.map((f) => f.id);
  // The saved split, funds first, then wallets, in the order the lists show
  // them. A draft left in the closed dialog only shows as the badge.
  const shown = savedShares ?? draftShares;
  const summary = funds.flatMap((fund) =>
    wallets.flatMap((wallet) => {
      const row = shown.find(
        (r) => r.fundId === fund.id && r.walletId === wallet.id,
      );
      return row ? [{ fund, wallet, share: row.share }] : [];
    }),
  );

  async function refresh() {
    setBusy(true);
    await onRefresh();
    setBusy(false);
  }

  async function save() {
    setBusy(true);
    try {
      const res = await apiJson<{ rows: IncomeShareRow[] }>(
        "/api/income-shares",
        { method: "PUT", body: JSON.stringify({ rows: draftShares }) },
      );
      onSaved(res.rows);
      setEditing(false);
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
              <>
                <span className="text-muted-foreground text-xs">
                  Couldn&apos;t load
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void refresh()}
                  disabled={busy}
                >
                  <RefreshCwIcon />
                  Refresh
                </Button>
              </>
            )}
            <Button
              size="sm"
              onClick={() => setEditing(true)}
              disabled={busy || stale}
            >
              <PencilIcon />
              Edit
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-3">
        <div className="flex h-3 gap-px overflow-hidden rounded-sm">
          {summary.map(({ fund, wallet, share }) => (
            <span
              key={`${fund.id}:${wallet.id}`}
              className="flex"
              style={{ width: `${share}%` }}
            >
              <Swatch
                color={entryColor(fundIds, fund.id, fund.isSavings).bg}
                hatched={fund.isSavings}
                className="size-full rounded-none"
              />
            </span>
          ))}
        </div>
        <ul className="flex flex-col gap-1 text-sm">
          {summary.map(({ fund, wallet, share }) => (
            <li
              key={`${fund.id}:${wallet.id}`}
              className="flex items-center justify-between gap-3"
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <Swatch
                  color={entryColor(fundIds, fund.id, fund.isSavings).bg}
                  hatched={fund.isSavings}
                />
                <span className="truncate">
                  {fund.name}
                  <span className="text-muted-foreground">
                    {" "}
                    · {wallet.name}
                  </span>
                </span>
              </span>
              <span className="tabular-nums">{share}%</span>
            </li>
          ))}
        </ul>
      </CardContent>

      <ResponsiveModal
        open={editing}
        onOpenChange={setEditing}
        title="Income shares"
        desktopContentClassName="sm:max-w-[min(64rem,calc(100vw-2rem))]"
        desktopFooterClassName="flex items-center justify-between gap-2"
        renderBody={() => (
          <IncomeSharesGrid
            funds={funds}
            wallets={wallets}
            rows={draftShares}
            disabled={busy || stale}
            onChange={onDraftChange}
          />
        )}
        renderFooter={() => (
          <div className="flex w-full items-center justify-between gap-2">
            <ShareLeftPill rows={draftShares} />
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={() => savedShares && onDraftChange(savedShares)}
                disabled={busy || !dirty}
              >
                <RotateCcwIcon />
                Revert
              </Button>
              <Button onClick={() => void save()} disabled={busy || !canSave}>
                Save
              </Button>
            </div>
          </div>
        )}
      />
    </Card>
  );
}
