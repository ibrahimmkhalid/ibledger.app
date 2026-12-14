import { MAX_CENTS_DIGITS } from "@/lib/money";

export type IncomeShareRow = {
  fundId: number;
  walletId: number;
  share: number;
};

export const STILL_GETS_INCOME_REASON = "Still has an income share";

// Namespaces the per-user advisory lock that serialises fund, wallet and
// income share writes ("fund" in ASCII). See "Income shares" in
// docs/CONTEXT.md.
export const FUND_LOCK_NAMESPACE = 0x66756e64;

/** Row order: fund id, then wallet id. */
export function sortRows<T extends IncomeShareRow>(rows: T[]) {
  return [...rows].sort(
    (a, b) => a.fundId - b.fundId || a.walletId - b.walletId,
  );
}

export function rowsEqual(a: IncomeShareRow[], b: IncomeShareRow[]) {
  return (
    a.length === b.length &&
    a.every(
      (row, i) =>
        row.fundId === b[i].fundId &&
        row.walletId === b[i].walletId &&
        row.share === b[i].share,
    )
  );
}

export function totalShare(rows: IncomeShareRow[]) {
  return rows.reduce((sum, row) => sum + row.share, 0);
}

export function shareLeft(rows: IncomeShareRow[]) {
  return 100 - totalShare(rows);
}

export function shareOf(
  rows: IncomeShareRow[],
  fundId: number,
  walletId: number,
) {
  return (
    rows.find((row) => row.fundId === fundId && row.walletId === walletId)
      ?.share ?? 0
  );
}

/** The most a cell can hold: its own share plus whatever is left. */
export function cellCeiling(
  rows: IncomeShareRow[],
  fundId: number,
  walletId: number,
) {
  return shareOf(rows, fundId, walletId) + shareLeft(rows);
}

/** Rounds to the nearest 0.5 and clamps between 0 and the ceiling. */
export function clampShare(value: number, ceiling: number) {
  return Math.min(ceiling, Math.max(0, Math.round(value * 2) / 2));
}

/** Sets a pair's share, keeping row order. A share of 0 removes the pair. */
export function setShare(
  rows: IncomeShareRow[],
  fundId: number,
  walletId: number,
  share: number,
) {
  const others = rows.filter(
    (row) => row.fundId !== fundId || row.walletId !== walletId,
  );
  return share > 0
    ? sortRows([...others, { fundId, walletId, share }])
    : others;
}

/** Commits a cell's typed text. Returns the same rows when nothing changes. */
export function commitCellText(
  rows: IncomeShareRow[],
  fundId: number,
  walletId: number,
  text: string,
) {
  const trimmed = text.trim();
  const value = trimmed === "" ? 0 : Number(trimmed);
  if (!Number.isFinite(value)) return rows;

  const next = clampShare(value, cellCeiling(rows, fundId, walletId));
  if (next === shareOf(rows, fundId, walletId)) return rows;
  return setShare(rows, fundId, walletId, next);
}

/** Enter on a blank cell with nothing typed fills it with what is left. */
export function enterCellText(
  rows: IncomeShareRow[],
  fundId: number,
  walletId: number,
  text: string,
) {
  const left = shareLeft(rows);
  if (text.trim() === "" && shareOf(rows, fundId, walletId) === 0 && left > 0) {
    return setShare(rows, fundId, walletId, left);
  }
  return commitCellText(rows, fundId, walletId, text);
}

/** Replaces typed text past the ceiling with the ceiling. */
export function capTypedText(text: string, ceiling: number) {
  const value = Number(text);
  if (text.trim() !== "" && Number.isFinite(value) && value > ceiling) {
    return String(ceiling);
  }
  return text;
}

/** A slider position, 0 to 1 along the track, as a share. */
export function sliderShare(position: number, ceiling: number) {
  return clampShare(position * 100, ceiling);
}

export function isValidShare(share: number) {
  return (
    Number.isFinite(share) &&
    share > 0 &&
    share <= 100 &&
    Number.isInteger(share * 2)
  );
}

/** The PUT check. Returns the reason the rows can't be saved, or null. */
export function incomeSharesError(rows: IncomeShareRow[]) {
  if (rows.length === 0) return "Add at least one income share";
  if (!rows.every((row) => isValidShare(row.share))) {
    return "Each share must be a multiple of 0.5 between 0.5 and 100";
  }
  const pairs = new Set(rows.map((row) => `${row.fundId}:${row.walletId}`));
  if (pairs.size !== rows.length) return "A fund and wallet pair repeats";
  // Multiples of 0.5 add exactly in floating point.
  if (totalShare(rows) !== 100) return "Income shares must add up to 100%";
  return null;
}

/** The posting that takes the leftover cents: the largest share, first wins ties. */
export function leftoverIndex(shares: number[]) {
  return shares.reduce(
    (best, share, i) => (share > shares[best] ? i : best),
    0,
  );
}

/** An income amount has to come to at least a cent once split in whole cents. */
export function isIncomeAmount(amount: unknown): amount is number {
  if (typeof amount !== "number") return false;
  const cents = Math.round(amount * 100);
  return cents >= 1 && cents < 10 ** MAX_CENTS_DIGITS;
}

/** Splits an amount in whole cents. The postings always add up to the amount. */
export function splitIncome(amount: number, shares: number[]) {
  const cents = Math.round(amount * 100);
  const leftover = leftoverIndex(shares);
  // Each $2 contributes an exact number of cents for half-point shares.
  const parts = shares.map((share) =>
    Number.isInteger(share * 2)
      ? Math.floor(cents / 200) * (share * 2) +
        Math.floor(((cents % 200) * share) / 100)
      : Math.floor((cents * share) / 100),
  );
  const others = parts.reduce(
    (sum, part, i) => (i === leftover ? sum : sum + part),
    0,
  );
  parts[leftover] = cents - others;
  return parts.map((part) => part / 100);
}

/** Splits an amount over rows in row order, as the income routes do. */
export function splitRows<T extends IncomeShareRow>(amount: number, rows: T[]) {
  const sorted = sortRows(rows);
  const amounts = splitIncome(
    amount,
    sorted.map((row) => row.share),
  );
  return sorted.map((row, i) => ({ ...row, amount: amounts[i] }));
}

/** Throws when an income event's shares can't be split again on edit. */
export function assertEditableShares(shares: number[]) {
  if (!shares.every((share) => Number.isFinite(share) && share >= 0)) {
    throw new Error("Income share on this income event is not 0 or more");
  }
  // Older income stored fractional shares, so the total allows float dust.
  const total = shares.reduce((sum, share) => sum + share, 0);
  if (Math.abs(total - 100) > 1e-6) {
    throw new Error("Income shares on this income event don't add up to 100%");
  }
}
