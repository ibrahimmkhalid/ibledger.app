"use client";

import { useCallback, useEffect, useState } from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import { EventModals } from "@/app/tracker/components/event-modals";
import { ClearedWithPending } from "@/app/tracker/components/cleared-with-pending";
import {
  AddTransactionFab,
  TrackerActions,
} from "@/app/tracker/components/tracker-actions";
import { OverviewSkeleton } from "@/app/tracker/components/loading-skeletons";
import { useConfirm } from "@/app/tracker/components/confirm-dialog";
import { TransactionEventCard } from "@/app/tracker/components/transaction-event-card";
import { apiJson } from "@/app/tracker/lib/api";
import { checkBootstrapOrRedirect } from "@/app/tracker/lib/bootstrap";
import { fetchEntryOptions } from "@/app/tracker/lib/entry-options";
import { markDeletedEntries, usesDeletedEntry } from "@/app/tracker/lib/events";
import { fmtAmount } from "@/app/tracker/lib/format";
import {
  refreshOnUndo,
  toastCleared,
  type ClearPendingResponse,
} from "@/app/tracker/lib/pending";
import { CircleCheckIcon } from "lucide-react";
import type {
  EventsResponse,
  Fund,
  OverviewTotals,
  TransactionEvent,
  Wallet,
} from "@/app/tracker/types";
import type { EntryDefaults } from "@/lib/entry-defaults";
import type { IncomeShareRow } from "@/lib/income-shares";

type OverviewResponse = OverviewTotals & EventsResponse;

// Padding widens the tap area; the negative margins keep the row's size.
const entryLinkClass =
  "-mx-2 -my-2.5 inline-block px-2 py-2.5 whitespace-normal hover:underline";

// Phones stack the pending delta under the balance so the table fits.
function BalanceCell(args: { cleared: number; withPending: number }) {
  return (
    <TableCell className="text-right text-sm tabular-nums">
      <div className="flex flex-col items-end sm:block">
        <ClearedWithPending
          cleared={args.cleared}
          withPending={args.withPending}
        />
      </div>
    </TableCell>
  );
}

function overspentBadge(args: { raw: number; label?: string }) {
  const raw = Number(args.raw);
  if (!Number.isFinite(raw) || raw >= 0) return null;
  const reason = `${
    args.label ? "Goes below $0.00 once pending clears" : "Below $0.00"
  }. Savings covers the difference.`;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {/* A button so keyboard and touch users can reach the reason. */}
        <button
          type="button"
          onClick={() => toast.info(reason)}
          className="text-2xs bg-destructive/10 text-destructive focus-visible:ring-ring inline-flex cursor-help items-center rounded-full px-2 py-0.5 font-semibold focus-visible:ring-2 focus-visible:outline-none"
        >
          Overspent{args.label ? ` (${args.label})` : ""} {fmtAmount(-raw)}
        </button>
      </TooltipTrigger>
      <TooltipContent>{reason}</TooltipContent>
    </Tooltip>
  );
}

