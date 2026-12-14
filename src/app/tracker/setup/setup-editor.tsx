"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";

import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { refreshOnUndo } from "@/app/tracker/lib/pending";
import { apiJson } from "@/app/tracker/lib/api";
import { checkBootstrapOrRedirect } from "@/app/tracker/lib/bootstrap";
import { SetupSkeleton } from "@/app/tracker/components/loading-skeletons";
import { FundsCard } from "@/app/tracker/setup/funds-card";
import { IncomeSharesCard } from "@/app/tracker/setup/income-shares-card";
import { WalletsCard } from "@/app/tracker/setup/wallets-card";
import type { Fund, Wallet } from "@/app/tracker/types";
import {
  clearUnsavedOnUnmount,
  setUnsavedChanges,
} from "@/app/tracker/lib/unsaved";
import { rowsEqual, type IncomeShareRow } from "@/lib/income-shares";

/**
 * The Setup page body, which onboarding renders too. Onboarding has already
 * run the bootstrap check, so it skips this one.
 */
export function SetupEditor(args: {
  title: string;
  onboarding?: boolean;
  actions?: (state: { sharesDirty: boolean }) => ReactNode;
}) {
  const { title, onboarding, actions } = args;
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [funds, setFunds] = useState<Fund[]>([]);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  // null when the rows failed to load.
  const [savedShares, setSavedShares] = useState<IncomeShareRow[] | null>(null);
  const [draftShares, setDraftShares] = useState<IncomeShareRow[]>([]);

  // Each loader reports whether it landed, so a card can mark itself stale.
  const loadFunds = useCallback(async () => {
    try {
      const res = await apiJson<{ funds: Fund[] }>("/api/funds");
      setFunds(res.funds);
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't load funds");
      return false;
    }
  }, []);

  const loadWallets = useCallback(async () => {
    try {
      const res = await apiJson<{ wallets: Wallet[] }>("/api/wallets");
      setWallets(res.wallets);
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't load wallets");
      return false;
    }
  }, []);

  const loadShares = useCallback(async () => {
    try {
      const res = await apiJson<{ rows: IncomeShareRow[] }>(
        "/api/income-shares",
      );
      setSavedShares(res.rows);
      setDraftShares(res.rows);
      return true;
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Couldn't load income shares",
      );
      setSavedShares(null);
      return false;
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    // When bootstrap redirects, keep the skeleton up until navigation lands;
    // clearing it would flash an empty setup page mid-redirect.
    let redirected = false;
    try {
      const ready = onboarding || (await checkBootstrapOrRedirect(router));
      if (!ready) {
        redirected = true;
        return;
      }
      const [fundsReady, walletsReady] = await Promise.all([
        loadFunds(),
        loadWallets(),
        loadShares(),
      ]);
      setLoadFailed(!fundsReady || !walletsReady);
    } catch (e) {
      setLoadFailed(true);
      toast.error(e instanceof Error ? e.message : "Couldn't load setup");
    } finally {
      if (!redirected) setLoading(false);
    }
  }, [router, onboarding, loadFunds, loadWallets, loadShares]);

  useEffect(() => {
    // The page fetches itself on the client, so the load flag is set here.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  if (loading) {
    return <SetupSkeleton />;
  }

  if (loadFailed) {
    return (
      <Button variant="outline" onClick={() => void load()}>
        Retry setup
      </Button>
    );
  }

  const sharesDirty =
    savedShares !== null && !rowsEqual(savedShares, draftShares);
  setUnsavedChanges(sharesDirty);

  const sharedRows = [...(savedShares ?? []), ...draftShares];
  const incomeFundIds = new Set(sharedRows.map((row) => row.fundId));
  const incomeWalletIds = new Set(sharedRows.map((row) => row.walletId));

  function saveShares(rows: IncomeShareRow[]) {
    setSavedShares(rows);
    setDraftShares(rows);
  }

  return (
    <div ref={clearUnsavedOnUnmount} className="flex flex-col gap-6">
      <div
        ref={refreshOnUndo(() => {
          void loadFunds();
          void loadWallets();
        })}
        className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <h1 className="text-2xl font-semibold">{title}</h1>
        {actions?.({ sharesDirty })}
      </div>

      <FundsCard
        funds={funds}
        incomeFundIds={incomeFundIds}
        onReload={loadFunds}
      />
      <WalletsCard
        wallets={wallets}
        incomeWalletIds={incomeWalletIds}
        onReload={loadWallets}
      />
      <IncomeSharesCard
        funds={funds}
        wallets={wallets}
        savedShares={savedShares}
        draftShares={draftShares}
        onDraftChange={setDraftShares}
        onSaved={saveShares}
        onRefresh={loadShares}
      />
    </div>
  );
}
