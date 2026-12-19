import { apiUrl } from '../lib/apiClient';
import type { Order, OrderStatus } from '../types';
import { normalizeOrderNumber, orderNumbersMatch } from '../utils/orderNumber';

export type CreateOrderInput = Omit<Order, 'id' | 'status' | 'createdAt'>;

export interface LiveOrderTracking {
  id: string;
  orderNumber: string;
  orderType: 'Delivery' | 'Pickup';
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  subtotalPkr: number;
  deliveryFeePkr: number;
  totalPkr: number;
  branchName?: string;
  deliveryArea?: string;
  deliveryCity?: string;
  deliveryAddress?: string;
  pickupLat?: number;
  pickupLng?: number;
  deliveryLat?: number;
  deliveryLng?: number;
  riderDeliveryStatus?: string;
  rider?: {
    name: string;
    phone: string;
    vehicleLabel: string;
    lat?: number;
    lng?: number;
    lastLocationAt?: string;
  } | null;
  etaMinutes?: number | null;
  distanceKm?: number | null;
  riderAcceptedAt?: string | null;
  pickedUpAt?: string | null;
  deliveredAt?: string | null;
  dateLabel?: string;
  items: {
    productName: string;
    quantity: number;
    unitPricePkr: number;
    optionsSummary?: string;
  }[];
  timeline: {
    id: string;
    status: string;
    timestamp: string;
    note: string;
  }[];
  updatedAt: string;
  verified?: boolean;
  customerName?: string;
  customerPhone?: string;
  customerInstructions?: string;
}

const ORDERS_STORAGE_KEY = 'shag_demo_orders_v1';

function readStoredOrders(): Order[] {
  try {
    const raw = localStorage.getItem(ORDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Order[]) : [];
  } catch {
    return [];
  }
}

function writeStoredOrders(orders: Order[]): void {
  try {
    localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
  } catch {
    // Ignore storage quota errors
  }
}

function mapPaymentMethodLabel(raw: string): 'Cash on Delivery' | 'Card on Delivery' | 'Online Transfer' {
  const lower = raw.toLowerCase();
  if (lower.includes('card')) return 'Card on Delivery';
  if (lower.includes('online') || lower.includes('bank') || lower.includes('wallet')) {
    return 'Online Transfer';
  }
  return 'Cash on Delivery';
}

