"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";

import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { HowToUseGuide } from "@/app/how-to-use/guide";
import { apiJson } from "@/app/tracker/lib/api";
import {
  WalletModal,
  type WalletFormState,
} from "@/app/tracker/components/wallet-modal";
import { ResponsiveModal } from "@/app/tracker/components/responsive-modal";
import { useConfirm } from "@/app/tracker/components/confirm-dialog";
import { checkBootstrapOrRedirect } from "@/app/tracker/lib/bootstrap";
import { OnboardingSkeleton } from "@/app/tracker/components/loading-skeletons";
import { FieldError } from "@/app/tracker/components/field-error";
import { UnavailableActionButton } from "@/app/tracker/components/unavailable-action-button";
import {
  IncomeSharesGrid,
  ShareLeftPill,
} from "@/app/tracker/components/income-shares-grid";
import {
  STILL_GETS_INCOME_REASON,
  rowsEqual,
  totalShare,
  type IncomeShareRow,
} from "@/lib/income-shares";
import { holdsMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { Fund, Wallet } from "@/app/tracker/types";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  PencilIcon,
  PlusIcon,
  RefreshCwIcon,
  Trash2Icon,
} from "lucide-react";

const BRING_TO_HUNDRED_REASON = "Income shares must total 100%";

type FundFormState = {
  name: string;
};

function FundModal(args: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  initial?: FundFormState;
  busy: boolean;
  /** Rejecting shows the reason inline; the caller need not toast it. */
  onSave: (data: FundFormState) => void | Promise<void>;
}) {
  const { open, onOpenChange, title, initial, busy, onSave } = args;
  const [name, setName] = useState(initial?.name ?? "");
  const [nameError, setNameError] = useState<string | null>(null);
  const nameId = useId();
  const nameErrorId = useId();

  async function save() {
    if (!name.trim()) {
      setNameError("Give the fund a name");
      return;
    }
    setNameError(null);

    try {
      await onSave({ name });
    } catch (error) {
      setNameError(
        error instanceof Error ? error.message : "Couldn't save this fund",
      );
    }
  }

  return (
    <ResponsiveModal
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      desktopContentClassName="sm:max-w-[min(40rem,calc(100vw-2rem))]"
      renderBody={() => (
        <div className="grid gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor={nameId}>Name</Label>
            <Input
              id={nameId}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setNameError(null);
              }}
              placeholder="e.g. Groceries"
              aria-invalid={nameError ? true : undefined}
              aria-describedby={nameError ? nameErrorId : undefined}
              className={cn(nameError && "border-destructive")}
            />
            <FieldError id={nameErrorId} message={nameError} />
          </div>
        </div>
      )}
      onSubmit={() => void save()}
      renderFooter={() => (
        <Button type="submit" disabled={busy}>
          Save
        </Button>
      )}
    />
  );
}

