export type EntryDefaults = { walletId: number | null; fundId: number | null };

/** A month: older cached defaults are recomputed on the next read. */
export const ENTRY_DEFAULTS_MAX_AGE_MS = 30 * 86_400_000;

/** Postings this recent count toward the defaults. */
export const ENTRY_DEFAULTS_LOOKBACK_MS = 90 * 86_400_000;

/** True when a live id has at least one posting. */
export function hasLiveUsage(
  counts: { id: number | null; n: number }[],
  liveIds: number[],
) {
  return counts.some((c) => c.id !== null && liveIds.includes(c.id));
}

/**
 * The live id with the most postings, the lowest id on a tie. With no usage,
 * the first live id: callers pass them in display order.
 */
export function pickMostUsed(
  counts: { id: number | null; n: number }[],
  liveIds: number[],
): number | null {
  const used = counts
    .filter((c): c is { id: number; n: number } =>
      c.id === null ? false : liveIds.includes(c.id),
    )
    .sort((a, b) => b.n - a.n || a.id - b.id);
  return used[0]?.id ?? liveIds[0] ?? null;
}
