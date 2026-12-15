import { describe, expect, it } from "vitest";

import type { TransactionEvent, TransactionLine } from "@/app/tracker/types";
import {
  computeEventDisplayAmount,
  computeEventFundName,
  computeEventWalletName,
  eventMove,
  isIncomeLike,
  markDeletedEntries,
  scopeToEntries,
  usesDeletedEntry,
  zeroNetGross,
} from "@/app/tracker/lib/events";

const line = (over: Partial<TransactionLine>): TransactionLine => ({
  id: 1,
  parentId: 10,
  occurredAt: "2026-01-12T00:00:00.000Z",
  description: null,
  isPending: false,
  amount: 0,
  incomePull: null,
  walletId: null,
  walletName: null,
  fundId: null,
  fundName: null,
  ...over,
});

const event = (over: Partial<TransactionEvent>): TransactionEvent => ({
  id: 10,
  occurredAt: "2026-01-12T00:00:00.000Z",
  description: null,
  amount: 0,
  isPosting: false,
  isPending: false,
  incomePull: null,
  walletId: null,
  walletName: null,
  fundId: null,
  fundName: null,
  children: [],
  ...over,
});

describe("computeEventDisplayAmount", () => {
  it("uses its own amount when the event has no children", () => {
    expect(computeEventDisplayAmount(event({ amount: -42.18 }))).toBe(-42.18);
  });

  it("sums the wallet side of a multi-line event", () => {
    const ev = event({
      children: [
        line({ id: 1, walletId: 1, amount: -30 }),
        line({ id: 2, walletId: 1, amount: -12.18 }),
      ],
    });

    expect(computeEventDisplayAmount(ev)).toBeCloseTo(-42.18, 10);
  });

  it("reads zero for a transfer, where both sides cancel", () => {
    const ev = event({
      children: [
        line({ id: 1, walletId: 1, fundId: 3, amount: -100 }),
        line({ id: 2, walletId: 2, fundId: 3, amount: 100 }),
      ],
    });

    expect(computeEventDisplayAmount(ev)).toBe(0);
  });

  it("falls back to the fund side when the wallets cancel but the funds do not", () => {
    const ev = event({
      children: [
        line({ id: 1, walletId: 1, fundId: 3, amount: -100 }),
        line({ id: 2, walletId: 2, fundId: 4, amount: 100 }),
        line({ id: 3, fundId: 5, amount: 25 }),
      ],
    });

    expect(computeEventDisplayAmount(ev)).toBe(25);
  });
});

describe("computeEventWalletName", () => {
  it("names one wallet, or reports several", () => {
    const oneWallet = event({
      children: [
        line({ id: 1, walletId: 1, walletName: "Checking" }),
        line({ id: 2, walletId: 1, walletName: "Checking" }),
      ],
    });
    const twoWallets = event({
      children: [
        line({ id: 1, walletId: 1, walletName: "Checking" }),
        line({ id: 2, walletId: 2, walletName: "Cash" }),
      ],
    });

    expect(computeEventWalletName(oneWallet)).toBe("Checking");
    expect(computeEventWalletName(twoWallets)).toBe("Multiple");
    expect(computeEventWalletName(event({ walletName: "Checking" }))).toBe(
      "Checking",
    );
    expect(computeEventWalletName(event({ children: [line({})] }))).toBeNull();
  });
});

describe("computeEventFundName", () => {
  it("names no fund for income, which lands across all of them", () => {
    const income = event({
      children: [
        line({
          id: 1,
          walletId: 1,
          fundId: 3,
          fundName: "Rent",
          incomePull: 40,
        }),
      ],
    });

    expect(computeEventFundName(income)).toBeNull();
  });

  it("names one fund, or reports several", () => {
    const oneFund = event({
      children: [line({ id: 1, fundId: 3, fundName: "Groceries" })],
    });
    const twoFunds = event({
      children: [
        line({ id: 1, fundId: 3, fundName: "Groceries" }),
        line({ id: 2, fundId: 4, fundName: "Rent" }),
      ],
    });

    expect(computeEventFundName(oneFund)).toBe("Groceries");
    expect(computeEventFundName(twoFunds)).toBe("Multiple");
  });
});

describe("isIncomeLike", () => {
  const allocation = (over: Partial<TransactionLine>) =>
    line({ walletId: 1, incomePull: 40, amount: 100, ...over });

  it("recognises one wallet paid into several funds", () => {
    const ev = event({
      children: [
        allocation({ id: 1, fundId: 3, amount: 400 }),
        allocation({ id: 2, fundId: 4, amount: 600, incomePull: 60 }),
      ],
    });

    expect(isIncomeLike(ev)).toBe(true);
  });

  it("rejects an event with no allocations", () => {
    expect(isIncomeLike(event({ amount: 100 }))).toBe(false);
    expect(
      isIncomeLike(event({ children: [line({ walletId: 1, amount: 100 })] })),
    ).toBe(false);
  });

  it("rejects allocations that take money out", () => {
    expect(
      isIncomeLike(event({ children: [allocation({ amount: -100 })] })),
    ).toBe(false);
  });

  it("accepts allocations spread over more than one wallet", () => {
    const ev = event({
      children: [
        allocation({ id: 1, walletId: 1 }),
        allocation({ id: 2, walletId: 2 }),
      ],
    });

    expect(isIncomeLike(ev)).toBe(true);
  });

  it("accepts a $0.00 allocation", () => {
    const ev = event({
      children: [
        allocation({ id: 1, amount: 0.03, incomePull: 80 }),
        allocation({ id: 2, amount: 0, incomePull: 20 }),
      ],
    });

    expect(isIncomeLike(ev)).toBe(true);
  });
});