export default function TrackerPage() {
  const router = useRouter();
  const { confirm, confirmDialog } = useConfirm();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [totals, setTotals] = useState<OverviewTotals | null>(null);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [funds, setFunds] = useState<Fund[]>([]);
  const [events, setEvents] = useState<TransactionEvent[]>([]);
  const [incomeShares, setIncomeShares] = useState<IncomeShareRow[]>();
  const [entryDefaults, setEntryDefaults] = useState<EntryDefaults>();

  const [createTransactionOpen, setCreateTransactionOpen] = useState(false);
  const [createIncomeOpen, setCreateIncomeOpen] = useState(false);
  const [detailsEvent, setDetailsEvent] = useState<TransactionEvent | null>(
    null,
  );
  const [modalKey, setModalKey] = useState(0);

  function openCreateTransaction() {
    setModalKey((n) => n + 1);
    setCreateTransactionOpen(true);
  }

  function openCreateIncome() {
    setModalKey((n) => n + 1);
    setCreateIncomeOpen(true);
  }

  function openDetails(event: TransactionEvent) {
    setModalKey((n) => n + 1);
    setDetailsEvent(event);
  }

  const refresh = useCallback(
    async (opts?: { initial?: boolean }) => {
      if (opts?.initial) setLoading(true);
      else setRefreshing(true);

      // When bootstrap redirects on the initial load, keep the skeleton up
      // until navigation lands instead of flashing the empty overview.
      let redirected = false;
      try {
        const ready = await checkBootstrapOrRedirect(router);
        if (!ready) {
          redirected = true;
          return;
        }

        const [overview, options] = await Promise.all([
          apiJson<OverviewResponse>("/api/tracker/overview"),
          fetchEntryOptions(),
        ]);

        setWallets(overview.wallets);
        setFunds(overview.funds);
        setTotals(overview);
        setEvents(overview.events);
        setIncomeShares(options.incomeShares);
        setEntryDefaults(options.entryDefaults);
      } catch (e) {
        toast.error(
          e instanceof Error
            ? e.message
            : "Couldn't load your ledger. Check your connection and try again.",
        );
      } finally {
        if (opts?.initial) {
          if (!redirected) setLoading(false);
        } else {
          setRefreshing(false);
        }
      }
    },
    [router],
  );

  const pendingEventCount = totals?.pendingEventCount ?? 0;

  const clearAllPending = useCallback(async () => {
    const noun = pendingEventCount === 1 ? "transaction" : "transactions";
    const ok = await confirm({
      title: `Clear all ${pendingEventCount.toLocaleString()} pending ${noun}?`,
      confirmLabel: "Clear all pending",
    });
    if (!ok) return;

    try {
      const res = await apiJson<ClearPendingResponse>(
        `/api/transactions/clear-pending?expectedCount=${pendingEventCount}`,
        { method: "POST" },
      );
      await refresh();
      toastCleared(res);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't clear pending");
    }
  }, [confirm, pendingEventCount, refresh]);

  // Prefetch sibling routes for instant navigation
  useEffect(() => {
    router.prefetch("/tracker/transactions");
    router.prefetch("/tracker/setup");
  }, [router]);

  useEffect(() => {
    // The page fetches itself on the client, so the load flag is set here.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh({ initial: true });
  }, [refresh]);

  if (loading) {
    return <OverviewSkeleton />;
  }

  return (
    <div
      ref={refreshOnUndo(() => void refresh())}
      className="flex flex-col gap-6"
    >
      {confirmDialog}
      <AddTransactionFab onClick={openCreateTransaction} />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-semibold">Overview</h1>
        <TrackerActions
          onRefresh={() => void refresh()}
          refreshing={refreshing}
          onAddTransaction={openCreateTransaction}
          onAddIncome={openCreateIncome}
          incomeShares={incomeShares}
        />
      </div>

      <EventModals
        wallets={wallets}
        funds={funds}
        incomeShares={incomeShares ?? []}
        entryDefaults={entryDefaults}
        modalKey={modalKey}
        createTransactionOpen={createTransactionOpen}
        onCreateTransactionOpenChange={setCreateTransactionOpen}
        createIncomeOpen={createIncomeOpen}
        onCreateIncomeOpenChange={setCreateIncomeOpen}
        detailsEvent={detailsEvent}
        onDetailsEventChange={setDetailsEvent}
        onSaved={refresh}
      />

      <Card size="sm">
        <CardContent>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <span className="text-muted-foreground text-sm font-medium">
              Total balance
            </span>
            {totals ? (
              <span className="text-xl font-semibold">
                <ClearedWithPending
                  cleared={totals.grandTotal}
                  withPending={totals.grandTotalWithPending}
                />
              </span>
            ) : (
              <span className="text-muted-foreground">-</span>
            )}
          </div>

          {/* The ledger-wide settle lives here, beside the ledger-wide total.
              The Transactions page's button is scoped to its filters. */}
          {pendingEventCount > 0 && (
            <div className="mt-3 flex justify-end border-t pt-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void clearAllPending()}
                disabled={refreshing}
              >
                <CircleCheckIcon />
                Clear all {pendingEventCount.toLocaleString()} pending
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Wallets</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead className="text-right">Balance</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {wallets.map((w) => (
                  <TableRow key={w.id}>
                    <TableCell>
                      <Link
                        href={`/tracker/transactions?walletIds=${w.id}`}
                        className={entryLinkClass}
                      >
                        {w.name}
                      </Link>
                    </TableCell>
                    <BalanceCell
                      cleared={w.balance}
                      withPending={w.balanceWithPending}
                    />
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Funds</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead className="text-right">Balance</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {funds.map((f) => (
                  <TableRow key={f.id}>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/tracker/transactions?fundIds=${f.id}`}
                          className={entryLinkClass}
                        >
                          {f.name}
                        </Link>
                        {!f.isSavings &&
                          (overspentBadge({
                            raw: Number(f.rawBalance ?? f.balance),
                          }) ||
                            overspentBadge({
                              raw: Number(
                                f.rawBalanceWithPending ?? f.balanceWithPending,
                              ),
                              label: "pending",
                            }))}
                      </div>
                    </TableCell>
                    <BalanceCell
                      cleared={f.balance}
                      withPending={f.balanceWithPending}
                    />
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent transactions</CardTitle>
          <CardAction>
            <Button variant="outline" asChild>
              <Link href="/tracker/transactions">View all</Link>
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent>
          {events.length === 0 ? (
            <div className="text-muted-foreground flex flex-col items-center gap-3 py-8 text-center">
              <p className="text-sm">No transactions yet.</p>
              <Button onClick={openCreateTransaction}>Add transaction</Button>
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              {markDeletedEntries(events.slice(0, 10), {
                wallets,
                funds,
              }).map((ev) => (
                <TransactionEventCard
                  key={ev.id}
                  event={ev}
                  locked={usesDeletedEntry(ev, { wallets, funds })}
                  onClick={() => openDetails(ev)}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
