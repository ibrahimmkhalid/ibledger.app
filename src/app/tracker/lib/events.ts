import type {
  Fund,
  TransactionEvent,
  TransactionLine,
  Wallet,
} from "@/app/tracker/types";
import { fmtAmount } from "@/app/tracker/lib/format";
import { holdsMoney } from "@/lib/money";

export function sumWalletDelta(children: TransactionEvent["children"]) {
  return children
    .filter((c) => c.walletId)
    .reduce((acc, c) => acc + Number(c.amount), 0);
}

export function sumFundDelta(children: TransactionEvent["children"]) {
  return children
    .filter((c) => c.fundId)
    .reduce((acc, c) => acc + Number(c.amount), 0);
}

export function computeEventDisplayAmount(ev: TransactionEvent) {
  if (ev.children.length === 0) {
    return Number(ev.amount);
  }

  const walletDelta = sumWalletDelta(ev.children);
  return walletDelta !== 0 ? walletDelta : sumFundDelta(ev.children);
}

export function computeEventWalletName(ev: TransactionEvent) {
  if (ev.children.length === 0) {
    return ev.walletName;
  }
  const walletNames = Array.from(
    new Set(ev.children.map((c) => c.walletName).filter(Boolean)),
  );
  if (walletNames.length === 1) return walletNames[0] ?? null;
  if (walletNames.length > 1) return "Multiple";
  return null;
}

export function computeEventFundName(ev: TransactionEvent) {
  if (ev.children.length === 0) {
    return ev.fundName;
  }
  if (ev.children.some((c) => c.incomePull !== null)) {
    return null;
  }
  const fundNames = Array.from(
    new Set(ev.children.map((c) => c.fundName).filter(Boolean)),
  );
  if (fundNames.length === 1) return fundNames[0] ?? null;
  if (fundNames.length > 1) return "Multiple";
  return null;
}

export function isIncomeLike(ev: TransactionEvent) {
  if (ev.children.length === 0) return false;

  // Income events are the only postings that carry a non-null incomePull.
  // Internal postings (eg. overdraft repayment) keep incomePull null.
  const allocations = ev.children.filter((c) => c.incomePull !== null);
  if (allocations.length === 0) return false;

  // Small amounts can split to $0.00 postings, so only negatives are out.
  return allocations.every((c) => Number(c.amount) >= 0);
}

type LiveEntries = { wallets: Pick<Wallet, "id">[]; funds: Pick<Fund, "id">[] };

type LineRefs = Pick<
  TransactionLine,
  "walletId" | "walletName" | "fundId" | "fundName"
>;

function isGone(id: number | null, liveIds: Set<number>) {
  return id !== null && !liveIds.has(id);
}

function liveIdSets(live: LiveEntries) {
  return {
    walletIds: new Set(live.wallets.map((w) => w.id)),
    fundIds: new Set(live.funds.map((f) => f.id)),
  };
}

export function usesDeletedEntry(ev: TransactionEvent, live: LiveEntries) {
  const { walletIds, fundIds } = liveIdSets(live);
  const lines: LineRefs[] = ev.children.length > 0 ? ev.children : [ev];
  return lines.some(
    (l) => isGone(l.walletId, walletIds) || isGone(l.fundId, fundIds),
  );
}

export function markDeletedEntries(
  events: TransactionEvent[],
  live: LiveEntries,
): TransactionEvent[] {
  const { walletIds, fundIds } = liveIdSets(live);
  const mark = <T extends LineRefs>(line: T): T => ({
    ...line,
    walletName:
      line.walletName && isGone(line.walletId, walletIds)
        ? `${line.walletName} (deleted)`
        : line.walletName,
    fundName:
      line.fundName && isGone(line.fundId, fundIds)
        ? `${line.fundName} (deleted)`
        : line.fundName,
  });
  return events.map((ev) => ({ ...mark(ev), children: ev.children.map(mark) }));
}

/**
 * Two opposite lines that differ in wallet, fund or both. Wallet first for a
 * fund move, so the line reads where the money sits, then what moved.
 */
export function eventMove(ev: TransactionEvent) {
  if (ev.children.length !== 2) return null;
  const [a, b] = ev.children;
  if (!holdsMoney(a.amount) || holdsMoney(a.amount + b.amount)) return null;

  const [from, to] = a.amount < 0 ? [a, b] : [b, a];
  const walletMove = from.walletId !== to.walletId;
  const fundMove = from.fundId !== to.fundId;
  if (!walletMove && !fundMove) return null;

  const fromWallet = from.walletName ?? "";
  const toWallet = to.walletName ?? "";
  const label =
    walletMove && fundMove
      ? `${fromWallet} · ${from.fundName ?? ""} → ${toWallet} · ${to.fundName ?? ""}`
      : walletMove
        ? `${fromWallet} → ${toWallet}`
        : `${fromWallet} · ${from.fundName ?? ""} → ${to.fundName ?? ""}`;

  return { amount: to.amount, label };
}

/** What went each way in a multi-line event that nets to zero, or null. */
export function zeroNetGross(ev: TransactionEvent) {
  if (ev.children.length === 0) return null;
  const net = ev.children.reduce((sum, c) => sum + Number(c.amount), 0);
  if (holdsMoney(net)) return null;
  const gross = ev.children.reduce(
    (sum, c) => sum + Math.max(0, Number(c.amount)),
    0,
  );
  return holdsMoney(gross) ? gross : null;
}

/**
 * The amount a card shows: what moved and where for a move, "±" what went
 * each way for anything else that nets to zero, otherwise the net.
 */
export function eventFigure(ev: TransactionEvent) {
  const move = eventMove(ev);
  if (move) {
    return { text: fmtAmount(move.amount), tone: null, route: move.label };
  }
  const gross = zeroNetGross(ev);
  if (gross !== null) {
    return { text: `±${fmtAmount(gross)}`, tone: null, route: null };
  }
  const net = computeEventDisplayAmount(ev);
  const tone = net < 0 ? "out" : isIncomeLike(ev) ? "income" : null;
  return { text: fmtAmount(net), tone, route: null };
}

/**
 * The event cut down to the lines a wallet or fund filter matches, so a
 * paycheck listed under one fund shows that fund's part. A move stays whole,
 * and so does an event with no line matching both filters.
 */
export function scopeToEntries(
  ev: TransactionEvent,
  scope: { walletIds: number[]; fundIds: number[] },
): TransactionEvent {
  const { walletIds, fundIds } = scope;
  if (walletIds.length === 0 && fundIds.length === 0) return ev;
  if (ev.children.length === 0 || eventMove(ev)) return ev;

  const matches = (id: number | null, ids: number[]) =>
    ids.length === 0 || (id !== null && ids.includes(id));
  const children = ev.children.filter(
    (c) => matches(c.walletId, walletIds) && matches(c.fundId, fundIds),
  );
  return children.length > 0 ? { ...ev, children } : ev;
}