describe("deleted wallets and funds", () => {
  const live = { wallets: [{ id: 1 }], funds: [{ id: 5 }] };

  it("marks a deleted wallet's name on a single-line event", () => {
    const ev = event({
      walletId: 2,
      walletName: "Old card",
      fundId: 5,
      fundName: "Rent",
    });

    const [marked] = markDeletedEntries([ev], live);
    expect(marked.walletName).toBe("Old card (deleted)");
    expect(marked.fundName).toBe("Rent");
    expect(usesDeletedEntry(ev, live)).toBe(true);
  });

  it("marks a deleted fund on one line of several", () => {
    const ev = event({
      children: [
        line({ id: 1, walletId: 1, walletName: "Cash", fundId: 5 }),
        line({ id: 2, walletId: 1, fundId: 6, fundName: "Trip" }),
      ],
    });

    const [marked] = markDeletedEntries([ev], live);
    expect(marked.children.map((c) => c.fundName)).toEqual([
      null,
      "Trip (deleted)",
    ]);
    expect(marked.children[0].walletName).toBe("Cash");
    expect(usesDeletedEntry(ev, live)).toBe(true);
  });

  it("leaves an event on live entries alone", () => {
    const ev = event({
      children: [line({ walletId: 1, walletName: "Cash", fundId: 5 })],
    });

    expect(markDeletedEntries([ev], live)).toEqual([ev]);
    expect(usesDeletedEntry(ev, live)).toBe(false);
  });
});

describe("eventMove", () => {
  const leg = (over: Partial<TransactionLine>) =>
    line({
      walletId: 1,
      walletName: "Checking",
      fundId: 5,
      fundName: "Rent",
      ...over,
    });

  it("reads a wallet transfer as from → to", () => {
    const ev = event({
      children: [
        leg({ id: 1, amount: -30 }),
        leg({ id: 2, amount: 30, walletId: 2, walletName: "Cash" }),
      ],
    });
    expect(eventMove(ev)).toEqual({ amount: 30, label: "Checking → Cash" });
  });

  it("puts the wallet first for a fund move", () => {
    const ev = event({
      children: [
        leg({ id: 1, amount: 30, fundId: 6, fundName: "Savings" }),
        leg({ id: 2, amount: -30 }),
      ],
    });
    expect(eventMove(ev)?.label).toBe("Checking · Rent → Savings");
  });

  it("names both sides when wallet and fund change", () => {
    const ev = event({
      children: [
        leg({ id: 1, amount: -30 }),
        leg({
          id: 2,
          amount: 30,
          walletId: 2,
          walletName: "Cash",
          fundId: 6,
          fundName: "Savings",
        }),
      ],
    });
    expect(eventMove(ev)?.label).toBe("Checking · Rent → Cash · Savings");
  });

  it("is not a move when both lines share a wallet and fund", () => {
    const ev = event({
      children: [leg({ id: 1, amount: -30 }), leg({ id: 2, amount: 30 })],
    });
    expect(eventMove(ev)).toBeNull();
    expect(zeroNetGross(ev)).toBe(30);
  });

  it("is not a move when the amounts differ", () => {
    const ev = event({
      children: [
        leg({ id: 1, amount: -30 }),
        leg({ id: 2, amount: 20, walletId: 2 }),
      ],
    });
    expect(eventMove(ev)).toBeNull();
    expect(zeroNetGross(ev)).toBeNull();
  });
});

describe("zeroNetGross", () => {
  it("sums what came back on a group expense repaid in full", () => {
    const ev = event({
      children: [
        line({ id: 1, walletId: 1, fundId: 5, amount: -30 }),
        line({ id: 2, walletId: 1, fundId: 5, amount: 10 }),
        line({ id: 3, walletId: 1, fundId: 5, amount: 10 }),
        line({ id: 4, walletId: 2, fundId: 5, amount: 10 }),
      ],
    });
    expect(zeroNetGross(ev)).toBeCloseTo(30, 10);
  });

  it("ignores float dust in the net", () => {
    const ev = event({
      children: [
        line({ id: 1, amount: 0.1 }),
        line({ id: 2, amount: 0.2 }),
        line({ id: 3, amount: -0.3 }),
      ],
    });
    expect(zeroNetGross(ev)).toBeCloseTo(0.3, 10);
  });
});

describe("scopeToEntries", () => {
  const paycheck = event({
    children: [
      line({ id: 1, walletId: 1, fundId: 5, amount: 700, incomePull: 70 }),
      line({ id: 2, walletId: 2, fundId: 6, amount: 300, incomePull: 30 }),
    ],
  });

  it("keeps only the lines a fund filter matches", () => {
    const scoped = scopeToEntries(paycheck, { walletIds: [], fundIds: [6] });
    expect(computeEventDisplayAmount(scoped)).toBe(300);
  });

  it("needs a line to match the wallet and fund filters both", () => {
    const scope = { walletIds: [1], fundIds: [6] };
    expect(scopeToEntries(paycheck, scope)).toBe(paycheck);
  });

  it("leaves a move whole", () => {
    const move = event({
      children: [
        line({ id: 1, walletId: 1, fundId: 5, amount: -30 }),
        line({ id: 2, walletId: 2, fundId: 5, amount: 30 }),
      ],
    });
    expect(scopeToEntries(move, { walletIds: [2], fundIds: [] })).toBe(move);
  });
});
