import {
  ArrowRight,
  BellRing,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  ShoppingBag,
  Store,
  Truck,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type { AdminManagedOrder } from '../../../types/admin';
import { formatPKR } from '../../../utils/formatPKR';
import { AdminStatusBadge } from '../AdminStatusBadge';

interface OrdersAwaitingConfirmationCardProps {
  orders: AdminManagedOrder[];
  onViewOrder: (order: AdminManagedOrder) => void;
  onAcceptOrder: (order: AdminManagedOrder) => void;
  onRejectOrder: (order: AdminManagedOrder) => void;
}

function getItemsSummary(order: AdminManagedOrder): string {
  return order.items
    .map((item) => `${item.quantity}x ${item.productName}`)
    .join(', ');
}

function getOrderTime(dateLabel: string): string {
  const parts = dateLabel.split('·');
  return parts.length > 1 ? parts[1].trim() : dateLabel;
}

export function OrdersAwaitingConfirmationCard({
  orders,
  onViewOrder,
  onAcceptOrder,
  onRejectOrder,
}: OrdersAwaitingConfirmationCardProps) {
  return (
    <section
      aria-label="Orders awaiting confirmation"
      className="rounded-[20px] bg-gradient-to-br from-[#FFF4E6] via-[#FFF9F1] to-surface border border-primary/20 shadow-card p-4 sm:p-5 space-y-4"
    >
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className="w-10 h-10 rounded-xl bg-primary text-on-primary inline-flex items-center justify-center shrink-0 shadow-[0_6px_14px_rgba(214,40,40,0.22)]"
            aria-hidden="true"
          >
            <BellRing className="w-5 h-5" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-xl sm:text-2xl text-ink tracking-tight uppercase leading-none">
                Orders Awaiting Confirmation
              </h2>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-pill text-[11px] font-bold tabular-nums border ${
                  orders.length > 0
                    ? 'bg-primary text-on-primary border-primary'
                    : 'bg-emerald-50 text-success border-success/30'
                }`}
              >
                {orders.length} Pending
              </span>
            </div>
            <p className="text-xs text-muted mt-1">
              Review newly received orders and confirm or reject them directly.
            </p>
          </div>
        </div>

        <Link
          to="/admin/orders?tab=new"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:text-primary-dark hover:underline whitespace-nowrap self-start sm:self-auto"
        >
          <span>Open New Orders Queue</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
      </div>

      {/* Cards Grid or Empty State */}
      {orders.length === 0 ? (
        <div className="rounded-card bg-surface border border-border/90 px-6 py-8 flex flex-col sm:flex-row items-center justify-center gap-3 text-center sm:text-left">
          <span className="w-10 h-10 rounded-full bg-emerald-50 text-success inline-flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-bold text-ink">All incoming orders reviewed</p>
            <p className="text-xs text-muted">
              There are no new demo orders waiting for confirmation right now.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {orders.map((order) => {
            const totalQty = order.items.reduce((sum, item) => sum + item.quantity, 0);
            const itemsSummary = getItemsSummary(order);
            const orderTime = getOrderTime(order.dateLabel);

            return (
              <article
                key={order.id}
                className="rounded-card bg-surface border border-border shadow-[0_4px_14px_rgba(28,25,23,0.05)] hover:border-primary/40 hover:shadow-card-hover transition-all duration-150 p-4 flex flex-col gap-3.5"
              >
                {/* Card Top: Order # + Time + Status */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-display text-xl text-ink tracking-tight leading-none tabular-nums">
                        {order.orderNumber}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted tabular-nums">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        {orderTime}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-ink mt-1 truncate">
                      {order.customerName}
                    </p>
                  </div>
                  <AdminStatusBadge status={order.status} />
                </div>

                {/* Order Type & Items Summary */}
                <div className="rounded-xl bg-cream/70 border border-border/80 px-3 py-2.5 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                      {order.orderType === 'Delivery' ? (
                        <Truck className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                      ) : (
                        <Store className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                      )}
                      {order.orderType}
                    </span>
                    <span className="inline-flex items-center gap-1 text-muted font-medium tabular-nums">
                      <ShoppingBag className="w-3 h-3" aria-hidden="true" />
                      {totalQty} {totalQty === 1 ? 'item' : 'items'}
                    </span>
                  </div>
                  <p className="text-body line-clamp-2 leading-relaxed">{itemsSummary}</p>
                </div>

                {/* Total + Action Row */}
                <div className="mt-auto pt-1 flex items-center justify-between gap-2 border-t border-border/75">
                  <div>
                    <p className="text-[11px] text-muted leading-none">Total</p>
                    <p className="font-display text-2xl text-primary leading-tight tabular-nums mt-0.5">
                      {formatPKR(order.totalPkr)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap justify-end">
                    <button
                      type="button"
                      onClick={() => onViewOrder(order)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-pill border border-border bg-surface text-ink text-xs font-bold hover:border-primary hover:text-primary transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>View Order</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onAcceptOrder(order)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-pill bg-success text-white text-xs font-bold hover:bg-emerald-700 transition-colors cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Accept</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRejectOrder(order)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-pill bg-red-50 text-danger border border-danger/25 text-xs font-bold hover:bg-danger hover:text-white transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Reject</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
