import { Calendar, ChevronDown, Info } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  AdminLayout,
  AdminOrderDetailDrawer,
} from '../../components/admin';
import {
  KpiSummaryRow,
  OrderActivityCard,
  OrdersAwaitingConfirmationCard,
  QuickActionsCard,
  RecentOrdersCard,
  SalesOverviewCard,
  SpecialDealSpotlightCard,
} from '../../components/admin/dashboard';
import { useAdminOrders } from '../../context/AdminOrdersContext';
import {
  DASHBOARD_DATE_OPTIONS,
  SALES_SERIES_BY_PERIOD,
} from '../../data/adminDashboard';
import { useToast } from '../../hooks';
import type {
  AdminKpiMetric,
  AdminManagedOrder,
  AdminOrderStatus,
  AdminRecentOrder,
  DashboardDateRange,
  OrderActivityBreakdown,
  SalesChartPeriod,
} from '../../types/admin';
import { formatPKR } from '../../utils/formatPKR';

const ACTIVE_STATUSES: ReadonlySet<AdminOrderStatus> = new Set([
  'Confirmed',
  'Preparing',
  'Ready for Pickup',
  'Out for Delivery',
]);

function filterOrdersByRange(
  orders: AdminManagedOrder[],
  range: DashboardDateRange,
): AdminManagedOrder[] {
  switch (range) {
    case 'today':
      return orders.filter((o) => o.dateBucket === 'today');
    case 'yesterday':
      return orders.filter((o) => o.dateBucket === 'yesterday');
    case '7d':
      return orders.filter(
        (o) =>
          o.dateBucket === 'today' ||
          o.dateBucket === 'yesterday' ||
          o.dateBucket === '7d',
      );
    case '30d':
    default:
      return orders;
  }
}

function getOrderTimeShort(dateLabel: string): string {
  const parts = dateLabel.split('·');
  return parts.length > 1 ? parts[1].trim() : dateLabel;
}

function toRecentOrder(order: AdminManagedOrder): AdminRecentOrder {
  const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    area: order.deliveryAddress ?? order.branchName ?? 'Counter Pickup',
    itemsSummary: order.items
      .map((item) => `${item.quantity}x ${item.productName}`)
      .join(', '),
    itemCount,
    type: order.orderType,
    totalPkr: order.totalPkr,
    status: order.status,
    timeLabel: getOrderTimeShort(order.dateLabel),
  };
}

function padTwo(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}

function buildShareLabel(count: number, total: number): string {
  if (total === 0) return '0% of orders';
  return `${Math.round((count / total) * 100)}% of orders`;
}

