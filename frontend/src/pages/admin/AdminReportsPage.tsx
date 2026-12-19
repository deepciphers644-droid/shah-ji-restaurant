import {
  BarChart3,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Flame,
  Info,
  PieChart,
  Search,
  ShoppingBag,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { AdminCard, AdminLayout } from '../../components/admin';
import { Button } from '../../components/ui';
import {
  ADMIN_REPORT_SNAPSHOTS,
  REPORT_DATE_OPTIONS,
} from '../../data/adminModule4Data';
import type {
  AdminReportDateRange,
  AdminReportSnapshot,
  SalesPoint,
} from '../../types/admin';
import { formatPKR } from '../../utils/formatPKR';

function formatAxisCompact(value: number): string {
  if (value === 0) return '0';
  if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
  if (value >= 1000) return `${Math.round(value / 1000)}k`;
  return String(value);
}

const DEFAULT_CUSTOM_START = '2026-12-01';
const DEFAULT_CUSTOM_END = '2026-12-16';

function parseIsoDay(iso: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const d = new Date(Date.UTC(year, month, day));
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

function formatShortDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

function buildCustomDemoSnapshot(startIso: string, endIso: string): {
  snapshot: AdminReportSnapshot;
  days: number;
  error: string | null;
} {
  const start = parseIsoDay(startIso);
  const end = parseIsoDay(endIso);
  if (!start || !end) {
    return {
      snapshot: ADMIN_REPORT_SNAPSHOTS['7d'],
      days: 7,
      error: 'Select valid start and end dates to generate a custom range preview.',
    };
  }
  const diffMs = end.getTime() - start.getTime();
  if (diffMs < 0) {
    return {
      snapshot: {
        totalOrders: 0,
        salesSummaryPkr: 0,
        completedOrders: 0,
        cancelledOrders: 0,
        avgOrderValuePkr: 0,
        deliveryCount: 0,
        pickupCount: 0,
        deliveryPercent: 0,
        pickupPercent: 0,
        salesSeries: [{ label: 'Invalid', amount: 0, ordersCount: 0 }],
        popularProducts: [],
      },
      days: 0,
      error: 'End date must be on or after the start date.',
    };
  }

  const days = Math.min(365, Math.max(1, Math.round(diffMs / 86400000) + 1));
  const base = ADMIN_REPORT_SNAPSHOTS['7d'];
  const factor = days / 7;

  const totalOrders = Math.max(1, Math.round(base.totalOrders * factor));
  const salesSummaryPkr = Math.round(base.salesSummaryPkr * factor);
  const completedOrders = Math.round(base.completedOrders * factor);
  const cancelledOrders = Math.round(base.cancelledOrders * factor);
  const deliveryCount = Math.round(totalOrders * (base.deliveryPercent / 100));
  const pickupCount = Math.max(0, totalOrders - deliveryCount);
  const deliveryPercent = totalOrders > 0 ? Math.round((deliveryCount / totalOrders) * 100) : 0;
  const pickupPercent = totalOrders > 0 ? 100 - deliveryPercent : 0;
  const avgOrderValuePkr = totalOrders > 0 ? Math.round(salesSummaryPkr / totalOrders) : 0;

  const bucketCount = Math.min(7, days);
  const salesSeries: SalesPoint[] = Array.from({ length: bucketCount }, (_, idx) => {
    const offsetDays = Math.round((idx * (days - 1)) / Math.max(1, bucketCount - 1));
    const bucketDate = new Date(start.getTime() + offsetDays * 86400000);
    const wave = 0.85 + ((idx * 3 + days) % 5) * 0.08;
    const baseBucketAmt = salesSummaryPkr / bucketCount;
    const baseBucketOrders = totalOrders / bucketCount;
    return {
      label: formatShortDate(bucketDate),
      amount: Math.round(baseBucketAmt * wave),
      ordersCount: Math.max(1, Math.round(baseBucketOrders * wave)),
    };
  });

  const popularProducts = base.popularProducts.map((item) => ({
    ...item,
    unitsSold: Math.max(1, Math.round(item.unitsSold * factor)),
    revenuePkr: Math.round(item.revenuePkr * factor),
  }));

  return {
    snapshot: {
      totalOrders,
      salesSummaryPkr,
      completedOrders,
      cancelledOrders,
      avgOrderValuePkr,
      deliveryCount,
      pickupCount,
      deliveryPercent,
      pickupPercent,
      salesSeries,
      popularProducts,
    },
    days,
    error: null,
  };
}

export function AdminReportsPage() {
  const [dateRange, setDateRange] = useState<AdminReportDateRange>('7d');
  const [customStart, setCustomStart] = useState(DEFAULT_CUSTOM_START);
  const [customEnd, setCustomEnd] = useState(DEFAULT_CUSTOM_END);
  const [searchQuery, setSearchQuery] = useState('');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const customResult = useMemo(
    () => buildCustomDemoSnapshot(customStart, customEnd),
    [customStart, customEnd],
  );

  const snapshot =
    dateRange === 'custom'
      ? customResult.snapshot
      : ADMIN_REPORT_SNAPSHOTS[dateRange];

  const completionRate = useMemo(() => {
    if (snapshot.totalOrders === 0) return 0;
    return Math.round((snapshot.completedOrders / snapshot.totalOrders) * 100);
  }, [snapshot]);

  const cancellationRate = useMemo(() => {
    if (snapshot.totalOrders === 0) return 0;
    return ((snapshot.cancelledOrders / snapshot.totalOrders) * 100).toFixed(1);
  }, [snapshot]);

  const filteredPopularProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return snapshot.popularProducts;
    return snapshot.popularProducts.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.categoryName.toLowerCase().includes(q),
    );
  }, [snapshot, searchQuery]);

  /* Bar + Trend Chart Geometry */
  const chartModel = useMemo(() => {
    const svgW = 620;
    const svgH = 240;
    const padLeft = 52;
    const padRight = 20;
    const padTop = 20;
    const padBottom = 34;
    const plotW = svgW - padLeft - padRight;
    const plotH = svgH - padTop - padBottom;

    const maxAmount = Math.max(...snapshot.salesSeries.map((d) => d.amount), 10000);
    const stepBase =
      maxAmount > 1000000 ? 500000 : maxAmount > 100000 ? 100000 : 10000;
    const yMax = Math.ceil(maxAmount / stepBase) * stepBase;
    const ticks = [0, yMax * 0.25, yMax * 0.5, yMax * 0.75, yMax];

    const slotWidth = plotW / Math.max(snapshot.salesSeries.length, 1);
    const barWidth = Math.min(44, Math.max(22, slotWidth * 0.5));

    const bars = snapshot.salesSeries.map((pt, index) => {
      const centerX = padLeft + slotWidth * index + slotWidth / 2;
      const barH = Math.max(4, (pt.amount / yMax) * plotH);
      const y = padTop + plotH - barH;
      return {
        ...pt,
        centerX,
        x: centerX - barWidth / 2,
        y,
        width: barWidth,
        height: barH,
      };
    });

    return {
      svgW,
      svgH,
      padLeft,
      padRight,
      padTop,
      plotW,
      plotH,
      yMax,
      ticks,
      bars,
    };
  }, [snapshot]);

  const activeBar =
    hoveredIdx !== null
      ? chartModel.bars[hoveredIdx]
      : chartModel.bars[chartModel.bars.length - 1];

  /* Donut geometry for Delivery vs Pickup */
  const radius = 56;
  const strokeWidth = 18;
  const circumference = 2 * Math.PI * radius;
  const deliveryDash = (snapshot.deliveryPercent / 100) * circumference;
  const pickupDash = circumference - deliveryDash;

  return (
    <AdminLayout
      pageTitle="Reports & Analytics"
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      searchPlaceholder="Search popular products..."
    >
      <div className="space-y-6">
        {/* Page Heading + Date Filter Controls */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-3xl sm:text-4xl text-ink tracking-tight uppercase leading-none">
                Reports & Analytics
              </h1>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-pill bg-surface border border-border text-[11px] font-semibold text-muted">
                <Info className="w-3 h-3 text-primary" aria-hidden="true" />
                <span>Demo Data · Local session only</span>
              </span>
            </div>
            <p className="text-sm text-body">
              Track revenue, order outcomes, fulfillment mix, and top-performing menu items.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Segmented Date Filter Buttons (Desktop/Tablet) */}
            <div
              role="group"
              aria-label="Report date range"
              className="hidden sm:inline-flex items-center gap-1 p-1 rounded-pill bg-surface border border-border"
            >
              {REPORT_DATE_OPTIONS.map((opt) => {
                const active = dateRange === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setDateRange(opt.value);
                      setHoveredIdx(null);
                    }}
                    className={`px-3.5 py-1.5 rounded-pill text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-primary text-on-primary shadow-sm'
                        : 'text-body hover:text-ink hover:bg-cream'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {/* Compact Select (Mobile) */}
            <div className="relative sm:hidden">
              <Calendar
                className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <label htmlFor="reports-mobile-date" className="sr-only">
                Select report date range
              </label>
              <select
                id="reports-mobile-date"
                value={dateRange}
                onChange={(e) => {
                  setDateRange(e.target.value as AdminReportDateRange);
                  setHoveredIdx(null);
                }}
                className="appearance-none bg-surface border border-border rounded-pill pl-10 pr-9 py-2 text-xs font-semibold text-ink focus:outline-none focus:border-primary"
              >
                {REPORT_DATE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="w-4 h-4 text-muted absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
            </div>
          </div>
        </div>

        {/* Custom Date Range Controls */}
        {dateRange === 'custom' && (
          <AdminCard padding="md">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 flex-1 max-w-lg">
                <label className="space-y-1.5">
                  <span className="block text-xs font-bold text-ink">Start Date</span>
                  <input
                    type="date"
                    value={customStart}
                    onChange={(e) => {
                      setCustomStart(e.target.value);
                      setHoveredIdx(null);
                    }}
                    className="w-full min-h-[42px] bg-surface border border-border rounded-input px-3 text-sm text-ink focus:outline-none focus:border-primary"
                  />
                </label>
                <label className="space-y-1.5">
                  <span className="block text-xs font-bold text-ink">End Date</span>
                  <input
                    type="date"
                    value={customEnd}
                    onChange={(e) => {
                      setCustomEnd(e.target.value);
                      setHoveredIdx(null);
                    }}
                    className="w-full min-h-[42px] bg-surface border border-border rounded-input px-3 text-sm text-ink focus:outline-none focus:border-primary"
                  />
                </label>
              </div>
              <div className="text-xs font-medium text-muted">
                {customResult.error ? (
                  <span role="alert" className="text-danger font-bold">
                    {customResult.error}
                  </span>
                ) : (
                  <span>
                    Showing scaled demo figures across{' '}
                    <strong className="text-ink tabular-nums">
                      {customResult.days} {customResult.days === 1 ? 'day' : 'days'}
                    </strong>
                    .
                  </span>
                )}
              </div>
            </div>
          </AdminCard>
        )}

        {/* Row 1: 4 Summary KPI Cards */}
        <section
          aria-label="Order and revenue summary metrics"
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
        >
          <AdminCard padding="md" className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-muted uppercase tracking-wider">
                Total Orders
              </span>
              <span className="w-8 h-8 rounded-full bg-primary-soft text-primary inline-flex items-center justify-center">
                <ShoppingBag className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>
            <p className="font-display text-3xl text-ink tabular-nums leading-none">
              {snapshot.totalOrders.toLocaleString()}
            </p>
            <p className="text-xs text-muted tabular-nums">
              Avg. ticket: <strong className="text-ink">{formatPKR(snapshot.avgOrderValuePkr)}</strong>
            </p>
          </AdminCard>

          <AdminCard padding="md" className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-muted uppercase tracking-wider">
                Sales Summary
              </span>
              <span className="w-8 h-8 rounded-full bg-warning-soft text-amber-800 inline-flex items-center justify-center">
                <TrendingUp className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>
            <p className="font-display text-3xl text-primary tabular-nums leading-none">
              {formatPKR(snapshot.salesSummaryPkr)}
            </p>
            <p className="text-xs text-muted">
              Gross revenue for selected range
            </p>
          </AdminCard>

          <AdminCard padding="md" className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-muted uppercase tracking-wider">
                Completed Orders
              </span>
              <span className="w-8 h-8 rounded-full bg-emerald-50 text-success inline-flex items-center justify-center">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>
            <p className="font-display text-3xl text-ink tabular-nums leading-none">
              {snapshot.completedOrders.toLocaleString()}
            </p>
            <p className="text-xs text-success font-semibold tabular-nums">
              {completionRate}% completion rate
            </p>
          </AdminCard>

          <AdminCard padding="md" className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-muted uppercase tracking-wider">
                Cancelled Orders
              </span>
              <span className="w-8 h-8 rounded-full bg-red-50 text-danger inline-flex items-center justify-center">
                <XCircle className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>
            <p className="font-display text-3xl text-ink tabular-nums leading-none">
              {snapshot.cancelledOrders.toLocaleString()}
            </p>
            <p className="text-xs text-muted tabular-nums">
              {cancellationRate}% cancellation rate
            </p>
          </AdminCard>
        </section>

        {/* Row 2: Sales Trend Bar Chart + Delivery vs Pickup Breakdown */}
        <section
          aria-label="Revenue trend and fulfillment breakdown"
          className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch"
        >
          {/* Sales Summary Chart */}
          <div className="lg:col-span-8">
            <AdminCard padding="lg" className="h-full flex flex-col justify-between gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span
                    className="w-9 h-9 rounded-full bg-primary text-on-primary inline-flex items-center justify-center shrink-0"
                    aria-hidden="true"
                  >
                    <BarChart3 className="w-4 h-4" />
                  </span>
                  <div>
                    <h2 className="font-display text-xl sm:text-2xl text-ink tracking-tight uppercase leading-none">
                      Sales Summary Breakdown
                    </h2>
                    {activeBar && (
                      <p className="text-xs text-muted mt-1 tabular-nums">
                        {activeBar.label}:{' '}
                        <strong className="text-primary">
                          {formatPKR(activeBar.amount)}
                        </strong>{' '}
                        · {activeBar.ordersCount} orders
                      </p>
                    )}
                  </div>
                </div>

                <span className="text-xs font-semibold text-muted">
                  Hover bars to inspect period totals
                </span>
              </div>

              <div className="w-full overflow-hidden">
                <svg
                  viewBox={`0 0 ${chartModel.svgW} ${chartModel.svgH}`}
                  className="w-full h-auto block select-none"
                  role="img"
                  aria-label="Sales revenue bar chart"
                >
                  {/* Gridlines & Y-axis ticks */}
                  {chartModel.ticks.map((tick) => {
                    const y =
                      chartModel.padTop +
                      chartModel.plotH -
                      (tick / chartModel.yMax) * chartModel.plotH;
                    return (
                      <g key={tick}>
                        <line
                          x1={chartModel.padLeft}
                          x2={chartModel.svgW - chartModel.padRight}
                          y1={y}
                          y2={y}
                          stroke="#eadfcf"
                          strokeWidth="1"
                          strokeDasharray={tick === 0 ? undefined : '3 3'}
                        />
                        <text
                          x={chartModel.padLeft - 8}
                          y={y + 4}
                          textAnchor="end"
                          className="fill-[#78716c] text-[11px] font-medium tabular-nums"
                        >
                          {formatAxisCompact(tick)}
                        </text>
                      </g>
                    );
                  })}

                  {/* Bars & X-axis labels */}
                  {chartModel.bars.map((bar, idx) => {
                    const isActive =
                      hoveredIdx === idx ||
                      (hoveredIdx === null && idx === chartModel.bars.length - 1);
                    return (
                      <g
                        key={bar.label}
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredIdx(idx)}
                        onMouseLeave={() => setHoveredIdx(null)}
                      >
                        <rect
                          x={bar.x}
                          y={bar.y}
                          width={bar.width}
                          height={bar.height}
                          rx="8"
                          fill={isActive ? '#d62828' : '#f4b400'}
                          fillOpacity={isActive ? 1 : 0.82}
                        />
                        <text
                          x={bar.centerX}
                          y={chartModel.svgH - 10}
                          textAnchor="middle"
                          className={`text-[11px] ${
                            isActive
                              ? 'fill-[#d62828] font-bold'
                              : 'fill-[#78716c] font-medium'
                          }`}
                        >
                          {bar.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </AdminCard>
          </div>

          {/* Delivery vs Pickup Donut Card */}
          <div className="lg:col-span-4">
            <AdminCard padding="lg" className="h-full flex flex-col justify-between gap-4">
              <div className="flex items-center gap-3">
                <span
                  className="w-9 h-9 rounded-full bg-primary text-on-primary inline-flex items-center justify-center shrink-0"
                  aria-hidden="true"
                >
                  <PieChart className="w-4 h-4" />
                </span>
                <h2 className="font-display text-xl sm:text-2xl text-ink tracking-tight uppercase leading-none">
                  Delivery vs Pickup
                </h2>
              </div>

              <div className="flex flex-col items-center justify-center gap-5 my-auto py-1">
                <div className="relative w-[144px] h-[144px] shrink-0">
                  <svg
                    viewBox="0 0 144 144"
                    className="w-full h-full -rotate-90"
                    role="img"
                    aria-label={`Delivery ${snapshot.deliveryPercent} percent, Pickup ${snapshot.pickupPercent} percent`}
                  >
                    <circle
                      cx="72"
                      cy="72"
                      r={radius}
                      fill="none"
                      stroke="#f4b400"
                      strokeWidth={strokeWidth}
                      strokeDasharray={`${pickupDash} ${circumference}`}
                      strokeDashoffset={-deliveryDash}
                    />
                    <circle
                      cx="72"
                      cy="72"
                      r={radius}
                      fill="none"
                      stroke="#d62828"
                      strokeWidth={strokeWidth}
                      strokeDasharray={`${deliveryDash} ${circumference}`}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="font-display text-3xl text-ink leading-none tabular-nums">
                      {snapshot.deliveryPercent}%
                    </span>
                    <span className="text-xs font-medium text-muted mt-0.5">
                      Delivery
                    </span>
                  </div>
                </div>

                <div className="w-full space-y-2.5">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="inline-flex items-center gap-2 text-ink font-medium">
                      <span
                        className="w-2.5 h-2.5 rounded-full bg-primary shrink-0"
                        aria-hidden="true"
                      />
                      <span>Delivery Orders</span>
                    </span>
                    <span className="font-bold text-ink tabular-nums">
                      {snapshot.deliveryPercent}%{' '}
                      <span className="text-xs font-normal text-muted">
                        ({snapshot.deliveryCount.toLocaleString()})
                      </span>
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="inline-flex items-center gap-2 text-ink font-medium">
                      <span
                        className="w-2.5 h-2.5 rounded-full bg-warning shrink-0"
                        aria-hidden="true"
                      />
                      <span>Pickup Orders</span>
                    </span>
                    <span className="font-bold text-ink tabular-nums">
                      {snapshot.pickupPercent}%{' '}
                      <span className="text-xs font-normal text-muted">
                        ({snapshot.pickupCount.toLocaleString()})
                      </span>
                    </span>
                  </div>
                </div>
              </div>
            </AdminCard>
          </div>
        </section>

        {/* Row 3: Popular Products Table */}
        <AdminCard padding="none" className="overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-full bg-primary-soft text-primary inline-flex items-center justify-center">
                <Flame className="w-4 h-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-xl sm:text-2xl text-ink tracking-tight uppercase leading-none">
                  Popular Products
                </h2>
                <p className="text-xs text-muted mt-0.5">
                  Top-selling menu items and deals by units sold and gross revenue
                </p>
              </div>
            </div>

            <div className="relative w-full sm:w-64">
              <Search
                className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter popular items..."
                aria-label="Filter popular products"
                className="w-full h-10 bg-cream/60 border border-border rounded-pill pl-10 pr-4 text-xs sm:text-sm text-ink placeholder:text-muted focus:outline-none focus:bg-surface focus:border-primary"
              />
            </div>
          </div>

          {filteredPopularProducts.length === 0 ? (
            <div className="py-12 px-6 text-center space-y-3">
              <p className="text-sm font-bold text-ink">
                No popular products match &ldquo;{searchQuery}&rdquo;
              </p>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setSearchQuery('')}
              >
                Clear Filter
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[700px]">
                <thead>
                  <tr className="bg-cream/80 border-b border-border text-xs font-bold text-ink">
                    <th className="py-3.5 px-4 w-16">Rank</th>
                    <th className="py-3.5 px-4">Product Name</th>
                    <th className="py-3.5 px-4">Category</th>
                    <th className="py-3.5 px-4 text-right">Units Sold</th>
                    <th className="py-3.5 px-4 w-48">Sales Share</th>
                    <th className="py-3.5 px-4 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/75 text-sm">
                  {filteredPopularProducts.map((product, index) => (
                    <tr key={product.id} className="hover:bg-cream/45 transition-colors">
                      <td className="py-3.5 px-4 font-bold text-primary tabular-nums">
                        #{index + 1}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-ink">
                        {product.name}
                      </td>
                      <td className="py-3.5 px-4 text-body whitespace-nowrap">
                        {product.categoryName}
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold text-ink tabular-nums whitespace-nowrap">
                        {product.unitsSold.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="flex-1 h-2 rounded-pill bg-cream overflow-hidden border border-border/60">
                            <div
                              className="h-full rounded-pill bg-primary"
                              style={{ width: `${Math.min(100, product.sharePercent * 2)}%` }}
                            />
                          </div>
                          <span className="text-xs font-semibold text-muted tabular-nums w-9 text-right">
                            {product.sharePercent}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-ink tabular-nums whitespace-nowrap">
                        {formatPKR(product.revenuePkr)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </AdminCard>
      </div>
    </AdminLayout>
  );
}
