import {
  Check,
  Eye,
  Filter,
  Info,
  RotateCcw,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ADMIN_ORDER_STATUS_OPTIONS,
  AdminCard,
  AdminLayout,
  AdminOrderDetailDrawer,
  AdminStatusBadge,
} from '../../components/admin';
import { Button, Select, Tabs, type TabItem } from '../../components/ui';
import { useAdminOrders } from '../../context/AdminOrdersContext';
import { useToast } from '../../hooks';
import type { AdminManagedOrder, AdminOrderStatus } from '../../types/admin';
import { formatPKR } from '../../utils/formatPKR';

type OrderTabId =
  | 'all'
  | 'new'
  | 'confirmed'
  | 'preparing'
  | 'ready'
  | 'out_for_delivery'
  | 'completed'
  | 'cancelled';

type DateRangeFilter = 'all' | 'today' | 'yesterday' | '7d' | '30d';
type OrderTypeFilter = 'all' | 'Delivery' | 'Pickup';
type StatusFilter = 'all' | AdminOrderStatus;

const VALID_TAB_IDS: ReadonlySet<string> = new Set([
  'all',
  'new',
  'confirmed',
  'preparing',
  'ready',
  'out_for_delivery',
  'completed',
  'cancelled',
]);

const TAB_TO_STATUS: Partial<Record<OrderTabId, AdminOrderStatus>> = {
  new: 'New',
  confirmed: 'Confirmed',
  preparing: 'Preparing',
  ready: 'Ready for Pickup',
  out_for_delivery: 'Out for Delivery',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export function AdminOrdersPage() {
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const { orders, updateOrderStatus, assignRider } = useAdminOrders();

  const initialTabParam = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState<OrderTabId>(
    initialTabParam && VALID_TAB_IDS.has(initialTabParam)
      ? (initialTabParam as OrderTabId)
      : 'all',
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState<DateRangeFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [typeFilter, setTypeFilter] = useState<OrderTypeFilter>('all');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  useEffect(() => {
    const param = searchParams.get('tab');
    if (param && VALID_TAB_IDS.has(param) && param !== activeTab) {
      setActiveTab(param as OrderTabId);
    }
  }, [searchParams, activeTab]);

  const handleTabChange = (nextTab: OrderTabId) => {
    setActiveTab(nextTab);
    const nextParams = new URLSearchParams(searchParams);
    if (nextTab === 'all') {
      nextParams.delete('tab');
    } else {
      nextParams.set('tab', nextTab);
    }
    setSearchParams(nextParams, { replace: true });
  };

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) ?? null,
    [orders, selectedOrderId],
  );

  const openOrderDrawer = (order: AdminManagedOrder) => {
    setSelectedOrderId(order.id);
  };

  const tabItems: TabItem[] = useMemo(() => {
    const countByStatus = (status: AdminOrderStatus) =>
      orders.filter((o) => o.status === status).length;

    return [
      { id: 'all', label: 'All Orders', count: orders.length },
      { id: 'new', label: 'New Orders', count: countByStatus('New') },
      { id: 'confirmed', label: 'Confirmed', count: countByStatus('Confirmed') },
      { id: 'preparing', label: 'Preparing', count: countByStatus('Preparing') },
      {
        id: 'ready',
        label: 'Ready for Pickup',
        count: countByStatus('Ready for Pickup'),
      },
      {
        id: 'out_for_delivery',
        label: 'Out for Delivery',
        count: countByStatus('Out for Delivery'),
      },
      { id: 'completed', label: 'Completed', count: countByStatus('Completed') },
      { id: 'cancelled', label: 'Cancelled', count: countByStatus('Cancelled') },
    ];
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const requiredStatus = TAB_TO_STATUS[activeTab];

    return orders.filter((order) => {
      if (requiredStatus && order.status !== requiredStatus) return false;

      if (dateFilter === 'today' && order.dateBucket !== 'today') return false;
      if (dateFilter === 'yesterday' && order.dateBucket !== 'yesterday') return false;
      if (
        dateFilter === '7d' &&
        order.dateBucket !== 'today' &&
        order.dateBucket !== 'yesterday' &&
        order.dateBucket !== '7d'
      ) {
        return false;
      }

      if (statusFilter !== 'all' && order.status !== statusFilter) return false;
      if (typeFilter !== 'all' && order.orderType !== typeFilter) return false;

      if (q) {
        const matchesOrderNo = order.orderNumber.toLowerCase().includes(q);
        const matchesCustomer = order.customerName.toLowerCase().includes(q);
        const matchesPhone = order.customerPhone.toLowerCase().includes(q);
        if (!matchesOrderNo && !matchesCustomer && !matchesPhone) return false;
      }

      return true;
    });
  }, [orders, activeTab, dateFilter, statusFilter, typeFilter, searchQuery]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    dateFilter !== 'all' ||
    statusFilter !== 'all' ||
    typeFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setDateFilter('all');
    setStatusFilter('all');
    setTypeFilter('all');
  };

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
      pageTitle="Orders"
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      searchPlaceholder="Search by order # or customer..."
    >
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-3xl sm:text-4xl text-ink tracking-tight uppercase leading-none">
                Order Management
              </h1>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-pill bg-surface border border-border text-[11px] font-semibold text-muted">
                <Info className="w-3 h-3 text-primary" aria-hidden="true" />
                <span>Demo Data · No real-time sync</span>
              </span>
            </div>
            <p className="text-sm text-body">
              Review incoming orders, manage preparation progress, and inspect full order details.
            </p>
          </div>
        </div>

        {/* Status Tabs (8 Required Tabs) */}
        <div className="w-full overflow-x-auto pb-1">
          <Tabs
            items={tabItems}
            activeId={activeTab}
            onChange={(id) => handleTabChange(id as OrderTabId)}
            ariaLabel="Order queue tabs"
          />
        </div>

        {/* Filters Card */}
        <AdminCard padding="md">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5 items-end">
            <div className="lg:col-span-4 space-y-1.5">
              <label htmlFor="order-search-input" className="block text-xs font-bold text-ink">
                Search Order #
              </label>
              <div className="relative">
                <Search
                  className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="order-search-input"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="e.g. SHAG-1029 or Ayesha"
                  className="w-full min-h-[44px] bg-surface border border-border rounded-input pl-10 pr-3.5 text-sm text-ink placeholder:text-muted focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>
            </div>

            <div className="lg:col-span-2">
              <Select
                label="Date Range"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value as DateRangeFilter)}
                options={[
                  { value: 'all', label: 'All Dates' },
                  { value: 'today', label: 'Today' },
                  { value: 'yesterday', label: 'Yesterday' },
                  { value: '7d', label: 'Last 7 Days' },
                  { value: '30d', label: 'Last 30 Days' },
                ]}
              />
            </div>

            <div className="lg:col-span-2">
              <Select
                label="Order Status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                options={[
                  { value: 'all', label: 'All Statuses' },
                  ...ADMIN_ORDER_STATUS_OPTIONS,
                ]}
              />
            </div>

            <div className="lg:col-span-2">
              <Select
                label="Delivery / Pickup"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as OrderTypeFilter)}
                options={[
                  { value: 'all', label: 'All Types' },
                  { value: 'Delivery', label: 'Delivery' },
                  { value: 'Pickup', label: 'Pickup' },
                ]}
              />
            </div>

            <div className="lg:col-span-2 flex items-center justify-end">
              <Button
                variant="secondary"
                size="sm"
                fullWidth
                disabled={!hasActiveFilters}
                onClick={resetFilters}
                leftIcon={<RotateCcw className="w-4 h-4" />}
              >
                Reset
              </Button>
            </div>
          </div>
        </AdminCard>

        {/* Orders Table Container */}
        <AdminCard padding="none" className="overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-full bg-primary-soft text-primary inline-flex items-center justify-center">
                <Filter className="w-4 h-4" aria-hidden="true" />
              </span>
              <h2 className="font-display text-xl sm:text-2xl text-ink tracking-tight uppercase leading-none">
                Orders List
              </h2>
            </div>
            <span className="text-xs font-semibold text-muted tabular-nums">
              Showing {filteredOrders.length} of {orders.length} demo orders
            </span>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="py-14 px-6 text-center space-y-3">
              <div className="w-12 h-12 mx-auto rounded-full bg-cream border border-border flex items-center justify-center text-muted">
                <ShoppingBag className="w-5 h-5" aria-hidden="true" />
              </div>
              <p className="text-base font-bold text-ink">No orders match these filters</p>
              <p className="text-sm text-muted">
                Adjust your search, tab, or date/status filter to see matching orders.
              </p>
              {hasActiveFilters && (
                <Button variant="primary" size="sm" onClick={resetFilters}>
                  Clear Filters
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[960px]">
                <thead>
                  <tr className="bg-cream/80 border-b border-border text-xs font-bold text-ink">
                    <th className="py-3.5 px-4">Order #</th>
                    <th className="py-3.5 px-4">Customer</th>
                    <th className="py-3.5 px-4">Items</th>
                    <th className="py-3.5 px-4">Order Type</th>
                    <th className="py-3.5 px-4 text-right">Total</th>
                    <th className="py-3.5 px-4">Payment Method</th>
                    <th className="py-3.5 px-4">Date</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/75 text-sm">
                  {filteredOrders.map((order) => {
                    const totalQty = order.items.reduce(
                      (sum, item) => sum + item.quantity,
                      0,
                    );
                    return (
                      <tr key={order.id} className="hover:bg-cream/45 transition-colors">
                        <td className="py-3.5 px-4 font-bold text-ink tabular-nums whitespace-nowrap">
                          {order.orderNumber}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="font-semibold text-ink">{order.customerName}</div>
                          <div className="text-xs text-muted tabular-nums">
                            {order.customerPhone}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-body tabular-nums whitespace-nowrap">
                          {totalQty} {totalQty === 1 ? 'Item' : 'Items'}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap font-medium text-ink">
                          <div>{order.orderType}</div>
                          {order.assignedRiderName && (
                            <div className="text-[11px] text-primary font-semibold">
                              Rider: {order.assignedRiderName}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold text-ink tabular-nums whitespace-nowrap">
                          {formatPKR(order.totalPkr)}
                        </td>
                        <td className="py-3.5 px-4 text-body whitespace-nowrap">
                          {order.paymentMethod}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-muted tabular-nums whitespace-nowrap">
                          {order.dateLabel}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <AdminStatusBadge status={order.status} />
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {order.status === 'New' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleStatusUpdate(
                                      order.id,
                                      'Confirmed',
                                      'Accepted by admin.',
                                    )
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-pill bg-emerald-50 text-success border border-success/30 text-xs font-bold hover:bg-success hover:text-on-primary transition-colors cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Accept</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleStatusUpdate(
                                      order.id,
                                      'Cancelled',
                                      'Order rejected by restaurant admin.',
                                    )
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-pill bg-red-50 text-danger border border-danger/25 text-xs font-bold hover:bg-danger hover:text-white transition-colors cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Reject</span>
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => openOrderDrawer(order)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-pill bg-primary text-on-primary text-xs font-bold hover:bg-primary-dark transition-colors cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>View</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </AdminCard>
      </div>

      {/* Shared Detailed Order Drawer */}
      <AdminOrderDetailDrawer
        order={selectedOrder}
        onClose={() => setSelectedOrderId(null)}
        onUpdateStatus={handleStatusUpdate}
        onAssignRider={handleAssignRider}
      />
    </AdminLayout>
  );
}
