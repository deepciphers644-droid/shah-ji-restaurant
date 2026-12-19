export const CANONICAL_ORDER_STATUSES = [
  'New',
  'Confirmed',
  'Preparing',
  'Ready for Pickup',
  'Out for Delivery',
  'Completed',
  'Cancelled',
] as const;

export type CanonicalOrderStatus = (typeof CANONICAL_ORDER_STATUSES)[number];

export type OrderFulfillmentType = 'delivery' | 'pickup' | 'Delivery' | 'Pickup';

export interface OrderStatusInfo {
  canonical: CanonicalOrderStatus;
  /** Customer-facing status label tailored for delivery vs pick-up */
  customerLabel: string;
  /** 5-stage tracker index (0..4), or -1 when cancelled */
  activeStageIndex: number;
  /** 4-stage confirmation stepper index (0..3), or -1 when cancelled */
  confirmationStepIndex: number;
  isCancelled: boolean;
  isDelivered: boolean;
}

function isPickupType(orderType?: OrderFulfillmentType): boolean {
  return typeof orderType === 'string' && orderType.trim().toLowerCase() === 'pickup';
}

export function normalizeCanonicalOrderStatus(rawStatus: string): CanonicalOrderStatus {
  const normalized = rawStatus.trim().toLowerCase().replace(/[_-]+/g, ' ');

  switch (normalized) {
    case 'new':
    case 'order placed':
    case 'placed':
    case 'pending':
      return 'New';
    case 'confirmed':
      return 'Confirmed';
    case 'preparing':
    case 'in kitchen':
      return 'Preparing';
    case 'ready for pickup':
    case 'ready for pick up':
    case 'ready':
      return 'Ready for Pickup';
    case 'ready for dispatch':
      return 'Ready for Pickup';
    case 'out for delivery':
    case 'on the way':
    case 'dispatched':
      return 'Out for Delivery';
    case 'completed':
    case 'delivered':
    case 'picked up':
      return 'Completed';
    case 'cancelled':
    case 'canceled':
      return 'Cancelled';
    default:
      return 'New';
  }
}

export function getOrderStatusInfo(
  rawStatus: string,
  orderType?: OrderFulfillmentType,
): OrderStatusInfo {
  const pickup = isPickupType(orderType);
  const canonical = normalizeCanonicalOrderStatus(rawStatus);

  switch (canonical) {
    case 'New':
      return {
        canonical,
        customerLabel: 'Order Placed',
        activeStageIndex: 0,
        confirmationStepIndex: 0,
        isCancelled: false,
        isDelivered: false,
      };
    case 'Confirmed':
      return {
        canonical,
        customerLabel: 'Confirmed',
        activeStageIndex: 1,
        confirmationStepIndex: 1,
        isCancelled: false,
        isDelivered: false,
      };
    case 'Preparing':
      return {
        canonical,
        customerLabel: 'Preparing',
        activeStageIndex: 2,
        confirmationStepIndex: 2,
        isCancelled: false,
        isDelivered: false,
      };
    case 'Ready for Pickup': {
      const normalizedRaw = rawStatus.trim().toLowerCase().replace(/[_-]+/g, ' ');
      const customerLabel =
        pickup || normalizedRaw === 'ready for pickup' || normalizedRaw === 'ready for pick up'
          ? 'Ready for Pickup'
          : 'Ready for Dispatch';
      return {
        canonical,
        customerLabel,
        activeStageIndex: 3,
        confirmationStepIndex: 3,
        isCancelled: false,
        isDelivered: false,
      };
    }
    case 'Out for Delivery':
      return {
        canonical,
        customerLabel: pickup ? 'Ready for Pickup' : 'Out for Delivery',
        activeStageIndex: 3,
        confirmationStepIndex: 3,
        isCancelled: false,
        isDelivered: false,
      };
    case 'Completed':
      return {
        canonical,
        customerLabel: pickup ? 'Picked Up' : 'Delivered',
        activeStageIndex: 4,
        confirmationStepIndex: 3,
        isCancelled: false,
        isDelivered: true,
      };
    case 'Cancelled':
      return {
        canonical,
        customerLabel: 'Cancelled',
        activeStageIndex: -1,
        confirmationStepIndex: -1,
        isCancelled: true,
        isDelivered: false,
      };
  }
}

export function getCustomerOrderStatusLabel(
  rawStatus: string,
  orderType?: OrderFulfillmentType,
): string {
  return getOrderStatusInfo(rawStatus, orderType).customerLabel;
}
