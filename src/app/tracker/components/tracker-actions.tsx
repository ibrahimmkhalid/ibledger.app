"use client";

import { CoinsIcon, PlusIcon, RefreshCwIcon } from "lucide-react";

import { UnavailableActionButton } from "@/app/tracker/components/unavailable-action-button";
import { Button } from "@/components/ui/button";
import type { IncomeShareRow } from "@/lib/income-shares";
import { cn } from "@/lib/utils";

/** The Refresh / Add transaction / Add income trio in both page headers. */
export function TrackerActions(props: {
  onRefresh: () => void;
  refreshing?: boolean;
  onAddTransaction: () => void;
  onAddIncome: () => void;
  incomeShares: IncomeShareRow[] | undefined;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="outline"
        onClick={props.onRefresh}
        disabled={props.disabled || props.refreshing}
        aria-label="Refresh"
      >
        <RefreshCwIcon className={cn(props.refreshing && "animate-spin")} />
        <span className="hidden sm:inline">Refresh</span>
      </Button>
      {/* Phones have the floating button instead. */}
      <Button
        onClick={props.onAddTransaction}
        disabled={props.disabled}
        className="hidden sm:inline-flex"
      >
        <PlusIcon />
        Add transaction
      </Button>
      {props.incomeShares?.length ? (
        <Button
          variant="outline"
          onClick={props.onAddIncome}
          disabled={props.disabled}
        >
          <CoinsIcon />
          Add income
        </Button>
      ) : (
        <UnavailableActionButton
          variant="outline"
          size="default"
          label="Add income"
          reason={
            props.incomeShares
              ? "Set your income shares on the Setup page first."
              : "Couldn't load income shares. Refresh to try again."
          }
        >
          <CoinsIcon />
          Add income
        </UnavailableActionButton>
      )}
    </div>
  );
}

/** Floating "Add transaction" button, mobile only, within one-handed reach. */
export function AddTransactionFab(props: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      aria-label="Add transaction"
      className="bg-primary text-primary-foreground hover:bg-primary/90 focus-visible:ring-ring fixed right-4 bottom-4 z-40 flex size-14 items-center justify-center rounded-full shadow-lg transition focus-visible:ring-2 focus-visible:outline-none sm:hidden"
    >
      <PlusIcon className="size-6" />
    </button>
  );
}
