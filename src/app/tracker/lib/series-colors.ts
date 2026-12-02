/**
 * One categorical colour ramp for every wallet and fund. Each entry pairs a
 * fill with the text colour that reads on it.
 */
export type SeriesColor = { bg: string; fg: string };

const DARK = "#1a2230";
const LIGHT = "#ffffff";

export const SERIES_COLORS: readonly SeriesColor[] = [
  { bg: "#2563eb", fg: LIGHT }, // blue
  { bg: "#059669", fg: LIGHT }, // emerald
  { bg: "#f59e0b", fg: DARK }, //  amber
  { bg: "#7c3aed", fg: LIGHT }, // violet
  { bg: "#e11d48", fg: LIGHT }, // rose
  { bg: "#0891b2", fg: LIGHT }, // cyan
  { bg: "#ea580c", fg: LIGHT }, // orange
  { bg: "#0d9488", fg: LIGHT }, // teal
  { bg: "#6366f1", fg: LIGHT }, // indigo
  { bg: "#db2777", fg: LIGHT }, // pink
  { bg: "#84cc16", fg: DARK }, //  lime
  { bg: "#0ea5e9", fg: DARK }, //  sky (light hue: white text fails contrast)
  { bg: "#c026d3", fg: LIGHT }, // fuchsia
  { bg: "#facc15", fg: DARK }, //  yellow
] as const;

/** Neutral, hatched fill for the Savings fund (reads on both themes). */
export const SAVINGS_COLOR: SeriesColor = { bg: "#64748b", fg: LIGHT };

/** Resolve a colour by index (savings always gets the neutral fill). */
export function seriesColor(index: number, isSavings?: boolean): SeriesColor {
  if (isSavings) return SAVINGS_COLOR;
  const len = SERIES_COLORS.length;
  return SERIES_COLORS[((index % len) + len) % len];
}

/**
 * A wallet's or fund's colour, from its place in the list every page loads,
 * so no two in a list of 14 share one. An id missing from the list (a
 * deleted entry in history) takes the next colour along.
 */
export function entryColor(
  ids: number[],
  id: number,
  isSavings?: boolean,
): SeriesColor {
  const index = ids.indexOf(id);
  return seriesColor(index === -1 ? ids.length : index, isSavings);
}
