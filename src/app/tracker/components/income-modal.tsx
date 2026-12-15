"use client";

import { useId, useState } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { EventModalActions } from "@/app/tracker/components/event-modal-actions";
import { AmountInput } from "@/app/tracker/components/amount-input";
import { useConfirm } from "@/app/tracker/components/confirm-dialog";
import { ResponsiveModal } from "@/app/tracker/components/responsive-modal";
import { ApiRequestError, apiJson } from "@/app/tracker/lib/api";
import { useBusy } from "@/app/tracker/components/use-busy";
import {
  fmtAmount,
  fmtDateShort,
  isoToday,
  toDateInputValue,
} from "@/app/tracker/lib/format";
import { cn } from "@/lib/utils";
import type { Fund, TransactionEvent, Wallet } from "@/app/tracker/types";
import { splitRows, type IncomeShareRow } from "@/lib/income-shares";

type NamedShare = IncomeShareRow & {
  fundName: string;
  walletName: string;
  amount: number;
};

function namedShares(args: {
  initialEvent: TransactionEvent | null | undefined;
  incomeShares: IncomeShareRow[];
  wallets: Wallet[];
  funds: Fund[];
}): NamedShare[] {
  const { initialEvent, incomeShares, wallets, funds } = args;
  if (initialEvent) {
    return initialEvent.children.flatMap((c) =>
      c.incomePull !== null && c.fundId !== null && c.walletId !== null
        ? [
            {
              fundId: c.fundId,
              walletId: c.walletId,
              share: c.incomePull,
              fundName: c.fundName ?? "",
              walletName: c.walletName ?? "",
              amount: Number(c.amount),
            },
          ]
        : [],
    );
  }
  return incomeShares.map((row) => ({
    ...row,
    fundName: funds.find((f) => f.id === row.fundId)?.name ?? "",
    walletName: wallets.find((w) => w.id === row.walletId)?.name ?? "",
    amount: 0,
  }));
}

/** Funds-list order with Savings last; a deleted fund goes just before it. */
function sortByFund<T extends { fundId: number | null }>(
  rows: T[],
  funds: Fund[],
) {
  const rank = (fundId: number | null) => {
    const i = funds.findIndex((f) => f.id === fundId);
    if (i === -1) return funds.length;
    return funds[i].isSavings ? funds.length + 1 : i;
  };
  return [...rows].sort((a, b) => rank(a.fundId) - rank(b.fundId));
}

function sumIncomeAmount(ev: TransactionEvent) {
  if (ev.children.length > 0) {
    return ev.children.reduce((acc, c) => acc + Number(c.amount), 0);
  }
  return Number(ev.amount);
}

