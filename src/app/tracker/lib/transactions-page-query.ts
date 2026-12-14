import { parseIsoDate } from "@/lib/iso-date";
import { ApiRequestError, apiJson } from "@/app/tracker/lib/api";
import {
  TRANSACTIONS_PAGE_SIZE_OPTIONS,
  type EventsResponse,
  type TransactionsPageSize,
} from "@/app/tracker/types";

export const TRANSACTIONS_PRELOAD_RADIUS = 1;

export type TransactionPendingFilter = "all" | "pending" | "cleared";
export type TransactionIncomeFilter = "all" | "income" | "not_income";
// "in" and "out" compare the total; the rest look at each line.
export const TRANSACTION_DIRECTIONS = [
  "all",
  "all_in",
  "all_out",
  "in",
  "out",
  "any_in",
  "any_out",
  "both",
] as const;
export type TransactionDirectionFilter =
  (typeof TRANSACTION_DIRECTIONS)[number];

export type TransactionsPageFilters = {
  search: string;
  fundIds: number[];
  walletIds: number[];
  minAmount: number | null;
  maxAmount: number | null;
  /** Inclusive yyyy-mm-dd bounds on the transaction date; "" means unbounded. */
  startDate: string;
  endDate: string;
  pendingStatus: TransactionPendingFilter;
  income: TransactionIncomeFilter;
  direction: TransactionDirectionFilter;
};

export const DEFAULT_TRANSACTIONS_FILTERS: TransactionsPageFilters = {
  search: "",
  fundIds: [],
  walletIds: [],
  minAmount: null,
  maxAmount: null,
  startDate: "",
  endDate: "",
  pendingStatus: "all",
  income: "all",
  direction: "all",
};

export const DEFAULT_TRANSACTIONS_PAGE_SIZE: TransactionsPageSize = 20;

export type TransactionsPageQuery = {
  page: number;
  pageSize: TransactionsPageSize;
  filters: TransactionsPageFilters;
};

export function normalizeTransactionsFilters(
  filters: TransactionsPageFilters,
): TransactionsPageFilters {
  const normalizeIds = (ids: number[]) =>
    Array.from(
      new Set(ids.filter((id) => Number.isInteger(id) && id > 0)),
    ).sort((a, b) => a - b);

  return {
    search: filters.search.trim(),
    fundIds: normalizeIds(filters.fundIds),
    walletIds: normalizeIds(filters.walletIds),
    minAmount: filters.minAmount,
    maxAmount: filters.maxAmount,
    startDate: filters.startDate.trim(),
    endDate: filters.endDate.trim(),
    pendingStatus: filters.pendingStatus,
    income: filters.income,
    direction: filters.direction,
  };
}

export function transactionsFiltersCacheKey(
  filters: TransactionsPageFilters,
): string {
  return JSON.stringify(normalizeTransactionsFilters(filters));
}

export function transactionsPageCacheKey(query: TransactionsPageQuery): string {
  return `${query.pageSize}:${query.page}:${transactionsFiltersCacheKey(
    query.filters,
  )}`;
}

// Serializes every filter the transactions and analytics endpoints share,
// date bounds included. Each caller adds its own page params separately.
export function appendTransactionFilterParams(
  params: URLSearchParams,
  filters: TransactionsPageFilters,
) {
  if (filters.search) params.set("search", filters.search);
  if (filters.fundIds.length > 0)
    params.set("fundIds", filters.fundIds.join(","));
  if (filters.walletIds.length > 0)
    params.set("walletIds", filters.walletIds.join(","));
  if (filters.minAmount !== null)
    params.set("minAmount", String(filters.minAmount));
  if (filters.maxAmount !== null)
    params.set("maxAmount", String(filters.maxAmount));
  if (filters.startDate) params.set("startDate", filters.startDate);
  if (filters.endDate) params.set("endDate", filters.endDate);
  if (filters.pendingStatus !== "all")
    params.set("pendingStatus", filters.pendingStatus);
  if (filters.income !== "all") params.set("income", filters.income);
  if (filters.direction !== "all") params.set("direction", filters.direction);
}

function pick<T extends string>(
  value: string | null,
  options: readonly T[],
  fallback: T,
): T {
  return options.find((option) => option === value) ?? fallback;
}