export default function OnboardingPage() {
  const router = useRouter();
  const { confirm, confirmDialog } = useConfirm();

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // A first run opens on the guide, a revisit on setup. Decided once: refresh()
  // runs after every create and delete, so re-deciding would bounce the user
  // back to the guide mid-setup.
  const [step, setStep] = useState<"guide" | "setup">("setup");
  const stepDecided = useRef(false);

  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [funds, setFunds] = useState<Fund[]>([]);
  // null when the rows failed to load. Loaded once, so refresh() keeps the draft.
  const [savedShares, setSavedShares] = useState<IncomeShareRow[] | null>(null);
  const [draftShares, setDraftShares] = useState<IncomeShareRow[]>([]);
  const sharesRequested = useRef(false);

  const [createWalletOpen, setCreateWalletOpen] = useState(false);
  const [editWallet, setEditWallet] = useState<Wallet | null>(null);

  const [createFundOpen, setCreateFundOpen] = useState(false);
  const [editFund, setEditFund] = useState<Fund | null>(null);
  const [modalKey, setModalKey] = useState(0);

  function openCreateWallet() {
    setModalKey((n) => n + 1);
    setCreateWalletOpen(true);
  }

  function openEditWallet(wallet: Wallet) {
    setModalKey((n) => n + 1);
    setEditWallet(wallet);
  }

  function openCreateFund() {
    setModalKey((n) => n + 1);
    setCreateFundOpen(true);
  }

  function openEditFund(fund: Fund) {
    setModalKey((n) => n + 1);
    setEditFund(fund);
  }

  const draftTotal = totalShare(draftShares);
  const canFinish =
    wallets.length > 0 &&
    funds.length > 0 &&
    savedShares !== null &&
    draftTotal === 100;

  // A saved row blocks the delete on the server until the draft is saved at 100.
  function incomeDeleteReason(getsIncome: (row: IncomeShareRow) => boolean) {
    if (draftShares.some(getsIncome)) return STILL_GETS_INCOME_REASON;
    if (savedShares?.some(getsIncome) && draftTotal !== 100) {
      return BRING_TO_HUNDRED_REASON;
    }
    return null;
  }

  async function saveDraftShares() {
    const res = await apiJson<{ rows: IncomeShareRow[] }>(
      "/api/income-shares",
      { method: "PUT", body: JSON.stringify({ rows: draftShares }) },
    );
    setSavedShares(res.rows);
    setDraftShares(res.rows);
  }

  const loadShares = useCallback(async () => {
    try {
      const res = await apiJson<{ rows: IncomeShareRow[] }>(
        "/api/income-shares",
      );
      setSavedShares(res.rows);
      setDraftShares(res.rows);
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Failed to load income shares",
      );
    }
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);

    try {
      const boot = await checkBootstrapOrRedirect(router, {
        skipOnboarding: true,
      });
      if (!boot) return;

      if (!stepDecided.current) {
        stepDecided.current = true;
        setStep(boot.onboarding?.required ? "guide" : "setup");
      }

      const firstLoad = !sharesRequested.current;
      sharesRequested.current = true;

      const [walletsRes, fundsRes] = await Promise.all([
        apiJson<{ wallets: Wallet[] }>("/api/wallets"),
        apiJson<{ funds: Fund[] }>("/api/funds"),
        firstLoad ? loadShares() : null,
      ]);

      setWallets(walletsRes.wallets);
      setFunds(fundsRes.funds);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to load onboarding");
    } finally {
      setLoading(false);
    }
  }, [router, loadShares]);

  useEffect(() => {
    // The page fetches itself on the client, so the load flag is set here.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh]);

  // These rethrow instead of toasting: the modals show the reason next to the
  // field that caused it.
  async function createWallet(data: WalletFormState) {
    setBusy(true);
    try {
      await apiJson("/api/wallets", {
        method: "POST",
        body: JSON.stringify({ name: data.name }),
      });
      setCreateWalletOpen(false);
      toast.success("Wallet created");
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function updateWallet(wallet: Wallet, data: WalletFormState) {
    setBusy(true);
    try {
      await apiJson("/api/wallets", {
        method: "PATCH",
        body: JSON.stringify({ id: wallet.id, name: data.name }),
      });
      setEditWallet(null);
      toast.success("Wallet updated");
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function deleteWallet(wallet: Wallet) {
    const ok = await confirm({
      title: `Delete "${wallet.name}"?`,
      description: "Its past transactions stay. You can't undo this.",
      confirmLabel: "Delete wallet",
      destructive: true,
    });
    if (!ok) return;

    setBusy(true);
    try {
      if (savedShares?.some((row) => row.walletId === wallet.id)) {
        await saveDraftShares();
      }
      await apiJson("/api/wallets", {
        method: "DELETE",
        body: JSON.stringify({ id: wallet.id }),
      });
      toast.success("Wallet deleted");
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to delete wallet");
    } finally {
      setBusy(false);
    }
  }

  async function createFund(data: FundFormState) {
    setBusy(true);
    try {
      await apiJson("/api/funds", {
        method: "POST",
        body: JSON.stringify({ name: data.name }),
      });
      setCreateFundOpen(false);
      toast.success("Fund created");
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function updateFund(fund: Fund, data: FundFormState) {
    setBusy(true);
    try {
      await apiJson("/api/funds", {
        method: "PATCH",
        body: JSON.stringify({ id: fund.id, name: data.name }),
      });
      setEditFund(null);
      toast.success("Fund updated");
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function deleteFund(fund: Fund) {
    const ok = await confirm({
      title: `Delete "${fund.name}"?`,
      description: "Its past transactions stay. You can't undo this.",
      confirmLabel: "Delete fund",
      destructive: true,
    });
    if (!ok) return;

    setBusy(true);
    try {
      if (savedShares?.some((row) => row.fundId === fund.id)) {
        await saveDraftShares();
      }
      await apiJson("/api/funds", {
        method: "DELETE",
        body: JSON.stringify({ id: fund.id }),
      });
      toast.success("Fund deleted");
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to delete fund");
    } finally {
      setBusy(false);
    }
  }

  async function finishSetup() {
    if (savedShares && !rowsEqual(savedShares, draftShares)) {
      setBusy(true);
      try {
        await saveDraftShares();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Failed to save");
        return;
      } finally {
        setBusy(false);
      }
    }

    try {
      await apiJson("/api/onboard", {
        method: "POST",
        body: "{}",
      });
    } catch {
      // Do nothing
    } finally {
      router.push("/tracker");
    }
  }

  if (loading) {
    return <OnboardingSkeleton />;
  }

  if (step === "guide") {
    return (
      <div className="flex w-full flex-col gap-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-2xl font-semibold">Welcome to ibLedger</h1>
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={() => setStep("setup")}>
              Set up my ledger
              <ArrowRightIcon data-icon="inline-end" />
            </Button>
          </div>
        </div>

        <HowToUseGuide />

        <div className="border-border flex justify-end border-t pt-6">
          <Button onClick={() => setStep("setup")}>
            Set up my ledger
            <ArrowRightIcon data-icon="inline-end" />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {confirmDialog}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-semibold">Set up your ledger</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" onClick={() => setStep("guide")}>
            <ArrowLeftIcon data-icon="inline-start" />
            How it works
          </Button>
          {draftTotal !== 100 ? (
            <UnavailableActionButton
              variant="outline"
              size="default"
              label="Finish setup"
              reason={BRING_TO_HUNDRED_REASON}
            >
              Finish setup
              <ArrowRightIcon data-icon="inline-end" />
            </UnavailableActionButton>
          ) : (
            <Button
              onClick={() => void finishSetup()}
              disabled={busy || !canFinish}
            >
              Finish setup
              <ArrowRightIcon data-icon="inline-end" />
            </Button>
          )}
        </div>
      </div>

      <WalletModal
        key={`create-wallet-${modalKey}`}
        open={createWalletOpen}
        onOpenChange={setCreateWalletOpen}
        title="New wallet"
        busy={busy}
        onSave={createWallet}
      />

      <WalletModal
        key={`edit-wallet-${modalKey}`}
        open={Boolean(editWallet)}
        onOpenChange={(open: boolean) => {
          if (!open) setEditWallet(null);
        }}
        title="Edit wallet"
        initial={
          editWallet
            ? {
                name: editWallet.name,
              }
            : undefined
        }
        busy={busy}
        onSave={(data) => {
          if (!editWallet) return;
          return updateWallet(editWallet, data);
        }}
      />

      <FundModal
        key={`create-fund-${modalKey}`}
        open={createFundOpen}
        onOpenChange={setCreateFundOpen}
        title="New fund"
        busy={busy}
        onSave={createFund}
      />

      <FundModal
        key={`edit-fund-${modalKey}`}
        open={Boolean(editFund)}
        onOpenChange={(open: boolean) => {
          if (!open) setEditFund(null);
        }}
        title="Edit fund"
        initial={editFund ? { name: editFund.name } : undefined}
        busy={busy}
        onSave={(data) => {
          if (!editFund) return;
          return updateFund(editFund, data);
        }}
      />

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <CardTitle>Wallets</CardTitle>
            <Button onClick={openCreateWallet}>
              <PlusIcon />
              New wallet
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {wallets.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={2} className="text-muted-foreground">
                    No wallets yet.
                  </TableCell>
                </TableRow>
              ) : (
                wallets.map((w) => {
                  const deleteReason =
                    wallets.length <= 1
                      ? "Your last wallet can't be deleted"
                      : incomeDeleteReason((row) => row.walletId === w.id);

                  return (
                    <TableRow key={w.id}>
                      <TableCell className="font-medium">{w.name}</TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-2 sm:gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openEditWallet(w)}
                            disabled={busy}
                            aria-label={`Edit ${w.name}`}
                          >
                            <PencilIcon />
                          </Button>
                          {deleteReason ? (
                            <UnavailableActionButton
                              label={`Can't delete ${w.name}`}
                              reason={deleteReason}
                            >
                              <Trash2Icon />
                            </UnavailableActionButton>
                          ) : (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => void deleteWallet(w)}
                              disabled={busy}
                              aria-label={`Delete ${w.name}`}
                              className="text-muted-foreground hover:text-destructive"
                            >
                              <Trash2Icon />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <CardTitle>Funds</CardTitle>
            <Button onClick={openCreateFund}>
              <PlusIcon />
              New fund
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Savings</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {funds.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3} className="text-muted-foreground">
                    No funds yet.
                  </TableCell>
                </TableRow>
              ) : (
                funds.map((f) => (
                  <TableRow key={f.id}>
                    <TableCell className="font-medium">{f.name}</TableCell>
                    <TableCell>{f.isSavings ? "Yes" : "No"}</TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-2 sm:gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditFund(f)}
                          disabled={busy}
                          aria-label={`Edit ${f.name}`}
                        >
                          <PencilIcon />
                        </Button>
                        {f.isSavings
                          ? null
                          : (() => {
                              const deleteReason = holdsMoney(
                                Number(
                                  f.rawBalanceWithPending ??
                                    f.balanceWithPending,
                                ),
                              )
                                ? "Still holds money (including pending). Move it out and clear pending transactions first."
                                : incomeDeleteReason(
                                    (row) => row.fundId === f.id,
                                  );

                              if (!deleteReason) {
                                return (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => void deleteFund(f)}
                                    disabled={busy}
                                    aria-label={`Delete ${f.name}`}
                                    className="text-muted-foreground hover:text-destructive"
                                  >
                                    <Trash2Icon />
                                  </Button>
                                );
                              }

                              return (
                                <UnavailableActionButton
                                  label={`Can't delete ${f.name}`}
                                  reason={deleteReason}
                                >
                                  <Trash2Icon />
                                </UnavailableActionButton>
                              );
                            })()}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <CardTitle>Income shares</CardTitle>
            {savedShares === null && (
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground text-xs">
                  Out of date
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void loadShares()}
                  disabled={busy}
                >
                  <RefreshCwIcon />
                  Refresh
                </Button>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <IncomeSharesGrid
            funds={funds}
            wallets={wallets}
            rows={draftShares}
            disabled={busy || savedShares === null}
            onChange={setDraftShares}
          />
          <ShareLeftPill rows={draftShares} className="self-start" />
        </CardContent>
      </Card>
    </div>
  );
}
