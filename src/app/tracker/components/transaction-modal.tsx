"use client";

import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { ResponsiveModal } from "@/app/tracker/components/responsive-modal";
import { AmountInput } from "@/app/tracker/components/amount-input";
import { useConfirm } from "@/app/tracker/components/confirm-dialog";
import { apiJson } from "@/app/tracker/lib/api";
import { eventFigure, eventMove } from "@/app/tracker/lib/events";
import { useBusy } from "@/app/tracker/components/use-busy";
import {
  fmtAmount,
  fmtDateShort,
  isoToday,
  toDateInputValue,
} from "@/app/tracker/lib/format";
import { cn } from "@/lib/utils";
import type { Fund, TransactionEvent, Wallet } from "@/app/tracker/types";
import type { EntryDefaults } from "@/lib/entry-defaults";

import { Trash2Icon } from "lucide-react";

type Direction = "out" | "in";

type LineDraft = {
  key: string;
  transactionId: number | null;
  walletId: string;
  fundId: string;
  description: string;
  direction: Direction;
  amount: string; // absolute
  isPending: boolean;
};

const DIRECTIONS: { value: Direction; label: string }[] = [
  { value: "out", label: "Out" },
  { value: "in", label: "In" },
];

type Mode = "transaction" | "move";

const MODES: { value: Mode; label: string }[] = [
  { value: "transaction", label: "Transaction" },
  { value: "move", label: "Move" },
];

