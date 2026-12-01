"use client";

import { useCallback, useEffect, useState } from "react";

import { useRouter } from "next/navigation";
import { toast } from "sonner";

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

export default function SetupPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [funds, setFunds] = useState<Fund[]>([]);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  // Bumping this remounts FundsCard, which is how its draft is reseeded.
  const [fundsVersion, setFundsVersion] = useState(0);
  const [fundsDirty, setFundsDirty] = useState(false);
  // null when the rows failed to load.
  const [savedShares, setSavedShares] = useState<IncomeShareRow[] | null>(null);
  const [draftShares, setDraftShares] = useState<IncomeShareRow[]>([]);

  // Both reloads report whether they landed. Remounting on a failed reload
  // would reseed the card from data the save already superseded.
  const loadFunds = useCallback(async () => {
    try {
      const res = await apiJson<{ funds: Fund[] }>("/api/funds");
      setFunds(res.funds);
      setFundsVersion((n) => n + 1);
      setFundsDirty(false);
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to load funds");
      return false;
    }
  }, []);

  const loadWallets = useCallback(async () => {
    try {
      const res = await apiJson<{ wallets: Wallet[] }>("/api/wallets");
      setWallets(res.wallets);
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to load wallets");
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
        e instanceof Error ? e.message : "Failed to load income shares",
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
      const ready = await checkBootstrapOrRedirect(router);
      if (!ready) {
        redirected = true;
        return;
      }
      await Promise.all([loadFunds(), loadWallets(), loadShares()]);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to load setup");
    } finally {
      if (!redirected) setLoading(false);
    }
  }, [router, loadFunds, loadWallets, loadShares]);

  useEffect(() => {
    // The page fetches itself on the client, so the load flag is set here.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  if (loading) {
    return <SetupSkeleton />;
  }

  const sharesDirty =
    savedShares !== null && !rowsEqual(savedShares, draftShares);
  setUnsavedChanges(fundsDirty || sharesDirty);

  const sharedRows = [...(savedShares ?? []), ...draftShares];
  const incomeFundIds = new Set(sharedRows.map((row) => row.fundId));
  const incomeWalletIds = new Set(sharedRows.map((row) => row.walletId));

  function saveShares(rows: IncomeShareRow[]) {
    setSavedShares(rows);
    setDraftShares(rows);
  }

  return (
    <div ref={clearUnsavedOnUnmount} className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Setup</h1>

      <FundsCard
        key={fundsVersion}
        serverFunds={funds}
        incomeFundIds={incomeFundIds}
        draftShares={draftShares}
        dirty={fundsDirty}
        onDirtyChange={setFundsDirty}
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
        fundsDirty={fundsDirty}
      />
    </div>
  );
}
