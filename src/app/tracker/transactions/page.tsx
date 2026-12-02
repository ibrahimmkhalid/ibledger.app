"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";

import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { CircleCheckIcon, RotateCcwIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

import {
  AmountAndAccountFilters,
  DateRangeFilters,
  FilterPanel,
  FilterSearchField,
  StatusTypeDirectionControls,
  countActiveTransactionFilters,
  formatFilterAmount,
  parseFilterAmount,
} from "@/app/tracker/components/filter-controls";
import { EventModals } from "@/app/tracker/components/event-modals";
import {
  AddTransactionFab,
  TrackerActions,
} from "@/app/tracker/components/tracker-actions";
import { useConfirm } from "@/app/tracker/components/confirm-dialog";
import { TransactionsSkeleton } from "@/app/tracker/components/loading-skeletons";
import { TransactionsPagination } from "@/app/tracker/components/transactions-pagination";
import { TransactionEventCard } from "@/app/tracker/components/transaction-event-card";
import { apiJson } from "@/app/tracker/lib/api";
import { checkBootstrapOrRedirect } from "@/app/tracker/lib/bootstrap";
import {
  toastCleared,
  type ClearPendingResponse,
} from "@/app/tracker/lib/pending";
import {
  markDeletedEntries,
  scopeToEntries,
  usesDeletedEntry,
} from "@/app/tracker/lib/events";
import {
  DEFAULT_TRANSACTIONS_FILTERS,
  appendTransactionFilterParams,
  fetchTransactionsPage,
  getAdjacentPages,
  normalizeTransactionsFilters,
  transactionsFiltersCacheKey,
  transactionsPageCacheKey,
  transactionsQueryFromParams,
  transactionsQueryToSearch,
  type TransactionsPageFilters,
  type TransactionsPageQuery,
} from "@/app/tracker/lib/transactions-page-query";
import type {
  EventsResponse,
  Fund,
  TransactionEvent,
  TransactionsPageSize,
  Wallet,
} from "@/app/tracker/types";
import { TRANSACTIONS_PAGE_SIZE_OPTIONS } from "@/app/tracker/types";
import type { EntryDefaults } from "@/lib/entry-defaults";
import type { IncomeShareRow } from "@/lib/income-shares";

type TransactionsFilterDraft = Omit<
  TransactionsPageFilters,
  "minAmount" | "maxAmount"
> & {
  minAmount: string;
  maxAmount: string;
};

const DEFAULT_FILTER_DRAFT: TransactionsFilterDraft = {
  ...DEFAULT_TRANSACTIONS_FILTERS,
  minAmount: "",
  maxAmount: "",
};

function filtersToDraft(
  filters: TransactionsPageFilters,
): TransactionsFilterDraft {
  return {
    ...filters,
    minAmount: formatFilterAmount(filters.minAmount),
    maxAmount: formatFilterAmount(filters.maxAmount),
  };
}

function draftToFilters(
  draft: TransactionsFilterDraft,
): TransactionsPageFilters {
  const minAmount = parseFilterAmount(draft.minAmount, "Minimum");
  const maxAmount = parseFilterAmount(draft.maxAmount, "Maximum");

  if (minAmount !== null && maxAmount !== null && minAmount > maxAmount) {
    throw new Error("Minimum amount cannot exceed maximum amount");
  }

  // ISO dates compare correctly as strings.
  if (draft.startDate && draft.endDate && draft.startDate > draft.endDate) {
    throw new Error("The From date cannot be after the To date");
  }

  return normalizeTransactionsFilters({
    ...draft,
    minAmount,
    maxAmount,
  });
}

function applyEventsResponse(
  response: EventsResponse,
  setters: {
    setEvents: (events: TransactionEvent[]) => void;
    setPage: (page: number) => void;
    setTotalPages: (totalPages: number) => void;
    setTotalCount: (totalCount: number) => void;
    setPageSize: (pageSize: TransactionsPageSize) => void;
  },
) {
  setters.setEvents(response.events);
  setters.setPage(response.currentPage);
  setters.setTotalPages(response.totalPages);
  setters.setTotalCount(response.totalCount);
  setters.setPageSize(response.pageSize as TransactionsPageSize);
}

let writtenSearch: string | null = null;

function writeQueryToUrl(query: TransactionsPageQuery) {
  const search = transactionsQueryToSearch(query);
  writtenSearch = search;
  window.history.replaceState(
    null,
    "",
    search ? `?${search}` : window.location.pathname,
  );
}

// useSearchParams needs a Suspense boundary above it.
export default function TransactionsPage() {
  return (
    <Suspense fallback={<TransactionsSkeleton />}>
      <TransactionsRoute />
    </Suspense>
  );
}

// Starts the view over when a link changes the URL, not when the page does.
function TransactionsRoute() {
  const search = useSearchParams().toString();
  const [view, setView] = useState({ search, key: 0 });
  if (search !== view.search) {
    setView({
      search,
      key: search === writtenSearch ? view.key : view.key + 1,
    });
  }
  return <TransactionsView key={view.key} />;
}

function TransactionsView() {
  const router = useRouter();
  const { confirm, confirmDialog } = useConfirm();
  const pageSizeId = useId();
  const searchId = useId();
  const minAmountId = useId();
  const maxAmountId = useId();
  const startDateId = useId();
  const endDateId = useId();

  const [loading, setLoading] = useState(true);
  const [pageLoading, setPageLoading] = useState(false);

  // The URL is read on mount; after that the page writes it.
  const searchParams = useSearchParams();
  const [initialQuery] = useState(() =>
    transactionsQueryFromParams(searchParams),
  );
  const [filters, setFilters] = useState<TransactionsPageFilters>(
    initialQuery.filters,
  );
  const [filterDraft, setFilterDraft] = useState<TransactionsFilterDraft>(() =>
    filtersToDraft(initialQuery.filters),
  );
  const [pageSize, setPageSize] = useState<TransactionsPageSize>(
    initialQuery.pageSize,
  );

  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [funds, setFunds] = useState<Fund[]>([]);
  const [incomeShares, setIncomeShares] = useState<IncomeShareRow[]>([]);
  const [entryDefaults, setEntryDefaults] = useState<EntryDefaults>();

  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [events, setEvents] = useState<TransactionEvent[]>([]);

  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [createTransactionOpen, setCreateTransactionOpen] = useState(false);
  const [createIncomeOpen, setCreateIncomeOpen] = useState(false);
  const [detailsEvent, setDetailsEvent] = useState<TransactionEvent | null>(
    null,
  );
  const [modalKey, setModalKey] = useState(0);

  function openCreateTransaction() {
    setModalKey((n) => n + 1);
    setCreateTransactionOpen(true);
  }

  function openCreateIncome() {
    setModalKey((n) => n + 1);
    setCreateIncomeOpen(true);
  }

  function openDetails(event: TransactionEvent) {
    setModalKey((n) => n + 1);
    setDetailsEvent(event);
  }

  const pageCacheRef = useRef(new Map<string, EventsResponse>());
  const preloadInFlightRef = useRef(new Set<string>());

  const activeFilterCount = useMemo(
    () => countActiveTransactionFilters(filters),
    [filters],
  );
  const filtersDirty = useMemo(() => {
    try {
      return (
        transactionsFiltersCacheKey(draftToFilters(filterDraft)) !==
        transactionsFiltersCacheKey(filters)
      );
    } catch {
      // Invalid draft (e.g. min > max): treat as dirty so Apply stays
      // enabled and surfaces the validation error on submit.
      return true;
    }
  }, [filterDraft, filters]);

  const clearPageCache = useCallback(() => {
    pageCacheRef.current.clear();
    preloadInFlightRef.current.clear();
  }, []);

  const rememberPage = useCallback(
    (query: TransactionsPageQuery, response: EventsResponse) => {
      pageCacheRef.current.set(transactionsPageCacheKey(query), response);
    },
    [],
  );

  const applyResponse = useCallback((response: EventsResponse) => {
    applyEventsResponse(response, {
      setEvents,
      setPage,
      setTotalPages,
      setTotalCount,
      setPageSize,
    });
  }, []);

  const loadEventsPage = useCallback(
    async (
      query: TransactionsPageQuery,
      options?: { showPageLoading?: boolean; useCache?: boolean },
    ) => {
      const cacheKey = transactionsPageCacheKey(query);

      if (options?.useCache !== false) {
        const cached = pageCacheRef.current.get(cacheKey);
        if (cached) {
          applyResponse(cached);
          return cached;
        }
      }

      if (options?.showPageLoading) {
        setPageLoading(true);
      }

      try {
        const response = await fetchTransactionsPage(query);
        rememberPage(query, response);
        applyResponse(response);
        return response;
      } finally {
        if (options?.showPageLoading) {
          setPageLoading(false);
        }
      }
    },
    [applyResponse, rememberPage],
  );

  const preloadPages = useCallback(
    async (query: TransactionsPageQuery, response: EventsResponse) => {
      const targets = getAdjacentPages(query.page, response.totalPages).filter(
        (targetPage) => targetPage !== query.page,
      );

      await Promise.all(
        targets.map(async (targetPage) => {
          const preloadQuery: TransactionsPageQuery = {
            page: targetPage,
            pageSize: query.pageSize,
            filters: query.filters,
          };
          const cacheKey = transactionsPageCacheKey(preloadQuery);

          if (
            pageCacheRef.current.has(cacheKey) ||
            preloadInFlightRef.current.has(cacheKey)
          ) {
            return;
          }

          preloadInFlightRef.current.add(cacheKey);

          try {
            const preloaded = await fetchTransactionsPage(preloadQuery);
            rememberPage(preloadQuery, preloaded);
          } catch {
            // Preloading is best-effort; ignore failures.
          } finally {
            preloadInFlightRef.current.delete(cacheKey);
          }
        }),
      );
    },
    [rememberPage],
  );

  const refresh = useCallback(
    async (next: TransactionsPageQuery, options?: { fullScreen?: boolean }) => {
      if (options?.fullScreen) {
        setLoading(true);
      } else {
        setPageLoading(true);
      }

      // When bootstrap redirects on a full-screen load, keep the skeleton up
      // until navigation lands instead of flashing the empty page.
      let redirected = false;
      try {
        const ready = await checkBootstrapOrRedirect(router);
        if (!ready) {
          redirected = true;
          return;
        }
        writeQueryToUrl(next);

        const [walletsRes, fundsRes, sharesRes, defaultsRes, eventsRes] =
          await Promise.all([
            apiJson<{ wallets: Wallet[] }>("/api/wallets?summary=false"),
            apiJson<{ funds: Fund[] }>("/api/funds?summary=false"),
            apiJson<{ rows: IncomeShareRow[] }>("/api/income-shares"),
            apiJson<EntryDefaults>("/api/entry-defaults"),
            fetchTransactionsPage(next),
          ]);

        setWallets(walletsRes.wallets);
        setFunds(fundsRes.funds);
        setIncomeShares(sharesRes.rows);
        setEntryDefaults(defaultsRes);
        rememberPage(next, eventsRes);
        applyResponse(eventsRes);
        void preloadPages(next, eventsRes);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Failed to load");
      } finally {
        if (options?.fullScreen) {
          if (!redirected) setLoading(false);
        } else {
          setPageLoading(false);
        }
      }
    },
    [applyResponse, preloadPages, rememberPage, router],
  );

  const goToPage = useCallback(
    async (targetPage: number) => {
      if (targetPage < 0 || (totalPages > 0 && targetPage >= totalPages)) {
        return;
      }

      const query: TransactionsPageQuery = {
        page: targetPage,
        pageSize,
        filters,
      };
      writeQueryToUrl(query);

      const cached = pageCacheRef.current.get(transactionsPageCacheKey(query));
      if (cached) {
        applyResponse(cached);
        void preloadPages(query, cached);
        return;
      }

      try {
        const response = await loadEventsPage(query, { showPageLoading: true });
        if (response) {
          void preloadPages(query, response);
        }
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Failed to load page");
      }
    },
    [
      applyResponse,
      filters,
      loadEventsPage,
      pageSize,
      preloadPages,
      totalPages,
    ],
  );

  const handlePageSizeChange = useCallback(
    (value: string) => {
      const nextPageSize = Number(value) as TransactionsPageSize;
      clearPageCache();
      void refresh(
        { page: 0, pageSize: nextPageSize, filters },
        { fullScreen: false },
      );
    },
    [clearPageCache, filters, refresh],
  );

  const applyFilters = useCallback(async () => {
    try {
      const nextFilters = draftToFilters(filterDraft);
      setFilters(nextFilters);
      clearPageCache();
      await refresh(
        { page: 0, pageSize, filters: nextFilters },
        { fullScreen: false },
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Invalid filters");
    }
  }, [clearPageCache, filterDraft, pageSize, refresh]);

  const resetFilters = useCallback(async () => {
    setFilters(DEFAULT_TRANSACTIONS_FILTERS);
    setFilterDraft(DEFAULT_FILTER_DRAFT);
    clearPageCache();
    await refresh(
      { page: 0, pageSize, filters: DEFAULT_TRANSACTIONS_FILTERS },
      { fullScreen: false },
    );
  }, [clearPageCache, pageSize, refresh]);

  const handleRefresh = useCallback(() => {
    clearPageCache();
    void refresh({ page, pageSize, filters }, { fullScreen: false });
  }, [clearPageCache, filters, page, pageSize, refresh]);

  const handleSaved = useCallback(async () => {
    clearPageCache();
    await refresh({ page, pageSize, filters }, { fullScreen: false });
  }, [clearPageCache, filters, page, pageSize, refresh]);

  // Scoped to the applied filters: the button sits beside the filtered count.
  // The whole-ledger version lives on the Overview.
  const clearFilteredPending = useCallback(async () => {
    const noun = totalCount === 1 ? "transaction" : "transactions";
    const ok = await confirm({
      title: `Clear ${totalCount.toLocaleString()} pending ${noun}?`,
      description: `Pending transactions are ones you've recorded but marked as not-yet-settled. Clearing folds the ${noun} matching your current filters into your real balance right away.`,
      confirmLabel: `Clear ${totalCount.toLocaleString()} pending`,
    });
    if (!ok) return;

    try {
      const params = new URLSearchParams();
      appendTransactionFilterParams(
        params,
        normalizeTransactionsFilters(filters),
      );
      const res = await apiJson<ClearPendingResponse>(
        `/api/transactions/clear-pending?${params.toString()}`,
        { method: "POST" },
      );

      const nextFilters = normalizeTransactionsFilters({
        ...filters,
        pendingStatus: "all",
      });
      setFilters(nextFilters);
      setFilterDraft(filtersToDraft(nextFilters));
      clearPageCache();
      await refresh(
        { page: 0, pageSize, filters: nextFilters },
        { fullScreen: false },
      );
      toastCleared(res, async () => {
        clearPageCache();
        await refresh(
          { page: 0, pageSize, filters: nextFilters },
          { fullScreen: false },
        );
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to clear pending");
    }
  }, [confirm, clearPageCache, filters, pageSize, refresh, totalCount]);

  useEffect(() => {
    router.prefetch("/tracker");
    router.prefetch("/tracker/setup");
  }, [router]);

  useEffect(() => {
    // The page fetches itself on the client, so the load flag is set here.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh(initialQuery, { fullScreen: true });
    // Mount-only initial load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const patchFilterDraft = useCallback(
    (patch: Partial<TransactionsFilterDraft>) => {
      setFilterDraft((prev) => ({ ...prev, ...patch }));
    },
    [],
  );

  if (loading) {
    return <TransactionsSkeleton />;
  }

  const paginationProps = {
    page,
    totalPages,
    disabled: pageLoading,
    onPageChange: (targetPage: number) => void goToPage(targetPage),
  };
  const showPagination = totalPages > 1;

  return (
    <div className="flex flex-col gap-6">
      {confirmDialog}
      <AddTransactionFab onClick={openCreateTransaction} />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-baseline gap-3">
          <h1 className="text-2xl font-semibold">Transactions</h1>
          <span className="text-muted-foreground truncate text-sm">
            {totalCount === 0
              ? activeFilterCount > 0
                ? "No transactions match your filters"
                : "No transactions yet"
              : `${totalCount.toLocaleString()} ${
                  totalCount === 1 ? "transaction" : "transactions"
                }`}
          </span>
        </div>
        <TrackerActions
          onRefresh={() => void handleRefresh()}
          refreshing={pageLoading}
          onAddTransaction={openCreateTransaction}
          onAddIncome={openCreateIncome}
          disabled={pageLoading}
        />
      </div>

      <EventModals
        wallets={wallets}
        funds={funds}
        incomeShares={incomeShares}
        entryDefaults={entryDefaults}
        modalKey={modalKey}
        createTransactionOpen={createTransactionOpen}
        onCreateTransactionOpenChange={setCreateTransactionOpen}
        createIncomeOpen={createIncomeOpen}
        onCreateIncomeOpenChange={setCreateIncomeOpen}
        detailsEvent={detailsEvent}
        onDetailsEventChange={setDetailsEvent}
        onSaved={handleSaved}
      />

      {/* On phones the list drops its card, so entry cards don't nest. */}
      <Card className="max-sm:overflow-visible max-sm:bg-transparent max-sm:py-0 max-sm:ring-0">
        {filters.pendingStatus === "pending" && totalCount > 0 && (
          <CardHeader className="max-sm:px-0">
            <div className="flex min-w-0 items-center">
              <Button
                type="button"
                onClick={() => void clearFilteredPending()}
                disabled={pageLoading}
              >
                <CircleCheckIcon />
                Clear {totalCount.toLocaleString()} pending
              </Button>
            </div>
          </CardHeader>
        )}
        <CardContent className="max-sm:px-0">
          <FilterPanel
            expanded={filtersExpanded}
            onExpandedChange={setFiltersExpanded}
            activeCount={activeFilterCount}
            dirty={filtersDirty}
            busy={pageLoading}
            resetDisabled={activeFilterCount === 0 && !filtersDirty}
            onApply={() => void applyFilters()}
            onReset={() => void resetFilters()}
            className="mb-4"
          >
            <FilterSearchField
              id={searchId}
              value={filterDraft.search}
              onChange={(search) => patchFilterDraft({ search })}
            />

            <div className="grid gap-3 sm:grid-cols-3">
              <StatusTypeDirectionControls
                draft={filterDraft}
                onPatch={patchFilterDraft}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <DateRangeFilters
                draft={filterDraft}
                onPatch={patchFilterDraft}
                startDateId={startDateId}
                endDateId={endDateId}
              />
            </div>

            <AmountAndAccountFilters
              draft={filterDraft}
              onPatch={patchFilterDraft}
              funds={funds}
              wallets={wallets}
              minAmountId={minAmountId}
              maxAmountId={maxAmountId}
            />
          </FilterPanel>

          {/* Phones keep only the pager under the list. */}
          {showPagination && (
            <div className="mb-4 max-sm:hidden">
              <TransactionsPagination {...paginationProps} />
            </div>
          )}

          <div
            className={cn(
              "flex flex-col gap-1.5",
              pageLoading && "pointer-events-none opacity-60",
            )}
          >
            {events.length === 0 ? (
              <div className="text-muted-foreground flex flex-col items-center gap-3 py-10 text-center">
                <p className="text-sm">
                  {activeFilterCount > 0
                    ? "No transactions match your filters."
                    : "No transactions yet."}
                </p>
                {activeFilterCount > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void resetFilters()}
                    disabled={pageLoading}
                  >
                    <RotateCcwIcon />
                    Clear filters
                  </Button>
                )}
              </div>
            ) : (
              markDeletedEntries(events, { wallets, funds }).map((ev) => (
                <TransactionEventCard
                  key={ev.id}
                  event={scopeToEntries(ev, filters)}
                  locked={usesDeletedEntry(ev, { wallets, funds })}
                  onClick={() => openDetails(ev)}
                />
              ))
            )}
          </div>

          <div className="mt-4 flex flex-col gap-3">
            {showPagination && <TransactionsPagination {...paginationProps} />}
            {totalCount > TRANSACTIONS_PAGE_SIZE_OPTIONS[0] && (
              <div className="flex items-center justify-end gap-2">
                <Label htmlFor={pageSizeId}>Per page</Label>
                <Select
                  value={String(pageSize)}
                  onValueChange={handlePageSizeChange}
                  disabled={pageLoading}
                >
                  <SelectTrigger id={pageSizeId} size="sm" className="min-w-16">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent align="end">
                    {TRANSACTIONS_PAGE_SIZE_OPTIONS.map((option) => (
                      <SelectItem key={option} value={String(option)}>
                        {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