function SegmentedToggle<T extends string>(args: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  disabled: boolean;
}) {
  return (
    <div
      role="group"
      aria-label={args.label}
      className="border-input bg-input/20 dark:bg-input/30 inline-flex h-10 w-fit shrink-0 items-center gap-0.5 rounded-md border p-0.5 sm:pointer-fine:h-7"
    >
      {args.options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={args.value === option.value}
          onClick={() => args.onChange(option.value)}
          disabled={args.disabled}
          className={cn(
            "flex h-full items-center rounded-sm px-2 text-sm font-medium transition-colors md:pointer-fine:text-xs",
            args.value === option.value
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function EntrySelect(args: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { id: number; name: string }[];
  disabled: boolean;
}) {
  return (
    <Select
      value={args.value}
      onValueChange={args.onChange}
      disabled={args.disabled}
    >
      <SelectTrigger aria-label={args.label} className="w-full min-w-0">
        <SelectValue placeholder="-" />
      </SelectTrigger>
      <SelectContent>
        {args.options.map((o) => (
          <SelectItem key={o.id} value={String(o.id)}>
            {o.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

type MoveDraft = {
  fromWalletId: string;
  fromFundId: string;
  toWalletId: string;
  toFundId: string;
  amount: string;
  isPending: boolean;
  /** An edited move's lines, so their ids and descriptions carry over. */
  from?: LineDraft;
  to?: LineDraft;
};

function moveLines(move: MoveDraft): LineDraft[] {
  return [
    {
      ...(move.from ?? defaultLineDraft()),
      walletId: move.fromWalletId,
      fundId: move.fromFundId,
      direction: "out",
      amount: move.amount,
      isPending: move.isPending,
    },
    {
      ...(move.to ?? defaultLineDraft()),
      walletId: move.toWalletId,
      fundId: move.toFundId,
      direction: "in",
      amount: move.amount,
      isPending: move.isPending,
    },
  ];
}

function initialMove(
  lines: LineDraft[],
  isMove: boolean,
  wallets: Wallet[],
  funds: Fund[],
  defaults: EntryDefaults | undefined,
): MoveDraft {
  const from = lines.find((l) => l.direction === "out");
  const to = lines.find((l) => l.direction === "in");
  if (isMove && from && to) {
    return {
      fromWalletId: from.walletId,
      fromFundId: from.fundId,
      toWalletId: to.walletId,
      toFundId: to.fundId,
      amount: from.amount,
      isPending: from.isPending,
      from,
      to,
    };
  }

  const [first] = initialLineDrafts(null, wallets, funds, defaults);
  // To starts on another wallet, or on another fund when there's one wallet.
  const otherWallet = wallets.find((w) => String(w.id) !== first.walletId);
  const otherFund = funds.find((f) => String(f.id) !== first.fundId);
  return {
    fromWalletId: first.walletId,
    fromFundId: first.fundId,
    toWalletId: otherWallet ? String(otherWallet.id) : first.walletId,
    toFundId: otherWallet || !otherFund ? first.fundId : String(otherFund.id),
    amount: "",
    isPending: false,
  };
}

function makeKey() {
  return String(Math.random()).slice(2);
}

function defaultLineDraft(args?: Partial<Omit<LineDraft, "key">>): LineDraft {
  return {
    key: makeKey(),
    transactionId: args?.transactionId ?? null,
    walletId: args?.walletId ?? "",
    fundId: args?.fundId ?? "",
    description: args?.description ?? "",
    direction: args?.direction ?? "out",
    amount: args?.amount ?? "",
    isPending: args?.isPending ?? true,
  };
}

function initialLineDrafts(
  initialEvent: TransactionEvent | null | undefined,
  wallets: Wallet[],
  funds: Fund[],
  defaults: EntryDefaults | undefined,
): LineDraft[] {
  if (initialEvent) {
    const eventLines =
      initialEvent.children.length > 0
        ? initialEvent.children
        : [
            {
              id: initialEvent.id,
              walletId: initialEvent.walletId,
              fundId: initialEvent.fundId,
              description: initialEvent.description,
              amount: initialEvent.amount,
              isPending: initialEvent.isPending,
              incomePull: initialEvent.incomePull,
            },
          ];

    return eventLines.map((l) => {
      const n = Number(l.amount);
      const direction: Direction = n < 0 ? "out" : "in";
      const abs = Math.abs(n);
      return defaultLineDraft({
        transactionId: l.id,
        walletId: l.walletId ? String(l.walletId) : "",
        fundId: l.fundId ? String(l.fundId) : "",
        description:
          initialEvent.children.length > 0 ? (l.description ?? "") : "",
        direction,
        amount: abs ? String(Math.round(abs * 100)) : "",
        isPending: Boolean(l.isPending),
      });
    });
  }

  const defaultWalletId = defaults?.walletId ?? wallets[0]?.id;
  const preferredFundId =
    defaults?.fundId ??
    funds.find((f) => !f.isSavings)?.id ??
    funds.find((f) => f.isSavings)?.id;

  return [
    defaultLineDraft({
      walletId: defaultWalletId ? String(defaultWalletId) : "",
      fundId: preferredFundId ? String(preferredFundId) : "",
      direction: "out",
      amount: "",
      isPending: true,
    }),
  ];
}

export function TransactionModal(args: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  wallets: Wallet[];
  funds: Fund[];
  initialEvent?: TransactionEvent | null;
  /** Where a new transaction's first line starts. */
  defaults?: EntryDefaults;
  locked?: boolean;
  onSaved?: () => void | Promise<void>;
  onDeleted?: () => void | Promise<void>;
}) {
  const {
    open,
    onOpenChange,
    wallets,
    funds,
    initialEvent,
    defaults,
    locked,
    onSaved,
    onDeleted,
  } = args;

  const { busy, error, clearError, runWithBusy } = useBusy();
  const { confirm, confirmDialog } = useConfirm();
  const [editing, setEditing] = useState(false);

  // A move whose two lines differ in pending status edits as lines.
  const [lineA, lineB] = initialEvent?.children ?? [];
  const isMove = Boolean(
    initialEvent &&
    eventMove(initialEvent) &&
    lineA?.isPending === lineB?.isPending,
  );
  // The draft as the dialog opens; Cancel goes back to it.
  const startDraft = () => {
    const lines = initialLineDrafts(initialEvent, wallets, funds, defaults);
    return {
      occurredAt: initialEvent
        ? toDateInputValue(initialEvent.occurredAt)
        : isoToday(),
      description: initialEvent?.description ?? "",
      lines,
      mode: (isMove ? "move" : "transaction") as Mode,
      move: initialMove(lines, isMove, wallets, funds, defaults),
    };
  };
  const [start] = useState(startDraft);
  const [occurredAt, setOccurredAt] = useState(start.occurredAt);
  const [description, setDescription] = useState(start.description);
  const dateId = useId();
  const descriptionId = useId();
  const [lines, setLines] = useState<LineDraft[]>(start.lines);
  const [mode, setMode] = useState<Mode>(start.mode);
  const [move, setMove] = useState<MoveDraft>(start.move);

  function cancelEdit() {
    const fresh = startDraft();
    setOccurredAt(fresh.occurredAt);
    setDescription(fresh.description);
    setLines(fresh.lines);
    setMode(fresh.mode);
    setMove(fresh.move);
    clearError();
    setEditing(false);
  }
  const moveAmountId = useId();
  const movePendingId = useId();

  function patchMove(patch: Partial<MoveDraft>) {
    setMove((prev) => ({ ...prev, ...patch }));
  }

  function patchLine(key: string, patch: Partial<LineDraft>) {
    setLines((prev) =>
      prev.map((l) => (l.key === key ? { ...l, ...patch } : l)),
    );
  }

  // A lone line has no description box, so its text moves up or is dropped.
  function removeLine(key: string) {
    const rest = lines.filter((l) => l.key !== key);
    if (rest.length !== 1) {
      setLines(rest);
      return;
    }
    if (!description.trim()) setDescription(rest[0].description);
    setLines([{ ...rest[0], description: "" }]);
  }

  function addLine() {
    setLines((prev) => {
      const last = prev[prev.length - 1];
      return [
        ...prev,
        defaultLineDraft({
          walletId: last?.walletId ?? "",
          fundId: last?.fundId ?? "",
          direction: last?.direction ?? "out",
          isPending: last?.isPending ?? true,
        }),
      ];
    });
  }

  function parseLinesForApi() {
    if (
      mode === "move" &&
      move.fromWalletId === move.toWalletId &&
      move.fromFundId === move.toFundId
    ) {
      throw new Error("From and To can't match");
    }

    const activeLines = mode === "move" ? moveLines(move) : lines;
    const parsed = activeLines.map((l) => {
      const abs = Number(l.amount) / 100;
      if (Number.isNaN(abs) || abs <= 0) {
        throw new Error("Every line needs an amount above $0");
      }

      const walletId = l.walletId ? Number(l.walletId) : null;
      const fundId = l.fundId ? Number(l.fundId) : null;
      const transactionId = l.transactionId ? Number(l.transactionId) : null;

      if (walletId === null || fundId === null) {
        throw new Error("Every line needs a wallet and a fund");
      }

      const signedAmount = l.direction === "out" ? -abs : abs;

      const description =
        activeLines.length > 1 && l.description.trim()
          ? l.description.trim()
          : null;

      return {
        transactionId,
        walletId,
        fundId,
        description,
        amount: signedAmount,
        isPending: Boolean(l.isPending),
      };
    });

    if (parsed.length === 0) {
      throw new Error("Add at least one line");
    }

    const eventIsPending = parsed.some((l) => l.isPending);

    return { lines: parsed, eventIsPending };
  }

  async function saveCreate() {
    await runWithBusy(async () => {
      const { lines: parsedLines, eventIsPending } = parseLinesForApi();
      await apiJson("/api/transactions", {
        method: "POST",
        body: JSON.stringify({
          type: "expense",
          occurredAt,
          description,
          isPending: eventIsPending,
          lines: parsedLines,
        }),
      });
      await onSaved?.();
      onOpenChange(false);
    }, "Couldn't save");
  }

  async function saveEdit() {
    if (!initialEvent) return;

    await runWithBusy(async () => {
      const { lines: parsedLines, eventIsPending } = parseLinesForApi();
      await apiJson(`/api/transactions/${initialEvent.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          type: "expense",
          occurredAt,
          description,
          isPending: eventIsPending,
          lines: parsedLines,
        }),
      });
      await onSaved?.();
    }, "Couldn't save");
  }

  async function deleteEvent() {
    if (!initialEvent) return;

    const ok = await confirm({
      title: "Delete this transaction?",
      description: "This can't be undone.",
      confirmLabel: "Delete transaction",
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
    ? "Add transaction"
    : editing
      ? "Edit transaction"
      : "Transaction details";

  const readOnly = Boolean(initialEvent) && !editing;
  const figure = initialEvent ? eventFigure(initialEvent) : null;

  const breakdown =
    initialEvent && initialEvent.children.length > 0
      ? initialEvent.children
      : initialEvent
        ? [
            {
              id: initialEvent.id,
              walletName: initialEvent.walletName,
              fundName: initialEvent.fundName,
              description: initialEvent.description,
              amount: initialEvent.amount,
              isPending: initialEvent.isPending,
            },
          ]
        : [];

  // What the transaction adds up to: "out" lines count against "in" ones, so a
  // several-line entry has a single net figure the user can check as they type.
  const draftTotal = lines.reduce((acc, line) => {
    const abs = Number(line.amount) / 100;
    if (!Number.isFinite(abs)) return acc;
    return acc + (line.direction === "out" ? -abs : abs);
  }, 0);

  const breakdownTotal = breakdown.reduce(
    (acc, child) => acc + Number(child.amount),
    0,
  );

  function renderTotalRow(label: string, total: number) {
    return (
      <div className="mt-3 flex items-baseline justify-between gap-3 border-t pt-2">
        <span className="text-sm font-medium">{label}</span>
        <span
          className={cn(
            "text-sm font-semibold tabular-nums",
            total < 0 && "text-destructive",
          )}
        >
          {fmtAmount(total)}
        </span>
      </div>
    );
  }

  function renderBreakdown(isMobile: boolean) {
    if (!initialEvent || editing) return null;

    const multiLine = initialEvent.children.length > 0;
    const subtitle = multiLine
      ? `${initialEvent.children.length} lines`
      : "Single line";

    if (isMobile) {
      return (
        <div className="mt-4 rounded-md border p-3">
          <div className="text-sm font-medium">Breakdown</div>
          <div className="text-muted-foreground text-xs">{subtitle}</div>
          <div className="mt-3 flex flex-col gap-2">
            {breakdown.map((c) => {
              const n = Number(c.amount);
              const dir: Direction = n < 0 ? "out" : "in";
              const wallet = c.walletName ?? "";
              const fund = c.fundName ?? "";
              const titleLine =
                wallet && fund
                  ? `${wallet} · ${fund}`
                  : wallet || fund || "(unassigned)";
              return (
                <div key={c.id} className="rounded-md border px-2 py-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">
                        {titleLine}
                      </div>
                      {multiLine && (
                        <div className="text-muted-foreground truncate text-xs">
                          {c.description ?? ""}
                        </div>
                      )}
                      <div className="text-muted-foreground mt-1 text-[11px] capitalize">
                        {dir}
                        {c.isPending ? " · pending" : ""}
                      </div>
                    </div>
                    <div className="text-right text-sm tabular-nums">
                      <span className={n < 0 ? "text-destructive" : ""}>
                        {fmtAmount(Math.abs(n))}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          {renderTotalRow("Net total", breakdownTotal)}
        </div>
      );
    }

    return (
      <div className="rounded-md border p-3">
        <div className="text-sm font-medium">Breakdown</div>
        <div className="text-muted-foreground text-xs">{subtitle}</div>
        <div className="mt-3">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-2/12 min-w-0">Wallet</TableHead>
                <TableHead className="w-2/12 min-w-0">Fund</TableHead>
                {multiLine && <TableHead>Description</TableHead>}
                <TableHead className="w-1/12 min-w-0">Direction</TableHead>
                <TableHead className="w-2/12 min-w-0 text-right">
                  Amount
                </TableHead>
                <TableHead className="w-1/24 min-w-0">Pending</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {breakdown.map((c) => {
                const n = Number(c.amount);
                const dir: Direction = n < 0 ? "out" : "in";
                return (
                  <TableRow key={c.id}>
                    <TableCell>{c.walletName ?? ""}</TableCell>
                    <TableCell>{c.fundName ?? ""}</TableCell>
                    {multiLine && <TableCell>{c.description ?? ""}</TableCell>}
                    <TableCell className="capitalize">{dir}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      <span className={n < 0 ? "text-destructive" : ""}>
                        {fmtAmount(Math.abs(n))}
                      </span>
                    </TableCell>
                    <TableCell>{c.isPending ? "Yes" : "No"}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        {renderTotalRow("Net total", breakdownTotal)}
      </div>
    );
  }

  function renderMoveForm(isMobile: boolean) {
    const side = (
      label: string,
      walletId: string,
      fundId: string,
      onChange: (patch: { walletId?: string; fundId?: string }) => void,
    ) => (
      <div className="flex flex-col gap-2">
        <div className="text-xs/relaxed leading-none font-medium">{label}</div>
        <div className="grid grid-cols-2 gap-2">
          <EntrySelect
            label={`${label} wallet`}
            value={walletId}
            onChange={(next) => onChange({ walletId: next })}
            options={wallets}
            disabled={busy}
          />
          <EntrySelect
            label={`${label} fund`}
            value={fundId}
            onChange={(next) => onChange({ fundId: next })}
            options={funds}
            disabled={busy}
          />
        </div>
      </div>
    );

    return (
      <div className={cn("grid gap-4", isMobile && "mt-3 gap-3")}>
        <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
          {side("From", move.fromWalletId, move.fromFundId, (p) =>
            patchMove({
              fromWalletId: p.walletId ?? move.fromWalletId,
              fromFundId: p.fundId ?? move.fromFundId,
            }),
          )}
          {side("To", move.toWalletId, move.toFundId, (p) =>
            patchMove({
              toWalletId: p.walletId ?? move.toWalletId,
              toFundId: p.fundId ?? move.toFundId,
            }),
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor={moveAmountId}>Amount</Label>
            <AmountInput
              id={moveAmountId}
              value={move.amount}
              onValueChange={(amount) => patchMove({ amount })}
              placeholder="$0.00"
              disabled={busy}
              autoFocus
            />
          </div>
          <div className="flex items-center justify-between gap-2 self-end rounded-md border px-3 py-2">
            <Label htmlFor={movePendingId}>Pending</Label>
            <Switch
              id={movePendingId}
              checked={move.isPending}
              onCheckedChange={(isPending) => patchMove({ isPending })}
              disabled={busy}
            />
          </div>
        </div>
      </div>
    );
  }

  function renderLinesEditor(isMobile: boolean) {
    if (initialEvent && !editing) return null;

    const multi = lines.length > 1;

    const amountControl = (l: LineDraft, index: number) => (
      <div className="flex min-w-0 items-center gap-2">
        <SegmentedToggle
          label={`Direction for line ${index + 1}`}
          options={DIRECTIONS}
          value={l.direction}
          onChange={(direction) => patchLine(l.key, { direction })}
          disabled={busy}
        />
        <AmountInput
          aria-label={`Amount for line ${index + 1}`}
          value={l.amount}
          onValueChange={(amount) => patchLine(l.key, { amount })}
          placeholder="$0.00"
          disabled={busy}
          autoFocus={!initialEvent && index === 0}
        />
      </div>
    );

    const walletSelect = (l: LineDraft, index: number) => (
      <EntrySelect
        label={`Wallet for line ${index + 1}`}
        value={l.walletId}
        onChange={(walletId) => patchLine(l.key, { walletId })}
        options={wallets}
        disabled={busy}
      />
    );

    const fundSelect = (l: LineDraft, index: number) => (
      <EntrySelect
        label={`Fund for line ${index + 1}`}
        value={l.fundId}
        onChange={(fundId) => patchLine(l.key, { fundId })}
        options={funds}
        disabled={busy}
      />
    );

    const descriptionInput = (l: LineDraft, index: number) => (
      <Input
        value={l.description}
        onChange={(e) => patchLine(l.key, { description: e.target.value })}
        aria-label={`Description for line ${index + 1}`}
        placeholder="Optional"
        disabled={busy}
      />
    );

    const pendingSwitch = (l: LineDraft, index: number) => (
      <Switch
        checked={l.isPending}
        onCheckedChange={(checked) => patchLine(l.key, { isPending: checked })}
        aria-label={`Pending for line ${index + 1}`}
        disabled={busy}
      />
    );

    const removeButton = (l: LineDraft, index: number) => (
      <Button
        type="button"
        variant="outline"
        size={isMobile ? "sm" : "default"}
        onClick={() => removeLine(l.key)}
        aria-label={`Remove line ${index + 1}`}
        disabled={busy}
      >
        <Trash2Icon />
      </Button>
    );

    const header = (
      <div className="flex items-center justify-between gap-3">
        <div className="text-sm font-medium">Lines</div>
        <Button
          type="button"
          variant="outline"
          size={isMobile ? "sm" : "default"}
          onClick={addLine}
          disabled={busy}
        >
          Add line
        </Button>
      </div>
    );

    if (isMobile) {
      return (
        <div className="mt-4">
          {header}
          <div className="mt-3 flex flex-col gap-2">
            {lines.map((l, index) => (
              <div
                key={l.key}
                className="flex flex-col gap-2 rounded-md border p-2"
              >
                {amountControl(l, index)}
                <div className="grid grid-cols-2 gap-2">
                  {walletSelect(l, index)}
                  {fundSelect(l, index)}
                </div>
                {multi && descriptionInput(l, index)}
                <div className="flex items-center justify-between gap-2">
                  {/* The label is the hit area: 44px tall, not the 16px switch. */}
                  <label className="flex min-h-11 items-center gap-2">
                    <span className="text-muted-foreground text-xs">
                      Pending
                    </span>
                    {pendingSwitch(l, index)}
                  </label>
                  {multi && removeButton(l, index)}
                </div>
              </div>
            ))}
          </div>
          {multi && renderTotalRow("Net total", draftTotal)}
        </div>
      );
    }

    return (
      <div className="space-y-3">
        {header}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-3/12 min-w-0">Amount</TableHead>
              <TableHead className="w-2/12 min-w-0">Wallet</TableHead>
              <TableHead className="w-2/12 min-w-0">Fund</TableHead>
              {multi && <TableHead>Description</TableHead>}
              <TableHead className="w-1/24 min-w-0">Pending</TableHead>
              {multi && <TableHead className="w-1/24 min-w-0"></TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {lines.map((l, index) => (
              <TableRow key={l.key}>
                <TableCell>{amountControl(l, index)}</TableCell>
                <TableCell>{walletSelect(l, index)}</TableCell>
                <TableCell>{fundSelect(l, index)}</TableCell>
                {multi && <TableCell>{descriptionInput(l, index)}</TableCell>}
                <TableCell>
                  <div className="flex items-center justify-center">
                    {pendingSwitch(l, index)}
                  </div>
                </TableCell>
                {multi && <TableCell>{removeButton(l, index)}</TableCell>}
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {multi && renderTotalRow("Net total", draftTotal)}
      </div>
    );
  }

  return (
    <>
      {confirmDialog}
      <ResponsiveModal
        open={open}
        onOpenChange={onOpenChange}
        title={title}
        desktopContentClassName="sm:max-w-[min(56rem,calc(100vw-2rem))]"
        desktopFooterClassName="flex items-center justify-between gap-2"
        renderBody={({ isMobile }) => (
          <>
            {!readOnly && (!initialEvent || isMove) && (
              <SegmentedToggle
                label="Kind"
                options={MODES}
                value={mode}
                onChange={(next) => {
                  setMode(next);
                  clearError();
                }}
                disabled={busy}
              />
            )}

            {readOnly && initialEvent ? (
              <div className={cn("flex flex-col gap-0.5", isMobile && "mt-3")}>
                <div className="flex items-baseline justify-between gap-3">
                  <div className="min-w-0 truncate text-sm font-medium">
                    {initialEvent.description ?? "(no description)"}
                  </div>
                  <div
                    className={cn(
                      "text-sm whitespace-nowrap tabular-nums",
                      figure?.tone === "out" && "text-destructive",
                      figure?.tone === "income" && "text-income",
                    )}
                  >
                    {figure?.text}
                  </div>
                </div>
                <div className="text-muted-foreground text-xs">
                  {[
                    fmtDateShort(initialEvent.occurredAt),
                    figure?.route,
                    initialEvent.isPending && "Pending",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </div>
              </div>
            ) : (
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
                    placeholder="e.g. Grocery run"
                  />
                </div>
              </div>
            )}
            {renderBreakdown(isMobile)}
            {readOnly
              ? null
              : mode === "move"
                ? renderMoveForm(isMobile)
                : renderLinesEditor(isMobile)}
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