function parseAmount(value: string | null) {
  const n = value === null ? NaN : Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** Reads the page's own URL. Anything malformed falls back to the default. */
export function transactionsQueryFromParams(
  params: Pick<URLSearchParams, "get">,
): TransactionsPageQuery {
  const date = (value: string | null) =>
    value && parseIsoDate(value) ? value : "";
  const page = Number(params.get("page"));
  const pageSize = Number(params.get("pageSize"));
  const ids = (value: string | null) =>
    value ? value.split(",").map(Number) : [];

  return {
    // 1-based in the URL, 0-based everywhere else.
    page: Number.isSafeInteger(page) && page > 1 ? page - 1 : 0,
    pageSize:
      TRANSACTIONS_PAGE_SIZE_OPTIONS.find((size) => size === pageSize) ??
      DEFAULT_TRANSACTIONS_PAGE_SIZE,
    filters: normalizeTransactionsFilters({
      search: params.get("search") ?? "",
      fundIds: ids(params.get("fundIds")),
      walletIds: ids(params.get("walletIds")),
      minAmount: parseAmount(params.get("minAmount")),
      maxAmount: parseAmount(params.get("maxAmount")),
      startDate: date(params.get("startDate")),
      endDate: date(params.get("endDate")),
      pendingStatus: pick(
        params.get("pendingStatus"),
        ["all", "pending", "cleared"],
        "all",
      ),
      income: pick(
        params.get("income"),
        ["all", "income", "not_income"],
        "all",
      ),
      direction: pick(params.get("direction"), TRANSACTION_DIRECTIONS, "all"),
    }),
  };
}

/** The page's own URL query string, without defaults. */
export function transactionsQueryToSearch(query: TransactionsPageQuery) {
  const params = new URLSearchParams();
  if (query.page > 0) params.set("page", String(query.page + 1));
  if (query.pageSize !== DEFAULT_TRANSACTIONS_PAGE_SIZE) {
    params.set("pageSize", String(query.pageSize));
  }
  appendTransactionFilterParams(
    params,
    normalizeTransactionsFilters(query.filters),
  );
  return params.toString();
}

export function buildTransactionsPageUrl(query: TransactionsPageQuery): string {
  const params = new URLSearchParams({
    page: String(query.page),
    pageSize: String(query.pageSize),
  });

  appendTransactionFilterParams(
    params,
    normalizeTransactionsFilters(query.filters),
  );

  return `/api/transactions?${params.toString()}`;
}

export async function fetchTransactionsPage(
  query: TransactionsPageQuery,
): Promise<EventsResponse> {
  try {
    return await apiJson<EventsResponse>(buildTransactionsPageUrl(query));
  } catch (error) {
    if (
      query.page > 0 &&
      error instanceof ApiRequestError &&
      error.field === "page"
    ) {
      return apiJson<EventsResponse>(
        buildTransactionsPageUrl({ ...query, page: 0 }),
      );
    }
    throw error;
  }
}

export function getAdjacentPages(
  page: number,
  totalPages: number,
  radius = TRANSACTIONS_PRELOAD_RADIUS,
): number[] {
  if (totalPages <= 0) {
    return [];
  }

  const pages = new Set<number>();

  for (let offset = -radius; offset <= radius; offset += 1) {
    const target = page + offset;
    if (target >= 0 && target < totalPages) {
      pages.add(target);
    }
  }

  return Array.from(pages).sort((a, b) => a - b);
}

export type PageLinkItem = number | "ellipsis";

export function buildPageLinks(
  page: number,
  totalPages: number,
): PageLinkItem[] {
  if (totalPages <= 1) {
    return totalPages === 1 ? [0] : [];
  }

  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index);
  }

  const pages = new Set<number>([0, totalPages - 1]);

  for (let offset = -2; offset <= 2; offset += 1) {
    const target = page + offset;
    if (target >= 0 && target < totalPages) {
      pages.add(target);
    }
  }

  const sorted = Array.from(pages).sort((a, b) => a - b);
  const links: PageLinkItem[] = [];

  for (let index = 0; index < sorted.length; index += 1) {
    const current = sorted[index];
    const previous = sorted[index - 1];

    if (index > 0 && current - previous > 1) {
      links.push("ellipsis");
    }

    links.push(current);
  }

  return links;
}
