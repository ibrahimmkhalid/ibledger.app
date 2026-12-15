import { describe, expect, it } from "vitest";

import {
  assertEditableShares,
  capTypedText,
  cellCeiling,
  commitCellText,
  enterCellText,
  incomeSharesError,
  isIncomeAmount,
  sliderShare,
  splitIncome,
  splitRows,
  type IncomeShareRow,
} from "@/lib/income-shares";

// User 1: funds fa, fb, fc (savings), wallets wa, wb.
const FA = 1;
const FB = 2;
const FC = 3;
const WA = 10;
const WB = 11;
const WC = 12;

const user1: IncomeShareRow[] = [
  { fundId: FA, walletId: WA, share: 20 },
  { fundId: FB, walletId: WB, share: 30 },
  { fundId: FC, walletId: WB, share: 50 },
];

// User 2: funds fa, fb (savings), wallets wa, wb, wc.
const user2: IncomeShareRow[] = [
  { fundId: FA, walletId: WA, share: 20 },
  { fundId: FB, walletId: WB, share: 30 },
  { fundId: FB, walletId: WC, share: 50 },
];

// User 1 with fb/wb lowered to 20, leaving 10.
const user1WithTenLeft = commitCellText(user1, FB, WB, "20");

describe("editing a cell", () => {
  it("sets a pair and keeps rows in row order", () => {
    expect(user1WithTenLeft).toEqual([
      { fundId: FA, walletId: WA, share: 20 },
      { fundId: FB, walletId: WB, share: 20 },
      { fundId: FC, walletId: WB, share: 50 },
    ]);

    expect(commitCellText(user1WithTenLeft, FA, WB, "10")).toEqual([
      { fundId: FA, walletId: WA, share: 20 },
      { fundId: FA, walletId: WB, share: 10 },
      { fundId: FB, walletId: WB, share: 20 },
      { fundId: FC, walletId: WB, share: 50 },
    ]);
  });

  it("removes the pair at 0 or empty", () => {
    const without = [user1[1], user1[2]];
    expect(commitCellText(user1, FA, WA, "0")).toEqual(without);
    expect(commitCellText(user1, FA, WA, "")).toEqual(without);
  });

  it("rounds to the nearest 0.5", () => {
    expect(commitCellText(user1WithTenLeft, FA, WB, "2.3")).toContainEqual({
      fundId: FA,
      walletId: WB,
      share: 2.5,
    });
  });

  it("changes nothing when the result equals the current share", () => {
    expect(commitCellText(user1, FA, WA, "20")).toBe(user1);
    expect(commitCellText(user1, FA, WA, "20.1")).toBe(user1);
    expect(commitCellText(user1, FA, WA, "abc")).toBe(user1);
  });

  it("stops at the ceiling, the cell's share plus what is left", () => {
    expect(cellCeiling(user1WithTenLeft, FA, WA)).toBe(30);
    expect(cellCeiling(user1WithTenLeft, FA, WB)).toBe(10);
    expect(commitCellText(user1WithTenLeft, FA, WA, "60")).toContainEqual({
      fundId: FA,
      walletId: WA,
      share: 30,
    });
  });

  it("replaces typed text past the ceiling with the ceiling", () => {
    expect(capTypedText("60", 30)).toBe("30");
    expect(capTypedText("25", 30)).toBe("25");
    expect(capTypedText("", 30)).toBe("");
    expect(capTypedText("1.", 30)).toBe("1.");
  });

  it("gives every blank cell a ceiling of 0 at 100", () => {
    expect(cellCeiling(user1, FA, WB)).toBe(0);
    expect(cellCeiling(user2, FA, WC)).toBe(0);
    expect(cellCeiling(user1, FA, WA)).toBe(20);
  });

  it("fills a blank cell with what is left on Enter", () => {
    expect(enterCellText(user1WithTenLeft, FA, WB, "")).toContainEqual({
      fundId: FA,
      walletId: WB,
      share: 10,
    });
    expect(enterCellText(user1, FA, WB, "")).toBe(user1);
    expect(enterCellText(user1WithTenLeft, FA, WB, "4")).toContainEqual({
      fundId: FA,
      walletId: WB,
      share: 4,
    });
  });
});

describe("sliderShare", () => {
  it("snaps to 0.5 and stops at 0 and the ceiling", () => {
    expect(sliderShare(0.123, 30)).toBe(12.5);
    expect(sliderShare(0.6, 30)).toBe(30);
    expect(sliderShare(-0.2, 30)).toBe(0);
    expect(sliderShare(1.4, 100)).toBe(100);
  });
});

