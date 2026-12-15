"use client";

import dynamic from "next/dynamic";
import { toast } from "sonner";

import { isIncomeLike, usesDeletedEntry } from "@/app/tracker/lib/events";
import type { Fund, TransactionEvent, Wallet } from "@/app/tracker/types";
import type { EntryDefaults } from "@/lib/entry-defaults";
import type { IncomeShareRow } from "@/lib/income-shares";

const TransactionModal = dynamic(
  () =>
    import("@/app/tracker/components/transaction-modal").then(
      (m) => m.TransactionModal,
    ),
  { ssr: false },
);

const IncomeModal = dynamic(
  () =>
    import("@/app/tracker/components/income-modal").then((m) => m.IncomeModal),
  { ssr: false },
);

// The create pair plus the details pair, shared by the overview and the
// transactions page. isIncomeLike decides which details modal opens.
export function EventModals(args: {
  wallets: Wallet[];
  funds: Fund[];
  incomeShares: IncomeShareRow[];
  entryDefaults: EntryDefaults | undefined;
  /** Changes on every opening; remounts the modals so their forms start fresh. */
  modalKey: number;
  createTransactionOpen: boolean;
  onCreateTransactionOpenChange: (open: boolean) => void;
  createIncomeOpen: boolean;
  onCreateIncomeOpenChange: (open: boolean) => void;
  detailsEvent: TransactionEvent | null;
  onDetailsEventChange: (event: TransactionEvent | null) => void;
  onSaved: () => Promise<void>;
}) {
  const {
    wallets,
    funds,
    incomeShares,
    entryDefaults,
    modalKey,
    createTransactionOpen,
    onCreateTransactionOpenChange,
    createIncomeOpen,
    onCreateIncomeOpenChange,
    detailsEvent,
    onDetailsEventChange,
    onSaved,
  } = args;

  const detailsIsIncome = detailsEvent ? isIncomeLike(detailsEvent) : false;
  const detailsLocked = detailsEvent
    ? usesDeletedEntry(detailsEvent, { wallets, funds })
    : false;

  const closeDetails = (open: boolean) => {
    if (!open) onDetailsEventChange(null);
  };

  const afterDetails = async (message: string) => {
    toast.success(message);
    await onSaved();
    onDetailsEventChange(null);
  };

  return (
    <>
      <TransactionModal
        key={`create-transaction-${modalKey}`}
        open={createTransactionOpen}
        onOpenChange={onCreateTransactionOpenChange}
        wallets={wallets}
        funds={funds}
        defaults={entryDefaults}
        onSaved={async () => {
          toast.success("Transaction added");
          await onSaved();
        }}
      />

      <IncomeModal
        key={`create-income-${modalKey}`}
        open={createIncomeOpen}
        onOpenChange={onCreateIncomeOpenChange}
        onSharesChanged={onSaved}
        incomeShares={incomeShares}
        wallets={wallets}
        funds={funds}
        onSaved={async () => {
          toast.success("Income added");
          await onSaved();
        }}
      />

      <TransactionModal
        key={`details-transaction-${modalKey}`}
        open={Boolean(detailsEvent) && !detailsIsIncome}
        onOpenChange={closeDetails}
        wallets={wallets}
        funds={funds}
        initialEvent={detailsEvent}
        locked={detailsLocked}
        onSaved={() => afterDetails("Transaction saved")}
        onDeleted={() => afterDetails("Transaction deleted")}
      />

      <IncomeModal
        key={`details-income-${modalKey}`}
        open={Boolean(detailsEvent) && detailsIsIncome}
        onOpenChange={closeDetails}
        incomeShares={incomeShares}
        wallets={wallets}
        funds={funds}
        initialEvent={detailsEvent}
        locked={detailsLocked}
        onSaved={() => afterDetails("Income saved")}
        onDeleted={() => afterDetails("Income deleted")}
      />
    </>
  );
}
