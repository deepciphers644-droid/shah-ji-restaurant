import {
  Bike,
  Check,
  Clock,
  CreditCard,
  Info,
  MapPin,
  MessageSquare,
  Phone,
  Store,
  User,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAdminOrders } from '../../context/AdminOrdersContext';
import type { AdminManagedOrder, AdminOrderStatus } from '../../types/admin';
import { formatPKR } from '../../utils/formatPKR';
import { Button, Drawer, Select } from '../ui';
import { AdminMapPreview } from './AdminMapPreview';
import { AdminStatusBadge } from './AdminStatusBadge';

export const ADMIN_ORDER_STATUS_OPTIONS: { value: AdminOrderStatus; label: string }[] = [
  { value: 'New', label: 'New' },
  { value: 'Confirmed', label: 'Confirmed' },
  { value: 'Preparing', label: 'Preparing' },
  { value: 'Ready for Pickup', label: 'Ready for Pickup' },
  { value: 'Out for Delivery', label: 'Out for Delivery' },
  { value: 'Completed', label: 'Completed' },
  { value: 'Cancelled', label: 'Cancelled' },
];

interface AdminOrderDetailDrawerProps {
  order: AdminManagedOrder | null;
  onClose: () => void;
  onUpdateStatus: (orderId: string, nextStatus: AdminOrderStatus, note: string) => void;
  onAssignRider: (orderId: string, riderId: string) => void;
}

function getNextStepAction(
  order: AdminManagedOrder,
): { status: AdminOrderStatus; label: string; note: string } | null {
  switch (order.status) {
    case 'Confirmed':
      return {
        status: 'Preparing',
        label: 'Mark Preparing',
        note: 'Moved to kitchen preparation.',
      };
    case 'Preparing':
      return order.orderType === 'Pickup'
        ? {
            status: 'Ready for Pickup',
            label: 'Ready for Pickup',
            note: 'Order packed and ready at pickup counter.',
          }
        : {
            status: 'Out for Delivery',
            label: 'Out for Delivery',
            note: 'Order handed over for delivery.',
          };
    case 'Ready for Pickup':
    case 'Out for Delivery':
      return {
        status: 'Completed',
        label: 'Mark Completed',
        note:
          order.orderType === 'Pickup'
            ? 'Order picked up by customer.'
            : 'Order delivered and completed.',
      };
    default:
      return null;
  }
}