describe("incomeSharesError", () => {
  it("accepts rows totalling exactly 100", () => {
    expect(incomeSharesError(user1)).toBeNull();
    expect(incomeSharesError(user2)).toBeNull();
  });

  it("rejects no rows", () => {
    expect(incomeSharesError([])).not.toBeNull();
  });

  it("rejects a share at 0, past 100 or off the 0.5 step", () => {
    for (const share of [0, -10, 100.5, 33.3, NaN, Infinity]) {
      expect(
        incomeSharesError([{ fundId: FA, walletId: WA, share }]),
      ).not.toBeNull();
    }
  });

  it("rejects a pair that repeats", () => {
    expect(
      incomeSharesError([
        { fundId: FA, walletId: WA, share: 50 },
        { fundId: FA, walletId: WA, share: 50 },
      ]),
    ).not.toBeNull();
  });

  it("rejects a total other than 100", () => {
    expect(incomeSharesError(user1WithTenLeft)).not.toBeNull();
  });
});

describe("splitIncome", () => {
  const shares = (rows: IncomeShareRow[]) => rows.map((row) => row.share);

  it("splits User 1 and User 2 at $1000", () => {
    expect(splitIncome(1000, shares(user1))).toEqual([200, 300, 500]);
    expect(splitIncome(1000, shares(user2))).toEqual([200, 300, 500]);
  });

  it("gives the odd cent to the largest share", () => {
    expect(splitIncome(1000.01, shares(user1))).toEqual([200, 300, 500.01]);
  });

  it("can post $0.00 on small amounts", () => {
    expect(splitIncome(0.03, [20, 20, 20, 20, 20])).toEqual([0.03, 0, 0, 0, 0]);
  });

  it("multiplies whole cents, not dollars", () => {
    expect(splitIncome(0.58, [50, 50])).toEqual([0.29, 0.29]);
  });

  it("floors half-point shares even at the input limit", () => {
    expect(splitIncome(9999999999999.97, [33.5, 66.5])).toEqual([
      3349999999999.98, 6649999999999.99,
    ]);
  });

  it("gives a tie to the first row", () => {
    expect(splitIncome(0.01, [50, 50])).toEqual([0.01, 0]);
  });
});

describe("isIncomeAmount", () => {
  it("takes a cent or more", () => {
    expect(isIncomeAmount(0.01)).toBe(true);
    expect(isIncomeAmount(0.005)).toBe(true);
  });

  it("rejects amounts beyond the input limit and non-numbers", () => {
    expect(isIncomeAmount(9999999999999.99)).toBe(true);
    expect(isIncomeAmount(10000000000000)).toBe(false);
    expect(isIncomeAmount(Number.MAX_VALUE)).toBe(false);
    expect(isIncomeAmount(true)).toBe(false);
  });

  it("rejects what splits to nothing", () => {
    expect(isIncomeAmount(0.001)).toBe(false);
    expect(isIncomeAmount(0)).toBe(false);
    expect(isIncomeAmount(-1)).toBe(false);
    expect(isIncomeAmount(NaN)).toBe(false);
    expect(isIncomeAmount(Infinity)).toBe(false);
  });
});

describe("splitRows", () => {
  it("splits in row order, whatever order the rows come in", () => {
    const rows = [
      { fundId: 2, walletId: 1, share: 50 },
      { fundId: 1, walletId: 1, share: 50 },
    ];
    expect(splitRows(0.01, rows)).toEqual([
      { fundId: 1, walletId: 1, share: 50, amount: 0.01 },
      { fundId: 2, walletId: 1, share: 50, amount: 0 },
    ]);
  });
});

describe("assertEditableShares", () => {
  it("passes a 0 share, which posts $0.00", () => {
    expect(() => assertEditableShares([0, 100])).not.toThrow();
    expect(splitIncome(10, [0, 100])).toEqual([0, 10]);
  });

  it("throws on a share that isn't a finite number", () => {
    expect(() => assertEditableShares([NaN, 100])).toThrow();
    expect(() => assertEditableShares([Infinity, 50])).toThrow();
  });

  it("throws on a negative share", () => {
    expect(() => assertEditableShares([-10, 110])).toThrow();
  });

  it("throws unless the shares add up to 100", () => {
    expect(() => assertEditableShares([60, 60, 60])).toThrow();
    expect(() => assertEditableShares([80, 80])).toThrow();
    expect(() => assertEditableShares([20, 10])).toThrow();
    expect(() => assertEditableShares([33.3, 33.3, 33.4])).not.toThrow();
  });
});
