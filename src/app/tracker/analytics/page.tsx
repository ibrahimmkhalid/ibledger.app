"use client";

import {
  RefreshCwIcon,
  TrendingDownIcon,
  TrendingUpDownIcon,
  TrendingUpIcon,
} from "lucide-react";
import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

import { AnalyticsSkeleton } from "@/app/tracker/analytics/analytics-skeleton";
import {
  ExpandableChartCard,
  PlotlyChart,
  SpendingBars,
  StatCard,
  AverageToggle,
  CashflowScaleToggle,
  type CashflowScale,
  HiddenSeriesNote,
  TrendModeToggle,
  cashflowNetPlot,
  trendPlot,
  usePlotTheme,
} from "@/app/tracker/analytics/charts";
import {
  DATE_RANGE_PRESETS,
  GRANULARITY_LEVELS,
  GROUP_BY_LABELS,
  dateRangeForPreset,
  groupByForGranularity,
} from "@/app/tracker/analytics/lib/granularity";
import {
  analyticsFiltersKey,
  buildAnalyticsUrl,
  countActiveFilters,
  createDefaultAnalyticsFilters,
  createDefaultFilterDraft,
  draftToFilters,
  isDefaultAnalyticsFilters,
} from "@/app/tracker/analytics/lib/filters";
import type {
  AnalyticsFilterDraft,
  AnalyticsFilters,
  AnalyticsResponse,
  DateRangePreset,
  GranularityLevel,
  TrendMode,
} from "@/app/tracker/analytics/types";
import {
  FilterPanel,
  FilterSearchField,
  MultiSelectDropdown,
  SegmentedControl,
} from "@/app/tracker/components/filter-controls";
import { apiJson } from "@/app/tracker/lib/api";
import { checkBootstrapOrRedirect } from "@/app/tracker/lib/bootstrap";
import { fmtAmount } from "@/app/tracker/lib/format";
import type { Fund, Wallet } from "@/app/tracker/types";
export default function AnalyticsPage() {
  const router = useRouter();
  const searchId = useId();
  const dateRangeId = useId();

  const [loading, setLoading] = useState(true);
  const [pageLoading, setPageLoading] = useState(false);
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [filters, setFilters] = useState<AnalyticsFilters>(() =>
    createDefaultAnalyticsFilters(),
  );
  const [filterDraft, setFilterDraft] = useState<AnalyticsFilterDraft>(() =>
    createDefaultFilterDraft(),
  );
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [funds, setFunds] = useState<Fund[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [trendMode, setTrendMode] = useState<TrendMode>("cumulative");
  const [showAverage, setShowAverage] = useState(false);
  const [cashflowScale, setCashflowScale] = useState<CashflowScale>("log");
  const plotTheme = usePlotTheme();

  const dataBounds = useMemo(
    () => ({
      first: analytics?.range.firstTransactionAt ?? null,
      last: analytics?.range.lastTransactionAt ?? null,
    }),
    [analytics?.range.firstTransactionAt, analytics?.range.lastTransactionAt],
  );

  const granularityState = useMemo(
    () =>
      groupByForGranularity(
        filterDraft.datePreset,
        filterDraft.startDate,
        filterDraft.endDate,
        filterDraft.granularityLevel,
        dataBounds.first,
        dataBounds.last,
      ),
    [
      filterDraft.datePreset,
      filterDraft.startDate,
      filterDraft.endDate,
      filterDraft.granularityLevel,
      dataBounds.first,
      dataBounds.last,
    ],
  );

  // Only the bucket sizes this range can draw; one or none needs no control.
  const detailOptions = GRANULARITY_LEVELS.flatMap((level) => {
    const slot = granularityState.slots[level];
    return slot.groupBy && !slot.disabled
      ? [{ value: level, label: GROUP_BY_LABELS[slot.groupBy] }]
      : [];
  });

  /** The draft with granularity resolved against the range the data covers. */
  const resolvedDraft = useMemo(
    () => ({
      ...filterDraft,
      granularityLevel: granularityState.granularityLevel,
      groupBy: granularityState.groupBy,
    }),
    [filterDraft, granularityState],
  );

  const activeFilterCount = useMemo(
    () => countActiveFilters(filters),
    [filters],
  );
  const filtersDirty = useMemo(() => {
    try {
      return (
        analyticsFiltersKey(draftToFilters(resolvedDraft)) !==
        analyticsFiltersKey(filters)
      );
    } catch {
      return true;
    }
  }, [resolvedDraft, filters]);

  const loadAnalytics = useCallback(
    async (
      nextFilters: AnalyticsFilters,
      options?: { fullScreen?: boolean },
    ) => {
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

        const [walletsRes, fundsRes, analyticsRes] = await Promise.all([
          apiJson<{ wallets: Wallet[] }>("/api/wallets?summary=false"),
          apiJson<{ funds: Fund[] }>("/api/funds?summary=false"),
          apiJson<AnalyticsResponse>(buildAnalyticsUrl(nextFilters)),
        ]);

        setWallets(walletsRes.wallets);
        setFunds(fundsRes.funds);
        setAnalytics(analyticsRes);
      } catch (e) {
        toast.error(
          e instanceof Error ? e.message : "Failed to load analytics",
        );
      } finally {
        if (options?.fullScreen) {
          if (!redirected) setLoading(false);
        } else {
          setPageLoading(false);
        }
      }
    },
    [router],
  );

  const applyFilters = useCallback(async () => {
    try {
      const nextFilters = draftToFilters(resolvedDraft);
      setFilters(nextFilters);
      await loadAnalytics(nextFilters);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Invalid filters");
    }
  }, [resolvedDraft, loadAnalytics]);

  const resetFilters = useCallback(async () => {
    const defaults = createDefaultAnalyticsFilters();
    const defaultDraft = createDefaultFilterDraft();
    setFilters(defaults);
    setFilterDraft(defaultDraft);
    await loadAnalytics(defaults);
  }, [loadAnalytics]);

  const patchFilterDraft = useCallback(
    (patch: Partial<AnalyticsFilterDraft>) => {
      setFilterDraft((prev) => ({ ...prev, ...patch }));
    },
    [],
  );

  useEffect(() => {
    router.prefetch("/tracker");
    router.prefetch("/tracker/transactions");
    router.prefetch("/tracker/setup");
  }, [router]);

  useEffect(() => {
    // The page fetches itself on the client, so the load flag is set here.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadAnalytics(createDefaultAnalyticsFilters(), { fullScreen: true });
    // Mount-only initial load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) {
    return <AnalyticsSkeleton />;
  }

  const summary = analytics?.summary;
  const groupBy = analytics?.groupBy ?? "month";
  const timeSeries = analytics?.timeSeries ?? [];
  const cashflowNetChart = cashflowNetPlot(
    timeSeries,
    plotTheme,
    360,
    cashflowScale,
  );
  const walletTrendChart = trendPlot(
    analytics?.walletSeries ?? [],
    wallets.map((w) => w.id),
    groupBy,
    plotTheme,
    360,
    trendMode,
    showAverage,
  );
  const fundTrendChart = trendPlot(
    analytics?.fundSeries ?? [],
    funds.map((f) => f.id),
    groupBy,
    plotTheme,
    360,
    trendMode,
    showAverage,
  );
  const cashflowNetTickAxis = { points: timeSeries, groupBy };
  const walletTickAxis = {
    points: analytics?.walletSeries?.[0]?.points ?? [],
    groupBy,
  };
  const fundTickAxis = {
    points: analytics?.fundSeries?.[0]?.points ?? [],
    groupBy,
  };
  const netTone =
    summary && summary.net > 0
      ? "income"
      : summary && summary.net < 0
        ? "spending"
        : "neutral";
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Analytics</h1>
        <Button
          variant="outline"
          onClick={() => void loadAnalytics(filters)}
          disabled={pageLoading}
          aria-label="Refresh"
        >
          <RefreshCwIcon className={cn(pageLoading && "animate-spin")} />
          <span className="hidden sm:inline">Refresh</span>
        </Button>
      </div>

      <FilterPanel
        expanded={filtersExpanded}
        onExpandedChange={setFiltersExpanded}
        activeCount={activeFilterCount}
        dirty={filtersDirty}
        busy={pageLoading}
        resetDisabled={isDefaultAnalyticsFilters(filters) && !filtersDirty}
        onApply={() => void applyFilters()}
        onReset={() => void resetFilters()}
      >
        <FilterSearchField
          id={searchId}
          value={filterDraft.search}
          onChange={(search) => patchFilterDraft({ search })}
        />

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="flex min-w-0 flex-col gap-1.5">
            <Label htmlFor={dateRangeId}>Date range</Label>
            <Select
              value={filterDraft.datePreset}
              onValueChange={(value) =>
                patchFilterDraft({
                  datePreset: value as DateRangePreset,
                  ...dateRangeForPreset(value as DateRangePreset),
                })
              }
            >
              <SelectTrigger id={dateRangeId} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DATE_RANGE_PRESETS.map((preset) => (
                  <SelectItem key={preset.value} value={preset.value}>
                    {preset.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {detailOptions.length > 1 && (
            <SegmentedControl<GranularityLevel>
              label="Detail"
              value={resolvedDraft.granularityLevel}
              onChange={(granularityLevel) =>
                patchFilterDraft({ granularityLevel })
              }
              options={detailOptions}
            />
          )}

          <MultiSelectDropdown
            label="Funds"
            allLabel="All funds"
            options={funds}
            selectedIds={filterDraft.fundIds}
            onChange={(fundIds) => patchFilterDraft({ fundIds })}
          />

          <MultiSelectDropdown
            label="Wallets"
            allLabel="All wallets"
            options={wallets}
            selectedIds={filterDraft.walletIds}
            onChange={(walletIds) => patchFilterDraft({ walletIds })}
          />
        </div>
      </FilterPanel>

      <div
        className={cn(
          "flex flex-col gap-6 transition-opacity duration-200",
          pageLoading && "pointer-events-none opacity-60",
        )}
        aria-busy={pageLoading}
      >
        <div className="grid gap-4 md:grid-cols-3">
          <StatCard
            title="Net"
            value={fmtAmount(summary?.net ?? 0)}
            icon={<TrendingUpDownIcon className="size-4" />}
            tone={netTone}
          />
          <StatCard
            title="Income"
            value={fmtAmount(summary?.income ?? 0)}
            icon={<TrendingUpIcon className="size-4" />}
            tone="income"
          />
          <StatCard
            title="Spending"
            value={fmtAmount(summary?.spending ?? 0)}
            icon={<TrendingDownIcon className="size-4" />}
            tone={summary?.spending ? "spending" : "neutral"}
          />
        </div>

        <ExpandableChartCard
          title="Cash flow"
          action={
            <CashflowScaleToggle
              value={cashflowScale}
              onChange={setCashflowScale}
            />
          }
          expandedChildren={
            <PlotlyChart
              data={cashflowNetChart.data}
              layout={cashflowNetChart.layout}
              height={680}
              fill
              tickAxis={cashflowNetTickAxis}
              ariaLabel="Expanded cashflow chart"
            />
          }
        >
          <PlotlyChart
            data={cashflowNetChart.data}
            layout={cashflowNetChart.layout}
            height={360}
            tickAxis={cashflowNetTickAxis}
            ariaLabel="Cash flow chart"
          />
        </ExpandableChartCard>

        <section className="space-y-2">
          <div className="flex justify-end gap-2">
            <AverageToggle value={showAverage} onChange={setShowAverage} />
            <TrendModeToggle value={trendMode} onChange={setTrendMode} />
          </div>
          <div className="grid gap-6 xl:grid-cols-2">
            <ExpandableChartCard
              title="Wallet trend"
              expandedChildren={
                <PlotlyChart
                  data={walletTrendChart.data}
                  layout={walletTrendChart.layout}
                  height={680}
                  fill
                  tickAxis={walletTickAxis}
                  ariaLabel="Expanded wallet trend chart"
                />
              }
            >
              <PlotlyChart
                data={walletTrendChart.data}
                layout={walletTrendChart.layout}
                height={360}
                tickAxis={walletTickAxis}
                ariaLabel="Wallet trend chart"
              />
              <HiddenSeriesNote hidden={walletTrendChart.hidden} />
            </ExpandableChartCard>

            <ExpandableChartCard
              title="Fund trend"
              expandedChildren={
                <PlotlyChart
                  data={fundTrendChart.data}
                  layout={fundTrendChart.layout}
                  height={680}
                  fill
                  tickAxis={fundTickAxis}
                  ariaLabel="Expanded fund trend chart"
                />
              }
            >
              <PlotlyChart
                data={fundTrendChart.data}
                layout={fundTrendChart.layout}
                height={360}
                tickAxis={fundTickAxis}
                ariaLabel="Fund trend chart"
              />
              <HiddenSeriesNote hidden={fundTrendChart.hidden} />
            </ExpandableChartCard>
          </div>
        </section>

        <div className="grid gap-6 xl:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Wallet spending</CardTitle>
            </CardHeader>
            <CardContent>
              <SpendingBars
                rows={analytics?.walletSpending ?? []}
                emptyLabel="No wallet spending in this selection."
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Fund spending</CardTitle>
            </CardHeader>
            <CardContent>
              <SpendingBars
                rows={analytics?.categorizedSpending ?? []}
                emptyLabel="No fund spending in this selection."
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