export function AdminOrderDetailDrawer({
  order,
  onClose,
  onUpdateStatus,
  onAssignRider,
}: AdminOrderDetailDrawerProps) {
  const { riders } = useAdminOrders();
  const [riderDraftId, setRiderDraftId] = useState('');

  useEffect(() => {
    setRiderDraftId(order?.assignedRiderId ?? '');
  }, [order?.id, order?.assignedRiderId]);

  const nextAction = order ? getNextStepAction(order) : null;

  return (
    <Drawer
      open={Boolean(order)}
      onClose={onClose}
      title={order ? `Order ${order.orderNumber}` : 'Order Details'}
      side="right"
      className="sm:max-w-xl"
      footer={
        order && (
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {order.status === 'New' ? (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<X className="w-4 h-4" />}
                  onClick={() =>
                    onUpdateStatus(
                      order.id,
                      'Cancelled',
                      'Order rejected by restaurant admin.',
                    )
                  }
                >
                  Reject Order
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<Check className="w-4 h-4" />}
                  onClick={() =>
                    onUpdateStatus(
                      order.id,
                      'Confirmed',
                      'Order accepted by restaurant admin.',
                    )
                  }
                >
                  Accept Order
                </Button>
              </>
            ) : nextAction ? (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<X className="w-4 h-4" />}
                  onClick={() =>
                    onUpdateStatus(
                      order.id,
                      'Cancelled',
                      'Cancelled from admin order panel.',
                    )
                  }
                >
                  Cancel Order
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<Check className="w-4 h-4" />}
                  onClick={() =>
                    onUpdateStatus(order.id, nextAction.status, nextAction.note)
                  }
                >
                  {nextAction.label}
                </Button>
              </>
            ) : (
              <div className="w-full flex justify-end">
                <Button variant="secondary" size="sm" onClick={onClose}>
                  Close
                </Button>
              </div>
            )}
          </div>
        )
      }
    >
      {order && (
        <div className="space-y-5 text-sm">
          {/* Live Sync Notice */}
          <div className="flex items-start gap-2 rounded-input bg-cream/80 border border-border px-3 py-2 text-xs text-muted">
            <Info className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Connected to Shah Ji live backend. Status changes and rider assignments sync in
              real time to the Rider App and Customer Order Tracking.
            </span>
          </div>

          {/* Status + Quick Status Update */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border">
            <div className="space-y-1">
              <p className="text-xs text-muted tabular-nums">{order.dateLabel}</p>
              <div className="flex items-center gap-2">
                <AdminStatusBadge status={order.status} />
                <span className="text-xs font-semibold text-muted">
                  · {order.orderType}
                </span>
              </div>
            </div>

            <div className="w-48">
              <Select
                label="Update Status"
                value={order.status}
                onChange={(e) => {
                  const next = e.target.value as AdminOrderStatus;
                  if (next !== order.status) {
                    onUpdateStatus(
                      order.id,
                      next,
                      `Status manually updated to ${next}.`,
                    );
                  }
                }}
                options={ADMIN_ORDER_STATUS_OPTIONS}
              />
            </div>
          </div>

          {/* Customer Information */}
          <div className="bg-cream/65 border border-border rounded-card p-4 space-y-2.5">
            <h3 className="font-display text-lg text-ink tracking-tight uppercase">
              Customer Information
            </h3>
            <div className="flex items-center gap-2.5 text-ink">
              <User className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
              <span className="font-bold">{order.customerName}</span>
            </div>
            <div className="flex items-center gap-2.5 text-body tabular-nums">
              <Phone className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
              <span>{order.customerPhone}</span>
            </div>
            {order.customerEmail && (
              <p className="text-xs text-muted pl-6">{order.customerEmail}</p>
            )}
          </div>

          {/* Delivery Address or Pickup Branch + Instructions */}
          <div className="bg-surface border border-border rounded-card p-4 space-y-3">
            <h3 className="font-display text-lg text-ink tracking-tight uppercase">
              {order.orderType === 'Delivery' ? 'Delivery Address' : 'Pickup Branch'}
            </h3>
            <div className="flex items-start gap-2.5 text-body">
              {order.orderType === 'Delivery' ? (
                <MapPin className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <Store className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <span className="font-medium text-ink">
                {order.deliveryAddress ?? order.branchName ?? 'Standard counter pickup'}
              </span>
            </div>

            <div className="flex items-start gap-2.5 pt-2 border-t border-border/80 text-body">
              <MessageSquare
                className="w-4 h-4 text-warning shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <p className="text-xs font-bold text-ink">Special Instructions</p>
                <p className="text-xs text-body mt-0.5">
                  {order.customerInstructions?.trim() ||
                    'No special instructions provided.'}
                </p>
              </div>
            </div>

            {(() => {
              const liveOrd = order as AdminManagedOrder & {
                pickupLat?: number;
                pickupLng?: number;
                deliveryLat?: number;
                deliveryLng?: number;
              };
              const hasDeliveryCoords =
                typeof liveOrd.deliveryLat === 'number' &&
                Number.isFinite(liveOrd.deliveryLat) &&
                typeof liveOrd.deliveryLng === 'number' &&
                Number.isFinite(liveOrd.deliveryLng);
              const hasPickupCoords =
                typeof liveOrd.pickupLat === 'number' &&
                Number.isFinite(liveOrd.pickupLat) &&
                typeof liveOrd.pickupLng === 'number' &&
                Number.isFinite(liveOrd.pickupLng);

              if (order.orderType === 'Delivery' && hasDeliveryCoords) {
                return null;
              }
              if (order.orderType === 'Pickup' && hasPickupCoords) {
                return (
                  <div className="pt-2">
                    <AdminMapPreview
                      title="Pickup Branch Pin"
                      subtitle={order.branchName ?? 'Standard counter pickup'}
                      primaryLabel={order.branchName ?? 'Pickup Branch'}
                      lat={liveOrd.pickupLat as number}
                      lng={liveOrd.pickupLng as number}
                      badgeText="Location Pin"
                      footnote="Branch pickup location coordinates."
                    />
                  </div>
                );
              }

              const textAddress =
                order.orderType === 'Delivery'
                  ? order.deliveryAddress?.trim() || 'No delivery address provided.'
                  : order.branchName?.trim() || 'Standard counter pickup';

              return (
                <div className="mt-2 rounded-input border border-dashed border-border bg-cream/60 px-3.5 py-3 flex items-start gap-2.5 text-xs">
                  <MapPin className="w-4 h-4 text-muted shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="space-y-0.5 min-w-0">
                    <p className="font-bold text-ink">Map location not provided</p>
                    <p className="text-body break-words">{textAddress}</p>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Rider Assignment (Delivery Orders) */}
          {order.orderType === 'Delivery' && (
            <div className="bg-surface border border-border rounded-card p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Bike className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                  <h3 className="font-display text-lg text-ink tracking-tight uppercase">
                    Rider Assignment
                  </h3>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-pill text-xs font-bold border ${
                    order.assignedRiderName
                      ? 'bg-emerald-50 text-success border-success/30'
                      : 'bg-cream text-muted border-border'
                  }`}
                >
                  {order.assignedRiderName ? 'Assigned' : 'Unassigned'}
                </span>
              </div>

              {order.assignedRiderName && (
                <div className="p-3 rounded-input bg-cream/70 border border-border flex items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-bold text-ink">{order.assignedRiderName}</p>
                    <p className="text-muted tabular-nums">{order.assignedRiderPhone}</p>
                  </div>
                  <span className="font-semibold text-primary">Assigned Rider</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                <div className="sm:col-span-8">
                  <Select
                    label="Select Rider"
                    value={riderDraftId}
                    onChange={(e) => setRiderDraftId(e.target.value)}
                    options={[
                      { value: '', label: 'Unassigned (No Rider)' },
                      ...riders.map((rider) => ({
                        value: rider.id,
                        label: `${rider.name} (${rider.availability})`,
                      })),
                    ]}
                  />
                </div>
                <div className="sm:col-span-4">
                  <Button
                    variant="primary"
                    size="sm"
                    fullWidth
                    onClick={() => onAssignRider(order.id, riderDraftId)}
                  >
                    {riderDraftId ? 'Assign Delivery' : 'Clear Rider'}
                  </Button>
                </div>
              </div>

              {(() => {
                const liveOrd = order as AdminManagedOrder & {
                  pickupLat?: number;
                  pickupLng?: number;
                  deliveryLat?: number;
                  deliveryLng?: number;
                  riderLastLat?: number;
                  riderLastLng?: number;
                  etaMinutes?: number;
                  riderDeliveryStatus?: string;
                };
                if (typeof liveOrd.deliveryLat !== 'number' || typeof liveOrd.deliveryLng !== 'number') {
                  return null;
                }
                return (
                  <div className="pt-2">
                    <AdminMapPreview
                      title="Live Delivery Route"
                      subtitle={
                        liveOrd.etaMinutes
                          ? `Estimated arrival: ~${liveOrd.etaMinutes} min · ${liveOrd.riderDeliveryStatus || order.status}`
                          : order.deliveryAddress || 'Customer Destination'
                      }
                      primaryLabel={order.branchName || 'Branch Pickup'}
                      secondaryLabel={order.customerName}
                      lat={liveOrd.deliveryLat}
                      lng={liveOrd.deliveryLng}
                      pickupLat={liveOrd.pickupLat}
                      pickupLng={liveOrd.pickupLng}
                      riderLat={liveOrd.riderLastLat}
                      riderLng={liveOrd.riderLastLng}
                      riderLabel={order.assignedRiderName ? `Rider: ${order.assignedRiderName}` : 'Live Rider'}
                      badgeText={liveOrd.riderLastLat ? 'Live GPS' : 'Route Ready'}
                      showRoute
                      footnote="Live OpenStreetMap route with server-side ETA calculation."
                    />
                  </div>
                );
              })()}
            </div>
          )}

          {/* Ordered Products & Totals */}
          <div className="bg-surface border border-border rounded-card p-4 space-y-3">
            <h3 className="font-display text-lg text-ink tracking-tight uppercase">
              Ordered Products
            </h3>
            <div className="divide-y divide-border/70">
              {order.items.map((item) => (
                <div
                  key={item.id}
                  className="py-2.5 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">
                      <span className="tabular-nums text-primary font-bold mr-1.5">
                        {item.quantity}x
                      </span>
                      {item.productName}
                    </p>
                    {item.optionsSummary && (
                      <p className="text-xs text-muted mt-0.5">{item.optionsSummary}</p>
                    )}
                  </div>
                  <span className="font-bold text-ink tabular-nums whitespace-nowrap">
                    {formatPKR(item.unitPricePkr * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-border space-y-1.5 text-sm">
              <div className="flex items-center justify-between text-body">
                <span>Subtotal</span>
                <span className="font-semibold tabular-nums">
                  {formatPKR(order.subtotalPkr)}
                </span>
              </div>
              <div className="flex items-center justify-between text-body">
                <span>Delivery Charges</span>
                <span className="font-semibold tabular-nums">
                  {order.deliveryFeePkr === 0
                    ? 'Free'
                    : formatPKR(order.deliveryFeePkr)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-border">
                <span className="font-bold text-ink">Grand Total</span>
                <span className="font-display text-2xl text-primary tabular-nums">
                  {formatPKR(order.totalPkr)}
                </span>
              </div>
            </div>
          </div>

          {/* Payment Details */}
          <div className="bg-surface border border-border rounded-card p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <CreditCard className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
              <div>
                <p className="text-xs text-muted">Payment Method</p>
                <p className="font-bold text-ink">
                  {order.orderType === 'Pickup' &&
                  order.paymentMethod === 'Cash on Delivery'
                    ? 'Cash on Pickup'
                    : order.paymentMethod}
                </p>
              </div>
            </div>
            <span
              className={`px-3 py-1 rounded-pill text-xs font-bold border ${
                order.paymentStatus === 'Paid'
                  ? 'bg-emerald-50 text-success border-success/30'
                  : 'bg-amber-50 text-amber-800 border-warning/40'
              }`}
            >
              {order.paymentStatus === 'Paid' ? 'Paid' : 'Unpaid'}
            </span>
          </div>

          {/* Order Status Timeline */}
          <div className="bg-surface border border-border rounded-card p-4 space-y-3">
            <h3 className="font-display text-lg text-ink tracking-tight uppercase">
              Order Timeline
            </h3>
            <ol className="space-y-3">
              {order.timeline.map((step, index) => {
                const isLatest = index === order.timeline.length - 1;
                return (
                  <li key={step.id} className="flex items-start gap-3">
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                        isLatest
                          ? 'bg-primary text-on-primary'
                          : 'bg-cream border border-border text-muted'
                      }`}
                      aria-hidden="true"
                    >
                      <Clock className="w-3.5 h-3.5" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-ink">{step.status}</span>
                        <span className="text-xs text-muted tabular-nums">
                          {step.timestamp}
                        </span>
                      </div>
                      <p className="text-xs text-body mt-0.5">{step.note}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      )}
    </Drawer>
  );
}
