import { countActiveSharedFilters } from "@/app/tracker/components/filter-controls";
import {
  DEFAULT_ANALYTICS_FILTERS,
  analyticsFiltersCacheKey,
  appendAnalyticsFilterParams,
  normalizeAnalyticsFilters,
} from "@/app/tracker/lib/analytics-page-query";
import {
  DATE_RANGE_PRESETS,
  DEFAULT_DATE_PRESET,
  DEFAULT_GRANULARITY_LEVEL,
  GRANULARITY_LEVELS,
  GRANULARITY_SLOT_MAP,
  dateRangeForPreset,
} from "@/app/tracker/analytics/lib/granularity";
import type {
  AnalyticsFilterDraft,
  AnalyticsFilters,
} from "@/app/tracker/analytics/types";

export function createDefaultAnalyticsFilters(): AnalyticsFilters {
  const { startDate, endDate } = dateRangeForPreset(DEFAULT_DATE_PRESET);
  return {
    ...DEFAULT_ANALYTICS_FILTERS,
    startDate,
    endDate,
    groupBy:
      GRANULARITY_SLOT_MAP[DEFAULT_DATE_PRESET][DEFAULT_GRANULARITY_LEVEL] ??
      "week",
  };
}

export function createDefaultFilterDraft(): AnalyticsFilterDraft {
  return {
    ...createDefaultAnalyticsFilters(),
    datePreset: DEFAULT_DATE_PRESET,
    granularityLevel: DEFAULT_GRANULARITY_LEVEL,
  };
}

export function draftToFilters(
  draft: AnalyticsFilterDraft,
): AnalyticsFilterDraft {
  if (draft.startDate && draft.endDate && draft.startDate > draft.endDate) {
    throw new Error("From can't be after To");
  }

  return { ...draft, ...normalizeAnalyticsFilters(draft) };
}

/** Reads the page's own URL. Anything malformed falls back to the default. */
export function analyticsDraftFromParams(
  params: Pick<URLSearchParams, "get">,
): AnalyticsFilterDraft {
  const defaults = createDefaultFilterDraft();
  const pick = <T extends string>(
    key: string,
    options: readonly T[],
    fallback: T,
  ) => options.find((option) => option === params.get(key)) ?? fallback;
  const ids = (key: string) => params.get(key)?.split(",").map(Number) ?? [];
  const datePreset = pick(
    "range",
    DATE_RANGE_PRESETS.map((preset) => preset.value),
    defaults.datePreset,
  );

  return {
    ...normalizeAnalyticsFilters({
      search: params.get("search") ?? "",
      fundIds: ids("fundIds"),
      walletIds: ids("walletIds"),
    }),
    ...dateRangeForPreset(datePreset),
    datePreset,
    granularityLevel: pick(
      "detail",
      GRANULARITY_LEVELS,
      defaults.granularityLevel,
    ),
    groupBy: pick("groupBy", ["day", "week", "month"], defaults.groupBy),
  };
}

/** The page's own URL query string, without defaults. */
export function analyticsDraftToSearch(draft: AnalyticsFilterDraft) {
  const defaults = createDefaultFilterDraft();
  const params = new URLSearchParams();
  if (draft.datePreset !== defaults.datePreset) {
    params.set("range", draft.datePreset);
  }
  if (draft.granularityLevel !== defaults.granularityLevel) {
    params.set("detail", draft.granularityLevel);
  }
  if (draft.groupBy !== defaults.groupBy) params.set("groupBy", draft.groupBy);
  appendAnalyticsFilterParams(params, draft);
  return params.toString();
}

export function analyticsFiltersKey(filters: AnalyticsFilters) {
  return JSON.stringify({
    filters: analyticsFiltersCacheKey(filters),
    startDate: filters.startDate,
    endDate: filters.endDate,
    groupBy: filters.groupBy,
  });
}

export function isDefaultAnalyticsFilters(filters: AnalyticsFilters) {
  try {
    return (
      analyticsFiltersKey(filters) ===
      analyticsFiltersKey(createDefaultAnalyticsFilters())
    );
  } catch {
    return false;
  }
}

export function countActiveFilters(filters: AnalyticsFilters) {
  const defaults = createDefaultAnalyticsFilters();
  let count = countActiveSharedFilters(filters);
  if (
    filters.startDate !== defaults.startDate ||
    filters.endDate !== defaults.endDate
  ) {
    count += 1;
  }
  return count;
}

export function buildAnalyticsUrl(filters: AnalyticsFilters) {
  const params = new URLSearchParams();

  appendAnalyticsFilterParams(params, filters);
  if (filters.startDate) params.set("startDate", filters.startDate);
  if (filters.endDate) params.set("endDate", filters.endDate);
  if (filters.groupBy !== "month") params.set("groupBy", filters.groupBy);

  const query = params.toString();
  return `/api/analytics${query ? `?${query}` : ""}`;
}