export function IncomeModal(args: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialEvent?: TransactionEvent | null;
  incomeShares: IncomeShareRow[];
  wallets: Wallet[];
  funds: Fund[];
  locked?: boolean;
  onSharesChanged?: () => Promise<void>;
  onSaved?: () => void | Promise<void>;
  onDeleted?: () => void | Promise<void>;
}) {
  const {
    open,
    onOpenChange,
    initialEvent,
    incomeShares,
    wallets,
    funds,
    locked,
    onSharesChanged,
    onSaved,
    onDeleted,
  } = args;

  const { busy, error, clearError, runWithBusy } = useBusy();
  const { confirm, confirmDialog } = useConfirm();
  const [editing, setEditing] = useState(false);

  // The draft as the dialog opens; Cancel goes back to it.
  const startDraft = () => ({
    occurredAt: initialEvent
      ? toDateInputValue(initialEvent.occurredAt)
      : isoToday(),
    description: initialEvent?.description ?? "",
    amount: initialEvent
      ? String(Math.round(sumIncomeAmount(initialEvent) * 100))
      : "",
    isPending: initialEvent ? Boolean(initialEvent.isPending) : false,
  });
  const [start] = useState(startDraft);
  const [occurredAt, setOccurredAt] = useState(start.occurredAt);
  const [description, setDescription] = useState(start.description);
  const [amount, setAmount] = useState(start.amount);
  const [isPending, setIsPending] = useState(start.isPending);

  function cancelEdit() {
    const fresh = startDraft();
    setOccurredAt(fresh.occurredAt);
    setDescription(fresh.description);
    setAmount(fresh.amount);
    setIsPending(fresh.isPending);
    clearError();
    setEditing(false);
  }
  const dateId = useId();
  const descriptionId = useId();
  const amountId = useId();
  const pendingId = useId();

  const readOnly = Boolean(initialEvent) && !editing;

  const amountDollars = Number(amount) / 100;
  const named = namedShares({
    initialEvent,
    incomeShares,
    wallets,
    funds,
  });
  // An unchanged amount keeps the saved postings, as the save does.
  const preview = sortByFund(
    initialEvent && amount === start.amount
      ? named
      : splitRows(Number.isFinite(amountDollars) ? amountDollars : 0, named),
    funds,
  );
  const breakdown = sortByFund(initialEvent?.children ?? [], funds);

  function parseDraftForApi() {
    const amt = Number(amount) / 100;
    if (!amt || Number.isNaN(amt) || amt <= 0) {
      throw new Error("Enter an amount above $0");
    }
    return {
      type: "income" as const,
      occurredAt,
      description,
      amount: amt,
      isPending,
    };
  }

  async function saveCreate() {
    await runWithBusy(async () => {
      try {
        if (
          !named.length ||
          named.some((row) => !row.fundName || !row.walletName)
        ) {
          throw new ApiRequestError(
            "Check the updated income split and save again.",
            "shares",
          );
        }
        await apiJson("/api/transactions", {
          method: "POST",
          body: JSON.stringify({ ...parseDraftForApi(), shares: incomeShares }),
        });
      } catch (e) {
        // The shares changed elsewhere: preview the new split.
        if (e instanceof ApiRequestError && e.field === "shares") {
          await onSharesChanged?.();
        }
        throw e;
      }
      await onSaved?.();
      onOpenChange(false);
    }, "Couldn't save");
  }

  async function saveEdit() {
    if (!initialEvent) return;
    await runWithBusy(async () => {
      await apiJson(`/api/transactions/${initialEvent.id}`, {
        method: "PATCH",
        body: JSON.stringify(parseDraftForApi()),
      });
      await onSaved?.();
    }, "Couldn't save");
  }

  async function deleteEvent() {
    if (!initialEvent) return;

    const ok = await confirm({
      title: "Delete this income?",
      description: "This can't be undone.",
      confirmLabel: "Delete income",
      destructive: true,
    });
    if (!ok) return;

    await runWithBusy(async () => {
      await apiJson(`/api/transactions/${initialEvent.id}`, {
        method: "DELETE",
      });
      await onDeleted?.();
    }, "Couldn't delete");
  }

  const title = !initialEvent
    ? "Add income"
    : editing
      ? "Edit income"
      : "Income details";

  return (
    <>
      {confirmDialog}
      <ResponsiveModal
        open={open}
        onOpenChange={onOpenChange}
        title={title}
        desktopContentClassName="sm:max-w-[min(40rem,calc(100vw-2rem))]"
        desktopFooterClassName="flex items-center justify-between gap-2"
        renderBody={({ isMobile }) => (
          <>
            {readOnly && initialEvent ? (
              <div className={cn("flex flex-col gap-0.5", isMobile && "mt-3")}>
                <div className="flex items-baseline justify-between gap-3">
                  <div className="min-w-0 truncate text-sm font-medium">
                    {initialEvent.description ?? "(no description)"}
                  </div>
                  <div className="text-income text-sm tabular-nums">
                    {fmtAmount(sumIncomeAmount(initialEvent))}
                  </div>
                </div>
                <div className="text-muted-foreground text-xs">
                  {fmtDateShort(initialEvent.occurredAt)}
                  {initialEvent.isPending ? " · Pending" : ""}
                </div>
              </div>
            ) : (
              <>
                <div
                  className={
                    isMobile ? "mt-3 grid gap-3" : "grid gap-4 md:grid-cols-2"
                  }
                >
                  <div className="flex flex-col gap-2">
                    <Label htmlFor={dateId}>Date</Label>
                    <Input
                      id={dateId}
                      type="date"
                      value={occurredAt}
                      onChange={(e) => setOccurredAt(e.target.value)}
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <Label htmlFor={descriptionId}>Description</Label>
                    <Input
                      id={descriptionId}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="e.g. Paycheck"
                    />
                  </div>
                </div>

                <div className={cn("flex flex-col gap-2", isMobile && "mt-3")}>
                  <Label htmlFor={amountId}>Amount</Label>
                  <AmountInput
                    id={amountId}
                    value={amount}
                    onValueChange={setAmount}
                    placeholder="$0.00"
                    autoFocus={!initialEvent}
                  />
                </div>

                {preview.length > 0 && (
                  <div
                    className={cn("rounded-md border p-3", isMobile && "mt-3")}
                  >
                    <div className="text-sm font-medium">Breakdown</div>
                    <div className="mt-2 flex flex-col gap-1">
                      {preview.map((row) => (
                        <div
                          key={`${row.fundId}:${row.walletId}`}
                          className="flex items-baseline justify-between gap-3 text-sm"
                        >
                          <span className="min-w-0 truncate">
                            {row.fundName}
                            <span className="text-muted-foreground">
                              {" "}
                              · {row.walletName}
                            </span>
                          </span>
                          <span className="tabular-nums">
                            {fmtAmount(row.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div
                  className={
                    isMobile
                      ? "mt-3 flex items-center justify-between rounded-md border px-3 py-2"
                      : "flex items-center justify-between rounded-md border px-3 py-2"
                  }
                >
                  <Label htmlFor={pendingId}>Pending</Label>
                  <Switch
                    id={pendingId}
                    checked={isPending}
                    onCheckedChange={setIsPending}
                  />
                </div>
              </>
            )}

            {initialEvent && !editing && (
              <div
                className={
                  isMobile
                    ? "mt-4 rounded-md border p-3"
                    : "rounded-md border p-3"
                }
              >
                <div className="text-sm font-medium">Breakdown</div>

                {isMobile ? (
                  <div className="mt-3 flex flex-col gap-2">
                    {breakdown.map((c) => (
                      <div key={c.id} className="rounded-md border px-2 py-2">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="truncate text-sm font-medium">
                              {c.fundName ?? "(fund)"}
                              <span className="text-muted-foreground font-normal">
                                {" "}
                                · {c.walletName ?? "(wallet)"}
                              </span>
                            </div>
                            <div className="text-muted-foreground text-2xs mt-1">
                              {c.incomePull === null
                                ? ""
                                : `${c.incomePull}% share`}
                              {c.isPending
                                ? c.incomePull === null
                                  ? "Pending"
                                  : " · Pending"
                                : ""}
                            </div>
                          </div>
                          <div className="text-right text-sm tabular-nums">
                            {fmtAmount(Number(c.amount))}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="mt-3">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Fund</TableHead>
                          <TableHead>Wallet</TableHead>
                          <TableHead className="w-[110px]">Share</TableHead>
                          <TableHead className="w-[140px] text-right">
                            Amount
                          </TableHead>
                          <TableHead className="w-[110px]">Pending</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {breakdown.map((c) => (
                          <TableRow key={c.id}>
                            <TableCell>{c.fundName ?? ""}</TableCell>
                            <TableCell>{c.walletName ?? ""}</TableCell>
                            <TableCell className="tabular-nums">
                              {c.incomePull === null ? "" : `${c.incomePull}%`}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {fmtAmount(Number(c.amount))}
                            </TableCell>
                            <TableCell>{c.isPending ? "Yes" : "No"}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </div>
            )}
          </>
        )}
        onSubmit={() => {
          if (readOnly) return;
          void (initialEvent ? saveEdit() : saveCreate());
        }}
        renderFooter={() => (
          <EventModalActions
            hasInitialEvent={Boolean(initialEvent)}
            editing={editing}
            locked={locked}
            busy={busy}
            error={error}
            onDelete={deleteEvent}
            onStartEdit={() => setEditing(true)}
            onCancelEdit={cancelEdit}
          />
        )}
      />
    </>
  );
}
