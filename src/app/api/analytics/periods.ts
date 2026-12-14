export type GroupBy = "day" | "week" | "month";

export function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function startOfWeek(date: Date) {
  const next = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
  const day = next.getUTCDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  next.setUTCDate(next.getUTCDate() + mondayOffset);
  return next;
}

export function periodKey(date: Date, groupBy: GroupBy) {
  if (groupBy === "day") return isoDate(date);
  if (groupBy === "week") return isoDate(startOfWeek(date));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(
    2,
    "0",
  )}`;
}

const MAX_PERIODS = 5000;

/** Every period key from start to end, inclusive, in order. Null past MAX_PERIODS. */
export function periodKeysBetween(start: Date, end: Date, groupBy: GroupBy) {
  const cursor =
    groupBy === "week"
      ? startOfWeek(start)
      : new Date(
          Date.UTC(
            start.getUTCFullYear(),
            start.getUTCMonth(),
            groupBy === "month" ? 1 : start.getUTCDate(),
          ),
        );

  const keys: string[] = [];
  while (cursor <= end) {
    if (keys.length === MAX_PERIODS) return null;
    keys.push(periodKey(cursor, groupBy));
    if (groupBy === "month") cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    else cursor.setUTCDate(cursor.getUTCDate() + (groupBy === "week" ? 7 : 1));
  }
  return keys;
}
