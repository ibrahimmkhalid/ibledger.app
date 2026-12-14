"use client";

import { useState } from "react";

import { toast } from "sonner";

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
import { entryColor } from "@/app/tracker/lib/series-colors";
import type { Fund, Wallet } from "@/app/tracker/types";
import { useIsMobile } from "@/hooks/use-mobile";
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

type CellArgs = {
  fund: GridFund;
  color: string;
  wallet: GridWallet;
  rows: IncomeShareRow[];
  disabled?: boolean;
  onChange: (rows: IncomeShareRow[]) => void;
};

const LOCKED_REASON = "Shares already total 100%";

function lockedCellProps(locked: boolean) {
  return locked
    ? {
        title: LOCKED_REASON,
        onClick: () => toast.info(LOCKED_REASON, { id: "share-locked" }),
      }
    : {};
}

function isLocked(args: CellArgs) {
  return cellCeiling(args.rows, args.fund.id, args.wallet.id) === 0;
}

function Total(args: { value: number; muted?: boolean }) {
  return (
    <span className={cn("tabular-nums", args.muted && "text-muted-foreground")}>
      {args.value === 0 ? "" : `${args.value}%`}
    </span>
  );
}

function EntryLabel(args: {
  name: string;
  color?: string;
  hatched?: boolean;
  muted: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex min-w-0 items-center gap-1.5",
        args.muted && "text-muted-foreground",
      )}
    >
      {args.color && <Swatch color={args.color} hatched={args.hatched} />}
      <span className="truncate">{args.name}</span>
    </span>
  );
}

/** Keep the typed text until blur while the grid shows its rounded share. */
function ShareControl(args: CellArgs) {
  const { fund, color, wallet, rows, disabled, onChange } = args;
  const [text, setText] = useState<string | null>(null);

  const share = shareOf(rows, fund.id, wallet.id);
  const ceiling = cellCeiling(rows, fund.id, wallet.id);
  const readOnly = ceiling === 0;
  const value = text ?? (share === 0 ? "" : String(share));

  return (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      <ShareSlider
        share={share}
        ceiling={ceiling}
        color={color}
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
        onChange={(e) => {
          const next = capTypedText(e.target.value, ceiling);
          setText(next);
          onChange(commitCellText(rows, fund.id, wallet.id, next));
        }}
        onBlur={() => setText(null)}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          setText(null);
          if (text === null)
            onChange(enterCellText(rows, fund.id, wallet.id, value));
        }}
        className={cn(
          "peer focus-visible:ring-ring focus:placeholder:text-muted-foreground h-9 w-12 shrink-0 [appearance:textfield] rounded-sm bg-transparent text-right text-sm tabular-nums outline-none placeholder:text-transparent focus-visible:ring-2 focus-visible:ring-inset disabled:opacity-50 md:h-7 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
          share > 0 && "font-medium",
          readOnly && "cursor-default",
        )}
      />
      <span className="text-muted-foreground -ml-1.5 text-xs peer-[:placeholder-shown:not(:focus)]:invisible">
        %
      </span>
    </div>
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
  const isMobile = useIsMobile();

  const fundIds = funds.map((f) => f.id);
  const fundColor = (fund: GridFund) =>
    entryColor(fundIds, fund.id, fund.isSavings).bg;
  const fundTotal = (fundId: number) =>
    totalShare(rows.filter((row) => row.fundId === fundId));
  const walletTotal = (walletId: number) =>
    totalShare(rows.filter((row) => row.walletId === walletId));
  const total = totalShare(rows);

  const fundLabel = (fund: GridFund) => (
    <EntryLabel
      name={fund.name}
      color={fundColor(fund)}
      hatched={fund.isSavings}
      muted={fundTotal(fund.id) === 0}
    />
  );
  const walletLabel = (wallet: GridWallet) => (
    <EntryLabel name={wallet.name} muted={walletTotal(wallet.id) === 0} />
  );
  const cellArgs = (fund: GridFund, wallet: GridWallet): CellArgs => ({
    fund,
    color: fundColor(fund),
    wallet,
    rows,
    disabled,
    onChange,
  });

  // On phones each fund stacks its wallets, so every slider gets the full width.
  const grid = isMobile ? (
    <div className="divide-y">
      {funds.map((fund) => (
        <div key={fund.id} className="py-2">
          <div className="flex items-center justify-between gap-2 py-1 text-sm font-medium">
            {fundLabel(fund)}
            <Total value={fundTotal(fund.id)} />
          </div>
          <div className="grid grid-cols-[fit-content(40%)_1fr] gap-x-2">
            {wallets.map((wallet) => {
              const locked = isLocked(cellArgs(fund, wallet));
              return (
                <div
                  key={wallet.id}
                  className={cn(
                    "col-span-2 grid grid-cols-subgrid items-center rounded-md pl-5 text-xs",
                    locked && "bg-muted/50",
                  )}
                  {...lockedCellProps(locked)}
                >
                  <span className="flex min-w-0">{walletLabel(wallet)}</span>
                  <ShareControl {...cellArgs(fund, wallet)} />
                </div>
              );
            })}
          </div>
        </div>
      ))}
      <div className="py-2">
        <div className="flex items-center justify-between gap-2 py-1 text-sm font-medium">
          <span>Total</span>
          <Total value={total} muted={total < 100} />
        </div>
        {wallets.map((wallet) => (
          <div
            key={wallet.id}
            className="flex h-9 items-center justify-between gap-2 pl-5 text-xs"
          >
            {walletLabel(wallet)}
            <Total value={walletTotal(wallet.id)} />
          </div>
        ))}
      </div>
    </div>
  ) : (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead />
          {wallets.map((wallet) => (
            <TableHead key={wallet.id} className="border-l text-right">
              {walletLabel(wallet)}
            </TableHead>
          ))}
          <TableHead className="w-14 border-l" />
        </TableRow>
      </TableHeader>

      <TableBody>
        {funds.map((fund) => (
          <TableRow key={fund.id} className="hover:bg-transparent">
            <TableHead>{fundLabel(fund)}</TableHead>
            {wallets.map((wallet) => {
              const locked = isLocked(cellArgs(fund, wallet));
              return (
                <TableCell
                  key={wallet.id}
                  className={cn("min-w-40 border-l", locked && "bg-muted/50")}
                  {...lockedCellProps(locked)}
                >
                  <ShareControl {...cellArgs(fund, wallet)} />
                </TableCell>
              );
            })}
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
            <TableCell key={wallet.id} className="border-l text-right text-sm">
              <Total value={walletTotal(wallet.id)} />
            </TableCell>
          ))}
          <TableCell className="w-14 border-l text-right text-sm">
            <Total value={total} muted={total < 100} />
          </TableCell>
        </TableRow>
      </TableFooter>
    </Table>
  );

  return grid;
}

/** Hidden rather than unmounted at 100, so nothing around it shifts mid-drag. */
export function ShareLeftPill(args: {
  rows: IncomeShareRow[];
  className?: string;
}) {
  return (
    <span
      className={cn(
        "text-2xs rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-800 dark:bg-amber-900/30 dark:text-amber-200",
        totalShare(args.rows) >= 100 && "invisible",
        args.className,
      )}
    >
      {shareLeft(args.rows)}% left
    </span>
  );
}