export async function createDemoOrder(input: CreateOrderInput): Promise<Order> {
  // Send authoritative checkout request to Express backend (prices recomputed server-side)
  const payload = {
    customerName: input.customer.name,
    customerPhone: input.customer.phone,
    orderType: input.orderType === 'pickup' ? 'Pickup' : 'Delivery',
    paymentMethod: mapPaymentMethodLabel(input.paymentMethod),
    branchId: input.branch?.id,
    branchName: input.branch?.name,
    deliveryZoneId: input.address?.zoneId,
    deliveryArea: input.address?.areaName,
    deliveryCity: input.address?.city,
    deliveryAddress: input.address?.fullAddress,
    deliveryLat: input.address?.lat,
    deliveryLng: input.address?.lng,
    customerInstructions: input.notes || undefined,
    items: input.items.map((item) => ({
      productId: item.productId,
      quantity: item.qty,
      selectedOptionIds: item.selectedOptions,
      instructions: item.specialInstructions || undefined,
    })),
  };

  const res = await fetch(apiUrl('/api/orders'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errJson = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new Error(errJson?.message || 'Could not place your order. Please try again.');
  }

  const json = (await res.json()) as {
    data: {
      orderId: string;
      orderNumber: string;
      tracking: LiveOrderTracking;
    };
  };

  const tracking = json.data.tracking;
  const cleanId = normalizeOrderNumber(tracking.orderNumber);

  const order: Order = {
    ...input,
    id: cleanId,
    status: 'Order Placed',
    subtotal: tracking.subtotalPkr,
    deliveryFee: tracking.deliveryFeePkr,
    total: tracking.totalPkr,
    estimatedTimeMinutes: tracking.etaMinutes ?? input.estimatedTimeMinutes,
    createdAt: tracking.updatedAt || new Date().toISOString(),
  };

  const existing = readStoredOrders();
  writeStoredOrders([order, ...existing.filter((o) => o.id !== order.id)]);
  return order;
}

export const placeOrder = createDemoOrder;

export type PhoneTrackingResult =
  | { status: 'found'; tracking: LiveOrderTracking }
  | { status: 'not-found' }
  | { status: 'rate-limited' }
  | { status: 'error' };

export function mapTrackingToOrder(tracking: LiveOrderTracking): Order {
  const isPickup = tracking.orderType === 'Pickup';
  return {
    id: normalizeOrderNumber(tracking.orderNumber),
    orderType: isPickup ? 'pickup' : 'delivery',
    status: tracking.status as Order['status'],
    customer: {
      name: tracking.verified && tracking.customerName ? tracking.customerName : 'Customer',
      phone: tracking.verified && tracking.customerPhone ? tracking.customerPhone : '',
    },
    ...(isPickup
      ? tracking.branchName
        ? {
            branch: {
              id: '',
              cityId: '',
              areaId: '',
              name: tracking.branchName,
              address: '',
              hours: '',
            },
          }
        : {}
      : {
          address: {
            fullAddress: tracking.deliveryAddress || '',
            areaName: tracking.deliveryArea || '',
            city: tracking.deliveryCity,
            lat: tracking.deliveryLat,
            lng: tracking.deliveryLng,
          },
        }),
    notes: tracking.verified && tracking.customerInstructions ? tracking.customerInstructions : '',
    paymentMethod: tracking.paymentMethod,
    subtotal: tracking.subtotalPkr,
    deliveryFee: tracking.deliveryFeePkr,
    total: tracking.totalPkr,
    estimatedTimeMinutes: tracking.etaMinutes ?? undefined,
    createdAt: tracking.updatedAt || new Date().toISOString(),
    items: tracking.items.map((item, idx) => ({
      productId: `srv-${idx}`,
      productName: item.productName,
      qty: item.quantity,
      selectedOptions: {},
      specialInstructions: item.optionsSummary || '',
      unitPrice: item.unitPricePkr,
    })),
  };
}

export async function fetchLiveOrderTracking(orderNumber: string): Promise<LiveOrderTracking | null> {
  const cleaned = encodeURIComponent(normalizeOrderNumber(orderNumber));
  if (!cleaned) return null;
  try {
    const res = await fetch(apiUrl(`/api/orders/track/${cleaned}`));
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: LiveOrderTracking };
    return json.data ?? null;
  } catch {
    return null;
  }
}

export async function trackOrderByPhone(
  orderNumber: string,
  phone: string,
): Promise<PhoneTrackingResult> {
  const cleanedOrder = encodeURIComponent(normalizeOrderNumber(orderNumber));
  const cleanedPhone = encodeURIComponent(phone.trim());
  if (!cleanedOrder || !cleanedPhone) return { status: 'not-found' };

  try {
    const res = await fetch(apiUrl(`/api/orders/track/${cleanedOrder}?phone=${cleanedPhone}`));
    if (res.status === 429) {
      return { status: 'rate-limited' };
    }
    if (res.status === 404 || res.status === 400) {
      return { status: 'not-found' };
    }
    if (!res.ok) {
      return { status: 'error' };
    }
    const json = (await res.json()) as { data?: LiveOrderTracking };
    if (!json.data) return { status: 'not-found' };
    return { status: 'found', tracking: json.data };
  } catch {
    return { status: 'error' };
  }
}

export async function getOrders(): Promise<Order[]> {
  return readStoredOrders();
}

export async function getOrderById(id: string): Promise<Order | null> {
  const normalized = normalizeOrderNumber(id);
  if (!normalized) return null;
  const orders = readStoredOrders();
  return orders.find((order) => orderNumbersMatch(order.id, normalized)) ?? null;
}

export async function updateDemoOrderStatus(
  id: string,
  status: OrderStatus,
): Promise<Order | null> {
  const orders = readStoredOrders();
  const idx = orders.findIndex((order) => order.id === id);
  if (idx === -1) return null;
  const updated: Order = { ...orders[idx], status };
  orders[idx] = updated;
  writeStoredOrders(orders);
  return updated;
}
