import {
  AlertCircle,
  Bike,
  Check,
  CheckCircle2,
  ChefHat,
  Copy,
  MapPin,
  Receipt,
  ShoppingBag,
  Store,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { sampleAreas } from '../data/areas';
import { restaurantConfig } from '../data/config';
import { useCatalog } from '../context/CatalogContext';
import { useLocationState, useOrders, useOrderStatus } from '../hooks';
import { mapTrackingToOrder } from '../services/orderService';
import type { Order, OrderItemSnapshot, Product } from '../types';
import { resolveOptionSelections } from '../utils/cartTotals';
import { formatPKR } from '../utils/formatPKR';
import { orderNumbersMatch } from '../utils/orderNumber';
import { getOrderStatusInfo } from '../utils/orderStatus';

const ORDERS_STORAGE_KEY = 'shag_demo_orders_v1';

interface ExtendedAddressFields {
  house?: unknown;
  street?: unknown;
  fullAddress?: unknown;
  landmark?: unknown;
  areaName?: unknown;
  area?: unknown;
  city?: unknown;
  cityName?: unknown;
}

interface ExtendedBranchFields {
  id?: unknown;
  name?: unknown;
  address?: unknown;
}

type ExtendedOrderFields = Omit<
  Order,
  'taxAmount' | 'taxRate' | 'estimatedTimeMinutes'
> & {
  estimatedTimeMinutes?: unknown;
};

function isPlaceholderText(text: string): boolean {
  return /^(address|hours|phone|email|whatsapp|estimated time|branch)?\s*(to be provided|to be confirmed|placeholder)$/i.test(
    text.trim(),
  );
}

function cleanText(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (lower === 'null' || lower === 'undefined') return null;
  return trimmed;
}

function cleanRealText(value: unknown): string | null {
  const raw = cleanText(value);
  if (!raw) return null;
  const stripped = raw
    .replace(/\((?:to be confirmed|sample|demo|placeholder)\)/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (!stripped || isPlaceholderText(stripped)) return null;
  return stripped;
}

function safeFiniteNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function readOrderSafelyFromStorage(orderId: string): Order | null {
  if (!orderId) return null;
  try {
    const raw = localStorage.getItem(ORDERS_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    const found = parsed.find(
      (entry): entry is Order =>
        Boolean(entry) &&
        typeof entry === 'object' &&
        typeof (entry as Order).id === 'string' &&
        orderNumbersMatch((entry as Order).id, orderId) &&
        Array.isArray((entry as Order).items),
    );
    return found ?? null;
  } catch {
    return null;
  }
}

function resolvePaymentLabel(rawMethod: unknown): string {
  const cleaned = cleanText(rawMethod);
  if (!cleaned) return 'Cash on Delivery / Pick-Up';
  const matched = restaurantConfig.paymentMethods.find(
    (m) =>
      m.id.toLowerCase() === cleaned.toLowerCase() ||
      m.label.toLowerCase() === cleaned.toLowerCase(),
  );
  return matched ? matched.label : cleaned;
}

function resolveItemOptionSummary(
  item: OrderItemSnapshot,
  productMap: Map<string, Product>,
): string | null {
  const selections = item.selectedOptions;
  if (!selections || typeof selections !== 'object') return null;

  const catalogProduct = productMap.get(item.productId);
  if (catalogProduct) {
    const resolved = resolveOptionSelections(catalogProduct, selections);
    if (resolved.length > 0) {
      return resolved
        .map((group) => `${group.groupName}: ${group.optionNames.join(', ')}`)
        .join(' · ');
    }
  }

  const fallbackParts: string[] = [];
  for (const [groupKey, values] of Object.entries(selections)) {
    if (!Array.isArray(values)) continue;
    const validValues = values.map((v) => cleanText(v)).filter((v): v is string => Boolean(v));
    if (validValues.length > 0) {
      fallbackParts.push(`${groupKey}: ${validValues.join(', ')}`);
    }
  }
  return fallbackParts.length > 0 ? fallbackParts.join(' · ') : null;
}

export function OrderConfirmedPage() {
  const { orderId = '' } = useParams<{ orderId: string }>();
  const { findOrderById } = useOrders();
  const { products: catalogProducts, zones, zonesSynced } = useCatalog();
  const { location: savedLocation } = useLocationState();
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const [copied, setCopied] = useState(false);

  const localOrder = useMemo(() => {
    if (!orderId) return null;
    const fromContext = findOrderById(orderId);
    if (fromContext) return fromContext;
    return readOrderSafelyFromStorage(orderId);
  }, [findOrderById, orderId]);

  const { tracking: liveTracking, isLoading: statusLoading } = useOrderStatus(orderId);

  const remoteOrder = useMemo(
    () => (liveTracking ? mapTrackingToOrder(liveTracking) : null),
    [liveTracking],
  );

  const order = localOrder ?? remoteOrder;
  const remoteLoading = !localOrder && statusLoading;

  const productMap = useMemo(
    () => new Map(catalogProducts.map((product) => [product.id, product])),
    [catalogProducts],
  );

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    if (order?.id) {
      document.title = `Order ${order.id} placed | Sha G Fast Food`;
    } else if (!remoteLoading) {
      document.title = 'Order not found | Sha G Fast Food';
    }
    headingRef.current?.focus({ preventScroll: true });
  }, [order?.id, remoteLoading]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const handleCopyOrderId = async () => {
    if (!order?.id) return;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(order.id);
      } else {
        const helper = document.createElement('textarea');
        helper.value = order.id;
        helper.setAttribute('readonly', 'true');
        helper.style.position = 'fixed';
        helper.style.opacity = '0';
        document.body.appendChild(helper);
        helper.select();
        document.execCommand('copy');
        document.body.removeChild(helper);
      }
      setCopied(true);
    } catch {
      // Clipboard blocked cleanly ignored
    }
  };

  if (!order && remoteLoading) {
    return (
      <div className="max-w-[760px] mx-auto w-full pt-4 sm:pt-6 pb-8">
        <div className="bg-[#FFFFFF] rounded-[24px] border border-[#EADFCF] shadow-[0_6px_24px_rgba(26,26,26,0.06)] p-6 sm:p-8 text-center">
          <p className="text-sm sm:text-base text-[#44403C]">Loading your order details...</p>
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="max-w-[760px] mx-auto w-full pt-4 sm:pt-6 pb-8">
        <div className="bg-[#FFFFFF] rounded-[24px] border border-[#EADFCF] shadow-[0_6px_24px_rgba(26,26,26,0.06)] p-6 sm:p-8 text-center space-y-5">
          <div className="w-16 h-16 rounded-full bg-[#D9232D]/10 text-[#D9232D] flex items-center justify-center mx-auto">
            <AlertCircle className="w-8 h-8" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h1
              ref={headingRef}
              tabIndex={-1}
              className="font-display text-2xl sm:text-4xl text-[#1A1A1A] focus:outline-none scroll-mt-28"
            >
              We could not find this order
            </h1>
            <p className="text-sm sm:text-base text-[#44403C] max-w-md mx-auto">
              This order reference may be invalid or was placed in a different browser session.
              You can check another order reference or browse our menu.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link
              to="/track"
              className="inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 text-sm font-bold rounded-full bg-[#D9232D] text-[#FFFFFF] hover:bg-[#B1161F] transition-colors"
            >
              Track Order
            </Link>
            <Link
              to="/menu"
              className="inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 text-sm font-bold rounded-full bg-[#FFFFFF] text-[#D9232D] border border-[#D9232D] hover:bg-[#D9232D]/5 transition-colors"
            >
              Browse Menu
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const extOrder = order as ExtendedOrderFields;
  const isPickup = liveTracking
    ? liveTracking.orderType === 'Pickup'
    : order.orderType === 'pickup';
  const liveStatusRaw = cleanRealText(liveTracking?.status ?? order.status) ?? 'New';
  const statusInfo = getOrderStatusInfo(liveStatusRaw, isPickup ? 'pickup' : 'delivery');
  const statusText = statusInfo.customerLabel;
  const isStatusLoading = statusLoading && !liveTracking;

  // Delivery address vs Pick-up branch
  const addressRaw = (order.address ?? {}) as ExtendedAddressFields;
  const deliveryHouse = !isPickup ? cleanRealText(addressRaw.house) : null;
  const deliveryStreet = !isPickup ? cleanRealText(addressRaw.street) : null;
  const deliveryFullAddress = !isPickup ? cleanRealText(addressRaw.fullAddress) : null;
  const deliveryLandmark = !isPickup ? cleanRealText(addressRaw.landmark) : null;
  const deliveryArea = !isPickup
    ? cleanRealText(addressRaw.areaName) ?? cleanRealText(addressRaw.area)
    : null;
  const deliveryCity = !isPickup
    ? cleanRealText(addressRaw.city) ?? cleanRealText(addressRaw.cityName)
    : null;

  const branchRaw = (order.branch ?? {}) as ExtendedBranchFields;
  const branchName = isPickup ? cleanRealText(branchRaw.name) : null;
  const branchAddress = isPickup ? cleanRealText(branchRaw.address) : null;

  const compactAddressText = !isPickup
    ? [
        deliveryHouse ? `House / Flat: ${deliveryHouse}` : null,
        deliveryStreet ? `Street: ${deliveryStreet}` : null,
        deliveryFullAddress,
        deliveryLandmark ? `Near ${deliveryLandmark}` : null,
        [deliveryArea, deliveryCity].filter(Boolean).join(', ') || null,
      ]
        .filter(Boolean)
        .join(', ')
    : [branchName, branchAddress].filter(Boolean).join(' · ');

  // Estimated time (only if available > 0)
  const estimatedMinutes = (() => {
    const orderMinutes = safeFiniteNumber(extOrder.estimatedTimeMinutes, 0);
    if (orderMinutes > 0) return Math.round(orderMinutes);

    if (!isPickup) {
      if (
        savedLocation?.orderType === 'delivery' &&
        savedLocation.estimatedTimeMinutes > 0 &&
        (!deliveryArea ||
          savedLocation.areaName?.trim().toLowerCase() === deliveryArea.toLowerCase())
      ) {
        return Math.round(savedLocation.estimatedTimeMinutes);
      }
      if (deliveryArea) {
        const matchedZone = zones.find(
          (zone) => zone.areaName.toLowerCase() === deliveryArea.toLowerCase(),
        );
        if (matchedZone && matchedZone.estimatedMinutes > 0) {
          return Math.round(matchedZone.estimatedMinutes);
        }
        if (!zonesSynced) {
          const matchedArea = sampleAreas.find(
            (area) => area.name.toLowerCase() === deliveryArea.toLowerCase(),
          );
          if (matchedArea && matchedArea.estimatedTimeMinutes > 0) {
            return Math.round(matchedArea.estimatedTimeMinutes);
          }
        }
      }
      return 0;
    }

    if (
      savedLocation?.orderType === 'pickup' &&
      savedLocation.estimatedTimeMinutes > 0 &&
      (!order.branch?.id || savedLocation.branchId === order.branch.id)
    ) {
      return Math.round(savedLocation.estimatedTimeMinutes);
    }
    return 0;
  })();

  const estimatedTimeDisplay = estimatedMinutes > 0 ? `About ${estimatedMinutes} mins` : null;

  const storedTotal = Math.max(0, safeFiniteNumber(order.total, 0));
  const paymentMethodLabel = resolvePaymentLabel(order.paymentMethod);
  const safeItems = Array.isArray(order.items) ? order.items : [];

  const completedIndex = statusInfo.confirmationStepIndex;
  const stepperSteps = [
    { key: 'placed', label: 'Order Placed', Icon: Receipt },
    { key: 'confirmed', label: 'Confirmed', Icon: CheckCircle2 },
    { key: 'preparing', label: 'Preparing', Icon: ChefHat },
    {
      key: 'final',
      label: isPickup
        ? statusInfo.isDelivered
          ? 'Picked Up'
          : 'Ready for pick-up'
        : statusInfo.isDelivered
          ? 'Delivered'
          : 'On the way',
      Icon: isPickup ? Store : Bike,
    },
  ];

  return (
    <div className="max-w-[760px] mx-auto w-full pt-2 sm:pt-4 pb-6">
      <div className="rounded-[24px] overflow-hidden bg-[#FFF9F2] border border-[#EADFCF] shadow-[0_10px_30px_rgba(26,26,26,0.08)] order-card-fade-up">
        {/* A. Red Thank You Header Banner */}
        <section
          aria-labelledby="order-confirmed-heading"
          className="relative overflow-hidden px-4 sm:px-8 pt-7 sm:pt-9 pb-16 sm:pb-20 text-center text-[#FFFFFF]"
          style={{
            background: 'linear-gradient(135deg, #D9232D 0%, #B4141D 100%)',
          }}
        >
          {/* Decorative Corner Sparkles */}
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="pointer-events-none absolute top-4 left-4 sm:top-6 sm:left-8 w-5 h-5 text-[#F4B400] order-sparkle-pop"
            fill="currentColor"
          >
            <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z" />
          </svg>
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="pointer-events-none absolute top-7 right-5 sm:top-9 sm:right-10 w-4 h-4 text-[#F4B400] order-sparkle-pop"
            style={{ animationDelay: '120ms' }}
            fill="currentColor"
          >
            <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z" />
          </svg>

          {/* White Circle Badge with Yellow Border & Red Check */}
          <div className="mx-auto mb-3.5 w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[#FFFFFF] ring-[3px] ring-[#F4B400] text-[#D9232D] flex items-center justify-center shadow-[0_6px_16px_rgba(0,0,0,0.14)] order-check-pop">
            <Check className="w-7 h-7 sm:w-8 sm:h-8 stroke-[3]" aria-hidden="true" />
          </div>

          <h1
            id="order-confirmed-heading"
            ref={headingRef}
            tabIndex={-1}
            className="normal-case text-4xl sm:text-5xl text-[#FFFFFF] tracking-wide leading-none focus:outline-none scroll-mt-28"
            style={{ fontFamily: 'var(--font-fun)' }}
          >
            Thank <span className="text-[#F4B400]">You!</span>
          </h1>

          {/* Compact Highlighted Order Number Pill */}
          <div className="mt-4 flex justify-center">
            <div className="relative inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#FFFFFF] shadow-[0_4px_14px_rgba(0,0,0,0.14)] max-w-full">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#78716C] shrink-0">
                Order No.
              </span>
              <span className="text-sm sm:text-base font-bold text-[#1A1A1A] tracking-wide tabular-nums break-all">
                {order.id}
              </span>
              <button
                type="button"
                onClick={handleCopyOrderId}
                aria-label={`Copy order number ${order.id}`}
                title="Copy order number"
                className="inline-flex items-center justify-center w-7 h-7 rounded-full text-[#78716C] hover:text-[#D9232D] hover:bg-[#D9232D]/10 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9232D]"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-[#D9232D]" aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </button>
              {copied && (
                <span
                  aria-hidden="true"
                  className="absolute -top-8 right-1 px-2 py-0.5 rounded bg-[#1A1A1A] text-[#FFFFFF] text-[11px] font-bold whitespace-nowrap shadow-card"
                >
                  Copied
                </span>
              )}
            </div>
            <span className="sr-only" aria-live="polite">
              {copied ? `Order number ${order.id} copied to clipboard.` : ''}
            </span>
          </div>

          <p className="mt-3 text-xs sm:text-sm font-medium text-[#FFFFFF]/95 max-w-md mx-auto leading-relaxed">
            Your order has been received. We might call you to confirm your order.
          </p>
        </section>

        {/* B. Overlapping Horizontal Order Tracking Card */}
        <section
          aria-label={isStatusLoading ? 'Loading order status' : `Order status: ${statusText}`}
          aria-busy={isStatusLoading || undefined}
          className="relative z-10 -mt-10 sm:-mt-12 mx-3 sm:mx-6 bg-[#FFFFFF] rounded-[16px] border border-[#EADFCF] shadow-[0_6px_20px_rgba(26,26,26,0.07)] px-3 py-4 sm:px-6 sm:py-5"
        >
          {isStatusLoading ? (
            <div className="space-y-3 animate-pulse" role="status" aria-live="polite">
              <div className="flex justify-center">
                <div className="h-5 w-28 rounded-full bg-[#EADFCF]/80" />
              </div>
              <div className="relative">
                <div
                  aria-hidden="true"
                  className="absolute top-[20px] sm:top-[22px] left-[12.5%] right-[12.5%] h-[2px] bg-[#EADFCF]"
                />
                <div className="relative grid grid-cols-4 gap-1 sm:gap-3">
                  {stepperSteps.map((step) => (
                    <div key={step.key} className="flex flex-col items-center gap-2">
                      <span className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#EADFCF]/80" />
                      <span className="h-3 w-12 sm:w-16 rounded bg-[#EADFCF]/70" />
                    </div>
                  ))}
                </div>
              </div>
              <span className="sr-only">Loading latest order status...</span>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Small Live Status Label */}
              <div className="flex justify-center">
                <span
                  role="status"
                  aria-live="polite"
                  className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wide border ${
                    statusInfo.isCancelled
                      ? 'bg-danger/10 text-danger border-danger/30'
                      : statusInfo.isDelivered
                        ? 'bg-success/10 text-success border-success/30'
                        : 'bg-[#D9232D]/10 text-[#D9232D] border-[#D9232D]/20'
                  }`}
                >
                  {statusInfo.isCancelled ? (
                    <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  ) : statusInfo.isDelivered ? (
                    <Check className="w-3.5 h-3.5 stroke-[2.5] shrink-0" aria-hidden="true" />
                  ) : null}
                  <span>Status: {statusText}</span>
                </span>
              </div>

              {statusInfo.isCancelled ? (
                <div
                  role="status"
                  className="flex items-center justify-center gap-2 py-2 px-3 rounded-[12px] bg-danger/5 border border-danger/20 text-xs sm:text-sm font-medium text-danger text-center"
                >
                  <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>This order has been cancelled.</span>
                </div>
              ) : (
                <div className="relative">
                  {/* Horizontal Progress Track */}
                  <div
                    aria-hidden="true"
                    className="absolute top-[20px] sm:top-[22px] left-[12.5%] right-[12.5%] h-[2px] bg-[#EADFCF]"
                  >
                    <div
                      className="h-full bg-[#D9232D] transition-all duration-300"
                      style={{
                        width: `${
                          Math.max(
                            0,
                            Math.min(1, completedIndex / (stepperSteps.length - 1)),
                          ) * 100
                        }%`,
                      }}
                    />
                  </div>

                  <ol className="relative grid grid-cols-4 gap-1 sm:gap-3">
                    {stepperSteps.map((step, index) => {
                      const isCompleted =
                        statusInfo.isDelivered || index < completedIndex;
                      const isCurrent =
                        !statusInfo.isDelivered && index === completedIndex;
                      const StepIcon = step.Icon;

                      return (
                        <li
                          key={step.key}
                          aria-current={isCurrent ? 'step' : undefined}
                          className="flex flex-col items-center text-center gap-2 min-w-0"
                        >
                          <span
                            className={`relative z-10 w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                              isCurrent
                                ? 'bg-[#D9232D] text-[#FFFFFF] ring-[3px] ring-[#F4B400] shadow-[0_3px_10px_rgba(217,35,45,0.28)]'
                                : isCompleted
                                  ? 'bg-[#D9232D] text-[#FFFFFF]'
                                  : 'bg-[#FFFFFF] border border-[#EADFCF] text-[#78716C]'
                            }`}
                          >
                            {isCompleted ? (
                              <Check className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" aria-hidden="true" />
                            ) : (
                              <StepIcon className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                            )}
                          </span>

                          <span
                            className={`text-[11px] sm:text-xs leading-tight break-words ${
                              isCompleted || isCurrent
                                ? 'font-bold text-[#1A1A1A]'
                                : 'font-medium text-[#78716C]'
                            }`}
                          >
                            {step.label}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              )}
            </div>
          )}
        </section>

        {/* C & D & E. Compact Delivery Info + Order Summary + Actions */}
        <div className="px-4 sm:px-7 pt-5 sm:pt-6 pb-6 sm:pb-7 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 md:gap-8 items-start">
            {/* C. Delivery / Pick-Up Information */}
            <section
              aria-labelledby="fulfillment-info-heading"
              className="flex items-start gap-3 min-w-0"
            >
              <span className="w-9 h-9 rounded-full bg-[#D9232D]/10 text-[#D9232D] flex items-center justify-center shrink-0 mt-0.5">
                {isPickup ? (
                  <Store className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <MapPin className="w-4 h-4" aria-hidden="true" />
                )}
              </span>

              <div className="min-w-0 space-y-1">
                <h2
                  id="fulfillment-info-heading"
                  className="font-sans text-[11px] font-bold uppercase tracking-wider text-[#78716C]"
                >
                  {isPickup ? 'Pick-Up At' : 'Delivering To'}
                </h2>

                {compactAddressText && (
                  <p className="text-sm font-medium text-[#1A1A1A] leading-snug break-words">
                    {compactAddressText}
                  </p>
                )}

                {estimatedTimeDisplay && (
                  <p className="text-xs sm:text-sm font-semibold text-[#D9232D]">
                    {estimatedTimeDisplay}
                  </p>
                )}
              </div>
            </section>

            {/* D. Compact Order Summary */}
            <section
              aria-labelledby="order-summary-heading"
              className="flex items-start gap-3 min-w-0"
            >
              <span className="w-9 h-9 rounded-full bg-[#F4B400]/20 text-[#9A6B00] flex items-center justify-center shrink-0 mt-0.5">
                <ShoppingBag className="w-4 h-4" aria-hidden="true" />
              </span>

              <div className="flex-1 min-w-0 space-y-1.5">
                <h2
                  id="order-summary-heading"
                  className="font-sans text-[11px] font-bold uppercase tracking-wider text-[#78716C]"
                >
                  Your Order
                </h2>

                <ul className="space-y-1.5">
                  {safeItems.map((item, idx) => {
                    const catalogProduct = productMap.get(item.productId);
                    const itemName =
                      cleanText(item.productName) ?? catalogProduct?.name ?? 'Menu Item';
                    const qty = Math.max(1, Math.round(safeFiniteNumber(item.qty, 1)));
                    const unitPrice = Math.max(0, safeFiniteNumber(item.unitPrice, 0));
                    const lineTotal = unitPrice * qty;
                    const optionSummary = resolveItemOptionSummary(item, productMap);

                    return (
                      <li
                        key={`${item.productId}-${idx}`}
                        className="flex items-baseline justify-between gap-3 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-[#1A1A1A] leading-snug break-words">
                            {qty}x {itemName}
                          </p>
                          {optionSummary && (
                            <p className="text-xs text-[#78716C] leading-snug break-words">
                              {optionSummary}
                            </p>
                          )}
                        </div>
                        <span className="font-medium text-[#1A1A1A] tabular-nums whitespace-nowrap shrink-0">
                          {formatPKR(lineTotal)}
                        </span>
                      </li>
                    );
                  })}
                </ul>

                <div className="pt-2 border-t border-[#EADFCF]/80 flex items-baseline justify-between gap-3 text-sm">
                  <span className="font-semibold text-[#1A1A1A] break-words min-w-0">
                    Total · {paymentMethodLabel}
                  </span>
                  <span className="font-bold text-sm sm:text-base text-[#D9232D] tabular-nums whitespace-nowrap shrink-0">
                    {formatPKR(storedTotal)}
                  </span>
                </div>
              </div>
            </section>
          </div>

          {/* E. Action Buttons */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-1">
            <Link
              to={`/track/${order.id}`}
              className="inline-flex items-center justify-center min-h-[44px] px-7 py-2.5 text-sm font-bold rounded-full bg-[#D9232D] text-[#FFFFFF] hover:bg-[#B1161F] active:scale-[0.98] transition-all duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9232D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFF9F2]"
            >
              Track Order
            </Link>

            <Link
              to="/menu"
              className="inline-flex items-center justify-center min-h-[44px] px-7 py-2.5 text-sm font-bold rounded-full bg-[#FFFFFF] text-[#D9232D] border border-[#D9232D] hover:bg-[#D9232D]/5 active:scale-[0.98] transition-all duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9232D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFF9F2]"
            >
              Place Another Order
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