export function AdminDashboardPage() {
  const { showToast } = useToast();
  const { orders, updateOrderStatus, assignRider } = useAdminOrders();

  const [dateRange, setDateRange] = useState<DashboardDateRange>('today');
  const [salesPeriod, setSalesPeriod] = useState<SalesChartPeriod>('7d');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  const rangeOrders = useMemo(
    () => filterOrdersByRange(orders, dateRange),
    [orders, dateRange],
  );

  const awaitingOrders = useMemo(
    () => orders.filter((order) => order.status === 'New'),
    [orders],
  );

  const selectedOrder = useMemo(
    () => orders.find((order) => order.id === selectedOrderId) ?? null,
    [orders, selectedOrderId],
  );

  const metrics: AdminKpiMetric[] = useMemo(() => {
    const totalCount = rangeOrders.length;
    const newCount = rangeOrders.filter((o) => o.status === 'New').length;
    const activeCount = rangeOrders.filter((o) => ACTIVE_STATUSES.has(o.status)).length;
    const completedCount = rangeOrders.filter((o) => o.status === 'Completed').length;
    const cancelledCount = rangeOrders.filter((o) => o.status === 'Cancelled').length;
    const nonCancelledOrders = rangeOrders.filter((o) => o.status !== 'Cancelled');
    const totalSales = nonCancelledOrders.reduce((sum, o) => sum + o.totalPkr, 0);
    const avgOrderValue =
      nonCancelledOrders.length > 0
        ? Math.round(totalSales / nonCancelledOrders.length)
        : 0;

    return [
      {
        id: 'new',
        label: 'New Orders',
        value: padTwo(newCount),
        trend: buildShareLabel(newCount, totalCount),
        trendDirection: newCount > 0 ? 'up' : 'down',
        accent: 'red',
        sparkline: [1, 2, Math.max(1, newCount - 1), newCount, Math.max(0, newCount - 1), newCount],
      },
      {
        id: 'active',
        label: 'Active Orders',
        value: padTwo(activeCount),
        trend: buildShareLabel(activeCount, totalCount),
        trendDirection: activeCount > 0 ? 'up' : 'down',
        accent: 'yellow',
        sparkline: [2, 3, Math.max(1, activeCount - 1), activeCount, activeCount + 1, activeCount],
      },
      {
        id: 'completed',
        label: 'Completed Orders',
        value: padTwo(completedCount),
        trend: buildShareLabel(completedCount, totalCount),
        trendDirection: completedCount > 0 ? 'up' : 'down',
        accent: 'green',
        sparkline: [1, 2, 2, Math.max(1, completedCount - 1), completedCount, completedCount],
      },
      {
        id: 'cancelled',
        label: 'Cancelled Orders',
        value: padTwo(cancelledCount),
        trend: buildShareLabel(cancelledCount, totalCount),
        trendDirection: cancelledCount > 0 ? 'up' : 'down',
        accent: 'red',
        sparkline: [0, 1, 0, Math.max(0, cancelledCount - 1), cancelledCount, cancelledCount],
      },
      {
        id: 'sales',
        label: 'Total Sales',
        value: formatPKR(totalSales),
        trend: `Avg ${formatPKR(avgOrderValue)}`,
        trendDirection: totalSales > 0 ? 'up' : 'down',
        accent: 'yellow',
        sparkline: [
          Math.max(1, totalSales * 0.45),
          Math.max(1, totalSales * 0.62),
          Math.max(1, totalSales * 0.58),
          Math.max(1, totalSales * 0.78),
          Math.max(1, totalSales * 0.91),
          Math.max(1, totalSales),
        ],
      },
    ];
  }, [rangeOrders]);

  const activity: OrderActivityBreakdown = useMemo(() => {
    const total = rangeOrders.length;
    const deliveryCount = rangeOrders.filter((o) => o.orderType === 'Delivery').length;
    const pickupCount = rangeOrders.filter((o) => o.orderType === 'Pickup').length;
    const deliveryPercent = total > 0 ? Math.round((deliveryCount / total) * 100) : 0;
    const pickupPercent = total > 0 ? 100 - deliveryPercent : 0;

    return {
      deliveryPercent,
      pickupPercent,
      deliveryCount,
      pickupCount,
    };
  }, [rangeOrders]);

  const salesData = SALES_SERIES_BY_PERIOD[salesPeriod];

  const recentOrders = useMemo(() => {
    const mapped = rangeOrders.map(toRecentOrder);
    const q = searchQuery.trim().toLowerCase();
    if (!q) return mapped.slice(0, 6);
    return mapped.filter(
      (order) =>
        order.orderNumber.toLowerCase().includes(q) ||
        order.customerName.toLowerCase().includes(q) ||
        order.type.toLowerCase().includes(q) ||
        order.status.toLowerCase().includes(q) ||
        order.itemsSummary.toLowerCase().includes(q),
    );
  }, [rangeOrders, searchQuery]);

  const handleStatusUpdate = (
    orderId: string,
    nextStatus: AdminOrderStatus,
    note: string,
  ) => {
    const target = updateOrderStatus(orderId, nextStatus, note);
    if (target) {
      showToast(`Order ${target.orderNumber} updated to ${nextStatus}.`);
    }
  };

  const handleAssignRider = (orderId: string, riderId: string) => {
    const result = assignRider(orderId, riderId);
    if (!result.order) return;
    if (result.riderName) {
      showToast(`Assigned ${result.riderName} to ${result.order.orderNumber}.`);
    } else {
      showToast(`Rider removed from ${result.order.orderNumber}.`);
    }
  };

  return (
    <AdminLayout
      pageTitle="Dashboard"
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      searchPlaceholder="Search orders, menu items..."
    >
      <div className="space-y-6">
        {/* Dashboard Heading & Date Range Filter */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-3xl sm:text-4xl text-ink tracking-tight uppercase leading-none">
                Dashboard
              </h1>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-pill bg-surface border border-border text-[11px] font-semibold text-muted">
                <Info className="w-3 h-3 text-primary" aria-hidden="true" />
                <span>Demo Data · No real-time sync</span>
              </span>
            </div>
            <p className="text-sm text-body">
              Welcome back! Here&apos;s what&apos;s happening with your restaurant orders.
            </p>
          </div>

          <div className="relative self-start sm:self-auto">
            <Calendar
              className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="dashboard-date-filter" className="sr-only">
              Select dashboard date range
            </label>
            <select
              id="dashboard-date-filter"
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as DashboardDateRange)}
              className="appearance-none bg-surface border border-border rounded-pill pl-10 pr-9 py-2 text-xs sm:text-sm font-semibold text-ink shadow-sm hover:border-primary/50 focus:outline-none focus:border-primary cursor-pointer"
            >
              {DASHBOARD_DATE_OPTIONS.map((opt) => (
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

        {/* Row 1: 5 Summary KPI Cards (Derived from shared demo orders) */}
        <KpiSummaryRow metrics={metrics} />

        {/* Row 2: Orders Awaiting Confirmation Queue */}
        <OrdersAwaitingConfirmationCard
          orders={awaitingOrders}
          onViewOrder={(order) => setSelectedOrderId(order.id)}
          onAcceptOrder={(order) =>
            handleStatusUpdate(
              order.id,
              'Confirmed',
              'Order accepted from Dashboard awaiting queue.',
            )
          }
          onRejectOrder={(order) =>
            handleStatusUpdate(
              order.id,
              'Cancelled',
              'Order rejected from Dashboard awaiting queue.',
            )
          }
        />

        {/* Row 3: Sales Overview + Order Activity + Special Deal Spotlight */}
        <section
          aria-label="Analytics overview"
          className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch"
        >
          <div className="lg:col-span-12 xl:col-span-6">
            <SalesOverviewCard
              period={salesPeriod}
              onPeriodChange={setSalesPeriod}
              data={salesData}
            />
          </div>

          <div className="lg:col-span-6 xl:col-span-3">
            <OrderActivityCard breakdown={activity} />
          </div>

          <div className="lg:col-span-6 xl:col-span-3">
            <SpecialDealSpotlightCard />
          </div>
        </section>

        {/* Row 4: Recent Orders Table + Quick Actions */}
        <section
          aria-label="Operations and quick actions"
          className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch"
        >
          <div className="xl:col-span-8">
            <RecentOrdersCard
              orders={recentOrders}
              searchQuery={searchQuery}
              onClearSearch={() => setSearchQuery('')}
              onViewOrder={(order) => setSelectedOrderId(order.id)}
            />
          </div>

          <div className="xl:col-span-4">
            <QuickActionsCard />
          </div>
        </section>
      </div>

      {/* Reusable Order Details Drawer */}
      <AdminOrderDetailDrawer
        order={selectedOrder}
        onClose={() => setSelectedOrderId(null)}
        onUpdateStatus={handleStatusUpdate}
        onAssignRider={handleAssignRider}
      />
    </AdminLayout>
  );
}
