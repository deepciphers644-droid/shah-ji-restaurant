import { ArrowRight, ClipboardList, Eye, SearchX } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { AdminRecentOrder } from '../../../types/admin';
import { formatPKR } from '../../../utils/formatPKR';
import { AdminCard } from '../AdminCard';
import { AdminStatusBadge } from '../AdminStatusBadge';

interface RecentOrdersCardProps {
  orders: AdminRecentOrder[];
  searchQuery: string;
  onClearSearch?: () => void;
  onViewOrder: (order: AdminRecentOrder) => void;
}

export function RecentOrdersCard({
  orders,
  searchQuery,
  onClearSearch,
  onViewOrder,
}: RecentOrdersCardProps) {
  return (
    <AdminCard padding="none" className="h-full flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className="w-9 h-9 rounded-full bg-primary-soft text-primary inline-flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            <ClipboardList className="w-4 h-4" />
          </span>
          <div>
            <h2 className="font-display text-xl sm:text-2xl text-ink tracking-tight uppercase leading-none">
              Recent Orders
            </h2>
            {searchQuery.trim() && (
              <p className="text-xs text-muted mt-1">
                Filtering by &ldquo;{searchQuery.trim()}&rdquo;
              </p>
            )}
          </div>
        </div>

        <Link
          to="/admin/orders"
          className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:text-primary-dark hover:underline whitespace-nowrap shrink-0"
        >
          <span>View All</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
      </div>

      {/* Table or Empty State */}
      {orders.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center px-6 py-12 space-y-3">
          <span className="w-12 h-12 rounded-full bg-cream border border-border flex items-center justify-center text-muted">
            <SearchX className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <p className="text-sm font-bold text-ink">No matching orders found</p>
            <p className="text-xs text-muted">
              Try a different order number, customer name, or delivery type.
            </p>
          </div>
          {onClearSearch && (
            <button
              type="button"
              onClick={onClearSearch}
              className="px-4 py-2 rounded-pill bg-primary text-on-primary text-xs font-bold hover:bg-primary-dark transition-colors cursor-pointer"
            >
              Clear Search
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto flex-1">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="bg-cream/80 border-b border-border text-xs font-bold text-ink">
                <th className="py-3 px-4">Order #</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Items</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4 text-right">Total</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70 text-sm">
              {orders.map((order) => (
                <tr
                  key={order.id}
                  className="hover:bg-cream/45 transition-colors"
                >
                  <td className="py-3 px-4 font-bold text-ink tabular-nums whitespace-nowrap">
                    {order.orderNumber}
                  </td>
                  <td className="py-3 px-4 font-medium text-ink whitespace-nowrap">
                    {order.customerName}
                  </td>
                  <td className="py-3 px-4 text-body tabular-nums whitespace-nowrap">
                    {order.itemCount} {order.itemCount === 1 ? 'Item' : 'Items'}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span className="text-body underline decoration-border underline-offset-4">
                      {order.type}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-bold text-ink tabular-nums whitespace-nowrap">
                    {formatPKR(order.totalPkr)}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <AdminStatusBadge status={order.status} />
                  </td>
                  <td className="py-3 px-4 text-muted tabular-nums whitespace-nowrap">
                    {order.timeLabel}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onViewOrder(order)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-pill bg-primary text-on-primary text-xs font-bold hover:bg-primary-dark transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>View</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminCard>
  );
}
