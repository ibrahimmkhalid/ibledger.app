"use client";

import { useState } from "react";

import { ShareSlider } from "@/components/ui/share-slider";
import { Swatch } from "@/components/ui/swatch";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { seriesColorForKey } from "@/app/tracker/lib/series-colors";
import type { Fund, Wallet } from "@/app/tracker/types";
import {
  capTypedText,
  cellCeiling,
  commitCellText,
  enterCellText,
  setShare,
  shareLeft,
  shareOf,
  totalShare,
  type IncomeShareRow,
} from "@/lib/income-shares";
import { cn } from "@/lib/utils";

type GridFund = Pick<Fund, "id" | "name" | "isSavings">;
type GridWallet = Pick<Wallet, "id" | "name">;

function Total(args: { value: number; muted?: boolean }) {
  return (
    <span className={cn("tabular-nums", args.muted && "text-muted-foreground")}>
      {args.value === 0 ? "" : args.value}
    </span>
  );
}

function ShareCell(args: {
  fund: GridFund;
  wallet: GridWallet;
  rows: IncomeShareRow[];
  disabled?: boolean;
  onChange: (rows: IncomeShareRow[]) => void;
}) {
  const { fund, wallet, rows, disabled, onChange } = args;
  const [text, setText] = useState<string | null>(null);

  const share = shareOf(rows, fund.id, wallet.id);
  const ceiling = cellCeiling(rows, fund.id, wallet.id);
  const readOnly = ceiling === 0;
  const value = text ?? (share === 0 ? "" : String(share));

  function commit() {
    if (text === null) return;
    setText(null);
    onChange(commitCellText(rows, fund.id, wallet.id, text));
  }

  return (
    <TableCell
      className={cn("min-w-40 border-l", readOnly && "bg-muted/50")}
      title={readOnly ? "Lower another cell first" : undefined}
    >
      <div className="flex items-center gap-2">
        <ShareSlider
          share={share}
          ceiling={ceiling}
          color={seriesColorForKey(String(fund.id), fund.isSavings).bg}
          hatched={fund.isSavings}
          disabled={disabled}
          onPress={() => setText(null)}
          onChange={(next) => {
            if (next !== share)
              onChange(setShare(rows, fund.id, wallet.id, next));
          }}
        />
        <input
          type="number"
          inputMode="decimal"
          min={0}
          max={ceiling}
          step={0.5}
          value={value}
          readOnly={readOnly}
          disabled={disabled}
          aria-label={`${fund.name} in ${wallet.name}`}
          placeholder={share === 0 ? String(shareLeft(rows)) : undefined}
          onChange={(e) => setText(capTypedText(e.target.value, ceiling))}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            setText(null);
            onChange(enterCellText(rows, fund.id, wallet.id, value));
          }}
          className={cn(
            "focus-visible:ring-ring focus:placeholder:text-muted-foreground h-7 w-12 shrink-0 [appearance:textfield] rounded-sm bg-transparent text-right text-sm tabular-nums outline-none placeholder:text-transparent focus-visible:ring-2 focus-visible:ring-inset disabled:opacity-50 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
            share > 0 && "font-medium",
            readOnly && "cursor-default",
          )}
        />
      </div>
    </TableCell>
  );
}

/** Funds by wallets. Each cell is the share of every income event that lands in that pair. */
export function IncomeSharesGrid(args: {
  funds: GridFund[];
  wallets: GridWallet[];
  rows: IncomeShareRow[];
  disabled?: boolean;
  onChange: (rows: IncomeShareRow[]) => void;
}) {
  const { funds, wallets, rows, disabled, onChange } = args;

  const fundTotal = (fundId: number) =>
    totalShare(rows.filter((row) => row.fundId === fundId));
  const walletTotal = (walletId: number) =>
    totalShare(rows.filter((row) => row.walletId === walletId));
  const total = totalShare(rows);

  return (
    <div className="flex flex-col gap-3">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead />
            {wallets.map((wallet) => (
              <TableHead key={wallet.id} className="border-l text-right">
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5",
                    walletTotal(wallet.id) === 0 && "text-muted-foreground",
                  )}
                >
                  <Swatch color={seriesColorForKey(String(wallet.id)).bg} />
                  {wallet.name}
                </span>
              </TableHead>
            ))}
            <TableHead className="w-14 border-l" />
          </TableRow>
        </TableHeader>

        <TableBody>
          {funds.map((fund) => (
            <TableRow key={fund.id} className="hover:bg-transparent">
              <TableHead>
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5",
                    fundTotal(fund.id) === 0 && "text-muted-foreground",
                  )}
                >
                  <Swatch
                    color={
                      seriesColorForKey(String(fund.id), fund.isSavings).bg
                    }
                    hatched={fund.isSavings}
                  />
                  {fund.name}
                </span>
              </TableHead>
              {wallets.map((wallet) => (
                <ShareCell
                  key={wallet.id}
                  fund={fund}
                  wallet={wallet}
                  rows={rows}
                  disabled={disabled}
                  onChange={onChange}
                />
              ))}
              <TableCell className="w-14 border-l text-right text-sm">
                <Total value={fundTotal(fund.id)} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>

        <TableFooter className="bg-transparent">
          <TableRow className="hover:bg-transparent">
            <TableCell />
            {wallets.map((wallet) => (
              <TableCell
                key={wallet.id}
                className="border-l text-right text-sm"
              >
                <Total value={walletTotal(wallet.id)} />
              </TableCell>
            ))}
            <TableCell className="w-14 border-l text-right text-sm">
              <Total value={total} muted={total < 100} />
            </TableCell>
          </TableRow>
        </TableFooter>
      </Table>

      {/* Hidden rather than unmounted, so the page height never changes mid-drag. */}
      <span
        className={cn(
          "text-2xs self-start rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-800 dark:bg-amber-900/30 dark:text-amber-200",
          total >= 100 && "invisible",
        )}
      >
        {shareLeft(rows)}% left
      </span>
    </div>
  );
}
