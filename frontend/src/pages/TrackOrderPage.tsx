import {
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  Calendar,
  Check,
  ChefHat,
  ClipboardCheck,
  Copy,
  Info,
  MapPin,
  PackageCheck,
  Phone,
  Search,
  ShoppingBag,
  Store,
  Truck,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { LiveDeliveryMap } from '../components/map/LiveDeliveryMap';
import { Button, Card, Input } from '../components/ui';
import { restaurantConfig } from '../data/config';
import { useCatalog } from '../context/CatalogContext';
import { useOrders } from '../hooks';
import { getSocket } from '../lib/socketClient';
import {
  fetchLiveOrderTracking,
  getOrders,
  mapTrackingToOrder,
  trackOrderByPhone,
  type LiveOrderTracking,
} from '../services/orderService';
import type { Order } from '../types';
import { resolveOptionSelections } from '../utils/cartTotals';
import { formatPKR } from '../utils/formatPKR';
import { normalizeOrderNumber, orderNumbersMatch } from '../utils/orderNumber';
import { getOrderStatusInfo } from '../utils/orderStatus';

function normalizePhoneDigits(value: string): string {
  const digits = value.replace(/\D/g, '');
  if (digits.length >= 10) {
    return digits.slice(-10);
  }
  return digits;
}

function cleanText(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const stripped = trimmed
    .replace(/\((?:to be confirmed|sample|demo|placeholder)\)/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (!stripped || /to be provided/i.test(stripped)) {
    return null;
  }
  return stripped;
}

function maskPhone(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length <= 4) return trimmed;
  return `${'•'.repeat(Math.max(4, trimmed.length - 4))}${trimmed.slice(-4)}`;
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat('en-PK', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date);
  } catch {
    return date.toLocaleString();
  }
}

/** Progress stage resolution is centralized in src/utils/orderStatus.ts */

function TrackBrandBadge() {
  const [logoFailed, setLogoFailed] = useState(false);

  if (!logoFailed) {
    return (
      <picture>
        <source
          type="image/webp"
          srcSet="/images/sha-g-logo-200w.webp 200w, /images/sha-g-logo-400w.webp 400w"
          sizes="80px"
        />
        <img
          src="/images/sha-g-logo.png"
          alt="Sha G Fast Food logo"
          width={394}
          height={240}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setLogoFailed(true)}
          className="h-10 sm:h-11 w-auto object-contain block"
        />
      </picture>
    );
  }

  return (
    <span className="font-display text-2xl tracking-tight uppercase text-[#1A1A1A] leading-none">
      <span className="text-[#D9232D]">Sha</span> G
    </span>
  );
}

interface SearchErrors {
  orderId?: string;
  phone?: string;
}

export function TrackOrderPage() {
  const { orderId: routeOrderId } = useParams<{ orderId?: string }>();
  const { orders } = useOrders();
  const { products: catalogProducts } = useCatalog();

  const [orderIdInput, setOrderIdInput] = useState(routeOrderId ?? '');
  const [phoneInput, setPhoneInput] = useState('');
  const [formErrors, setFormErrors] = useState<SearchErrors>({});
  const [searching, setSearching] = useState(false);

  const [lookupResult, setLookupResult] = useState<{
    status: 'idle' | 'found' | 'not-found' | 'rate-limited';
    order: Order | null;
    verifiedByPhone: boolean;
  }>({ status: 'idle', order: null, verifiedByPhone: false });

  const [copiedId, setCopiedId] = useState(false);
  const [liveTracking, setLiveTracking] = useState<LiveOrderTracking | null>(null);
  const [subscribedOrderId, setSubscribedOrderId] = useState<string | null>(routeOrderId ?? null);

  const productMap = useMemo(
    () => new Map(catalogProducts.map((p) => [p.id, p])),
    [catalogProducts],
  );

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    document.title = routeOrderId
      ? `Track Order ${routeOrderId} | Sha G Fast Food`
      : 'Track Your Order | Sha G Fast Food';
  }, [routeOrderId]);

  // Hydrate order from live backend API and local fallback, and subscribe to real-time Socket.IO updates
  useEffect(() => {
    if (!routeOrderId) return;
    let active = true;
    setOrderIdInput(routeOrderId);
    setSubscribedOrderId(routeOrderId);
    const normalizedTarget = normalizeOrderNumber(routeOrderId);

    void fetchLiveOrderTracking(routeOrderId).then((tracking) => {
      if (!active) return;
      if (tracking) {
        setLiveTracking(tracking);
        setLookupResult({
          status: 'found',
          order: mapTrackingToOrder(tracking),
          verifiedByPhone: false,
        });
        return;
      }

      const fromContext =
        orders.find((o) => orderNumbersMatch(o.id, normalizedTarget)) ?? null;
      if (fromContext) {
        setLookupResult({ status: 'found', order: fromContext, verifiedByPhone: false });
        return;
      }

      void getOrders().then((storedOrders) => {
        if (!active) return;
        const matched =
          storedOrders.find((o) => orderNumbersMatch(o.id, normalizedTarget)) ?? null;
        if (matched) {
          setLookupResult({ status: 'found', order: matched, verifiedByPhone: false });
        } else {
          setLookupResult({ status: 'not-found', order: null, verifiedByPhone: false });
        }
      });
    });

    return () => {
      active = false;
    };
  }, [routeOrderId, orders]);

  // Real-time Socket.IO subscription for whichever order is currently being tracked
  useEffect(() => {
    if (!subscribedOrderId) return;
    let active = true;
    const normalizedTarget = normalizeOrderNumber(subscribedOrderId);
    const socket = getSocket();
    socket.emit('order:subscribe', normalizedTarget);

    const handleTrackingUpdate = (updated: LiveOrderTracking) => {
      if (!active) return;
      if (orderNumbersMatch(updated.orderNumber, normalizedTarget)) {
        setLiveTracking(updated);
        setLookupResult((prev) => {
          const mapped = mapTrackingToOrder(updated);
          if (prev.verifiedByPhone && prev.order) {
            return {
              ...prev,
              status: 'found',
              order: {
                ...mapped,
                customer: prev.order.customer,
                notes: prev.order.notes || mapped.notes,
              },
            };
          }
          return { status: 'found', order: mapped, verifiedByPhone: false };
        });
      }
    };
    socket.on('order:tracking', handleTrackingUpdate);

    return () => {
      active = false;
      socket.emit('order:unsubscribe', normalizedTarget);
      socket.off('order:tracking', handleTrackingUpdate);
    };
  }, [subscribedOrderId]);

  useEffect(() => {
    if (!copiedId) return;
    const timer = window.setTimeout(() => setCopiedId(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copiedId]);

  const handleTrackSubmit = async (e: FormEvent) => {
    e.preventDefault();

    const errors: SearchErrors = {};
    const trimmedId = orderIdInput.trim();
    const trimmedPhone = phoneInput.trim();
    const phoneDigitsCount = trimmedPhone.replace(/\D/g, '').length;

    if (!trimmedId) {
      errors.orderId = 'Please enter your Order ID / Order Number.';
    }
    if (!trimmedPhone) {
      errors.phone = 'Please enter the customer phone number used on the order.';
    } else if (phoneDigitsCount < 7) {
      errors.phone = 'Please enter a valid phone number (at least 7 digits).';
    }

    setFormErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setSearching(true);
    try {
      const serverResult = await trackOrderByPhone(trimmedId, trimmedPhone);
      if (serverResult.status === 'found') {
        setLiveTracking(serverResult.tracking);
        const mapped = mapTrackingToOrder(serverResult.tracking);
        setSubscribedOrderId(mapped.id);
        setLookupResult({ status: 'found', order: mapped, verifiedByPhone: true });
        return;
      }

      if (serverResult.status === 'rate-limited') {
        setLiveTracking(null);
        setLookupResult({ status: 'rate-limited', order: null, verifiedByPhone: false });
        return;
      }

      // When backend returns generic not-found, do not expose server order existence.
      // Only fall back to local browser orders if the backend request itself could not be reached.
      if (serverResult.status === 'error') {
        const targetId = normalizeOrderNumber(trimmedId);
        const targetPhone = normalizePhoneDigits(trimmedPhone);

        const storedOrders = await getOrders();
        const mergedMap = new Map<string, Order>();
        for (const order of storedOrders) {
          mergedMap.set(order.id, order);
        }
        for (const order of orders) {
          mergedMap.set(order.id, order);
        }
        const candidatePool = Array.from(mergedMap.values());

        const matched =
          candidatePool.find((candidate) => {
            if (!orderNumbersMatch(candidate.id, targetId)) return false;
            const candidatePhone = normalizePhoneDigits(candidate.customer?.phone ?? '');
            return Boolean(targetPhone && candidatePhone && candidatePhone === targetPhone);
          }) ?? null;

        if (matched) {
          setLookupResult({ status: 'found', order: matched, verifiedByPhone: true });
          return;
        }
      }

      setLiveTracking(null);
      setLookupResult({ status: 'not-found', order: null, verifiedByPhone: false });
    } finally {
      setSearching(false);
    }
  };

  const handleCopyOrderId = async (id: string) => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(id);
      }
      setCopiedId(true);
    } catch {
      // Clipboard blocked cleanly ignored
    }
  };

  const foundOrder = lookupResult.order;
  const stageInfo = foundOrder ? getOrderStatusInfo(foundOrder.status, foundOrder.orderType) : null;

  const progressSteps = useMemo(() => {
    const isPickup = foundOrder?.orderType === 'pickup';
    return [
      {
        key: 'placed',
        label: 'Order Placed',
        icon: ClipboardCheck,
      },
      {
        key: 'confirmed',
        label: 'Order Confirmed',
        icon: BadgeCheck,
      },
      {
        key: 'preparing',
        label: 'Preparing Your Food',
        icon: ChefHat,
      },
      {
        key: 'ready-or-dispatch',
        label: isPickup ? 'Ready for Pickup' : 'Out for Delivery',
        icon: isPickup ? Store : Truck,
      },
      {
        key: 'delivered',
        label: isPickup ? 'Order Picked Up' : 'Order Delivered',
        icon: PackageCheck,
      },
    ];
  }, [foundOrder?.orderType]);

  return (
    <div className="w-full max-w-[1040px] mx-auto space-y-8 sm:space-y-10 -mt-2 sm:-mt-6 md:-mt-10 -mb-2 sm:-mb-4">
      {/* 1. HERO SECTION */}
      <section
        aria-labelledby="track-hero-heading"
        className="rounded-[24px] bg-[#1A1A1A] text-white p-6 sm:p-10 lg:p-12 shadow-[0_14px_34px_rgba(26,26,26,0.16)] flex flex-col md:flex-row md:items-center md:justify-between gap-6"
      >
        <div className="space-y-4 max-w-2xl">
          <div className="flex flex-wrap items-center gap-3.5">
            <div className="inline-flex items-center justify-center rounded-[14px] bg-[#FFF6EE] px-3 py-1.5 shadow-sm">
              <TrackBrandBadge />
            </div>
            <span className="text-xs sm:text-[13px] font-bold uppercase tracking-[0.2em] text-[#F6B800]">
              Live Order Lookup
            </span>
          </div>

          <h1
            id="track-hero-heading"
            className="font-display text-[38px] sm:text-[50px] lg:text-[58px] leading-[0.98] text-white uppercase tracking-tight"
          >
            Track Your <span className="text-[#D9232D]">Order</span>
          </h1>
          <p className="text-[15px] sm:text-[17px] text-white/85 leading-relaxed">
            Stay updated on your order and follow its progress.
          </p>
        </div>

        <div className="flex items-center gap-2.5 text-xs sm:text-sm text-white/75 shrink-0">
          <PackageCheck className="w-5 h-5 text-[#F6B800] shrink-0" aria-hidden="true" />
          <span>Enter your Order ID &amp; Phone to view status</span>
        </div>
      </section>

      {/* 2. ORDER TRACKING FORM */}
      <Card className="p-6 sm:p-8 space-y-5">
        <div className="space-y-1">
          <h2 className="font-display text-2xl sm:text-3xl text-ink tracking-tight">
            Find Your Order
          </h2>
          <p className="text-sm text-muted">
            Enter your Order ID and the customer phone number to protect your order privacy.
          </p>
        </div>

        <form onSubmit={handleTrackSubmit} noValidate className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
            <div className="md:col-span-5">
              <Input
                label="Order ID / Order Number"
                required
                value={orderIdInput}
                onChange={(e) => {
                  setOrderIdInput(e.target.value);
                  if (formErrors.orderId) {
                    setFormErrors((p) => ({ ...p, orderId: undefined }));
                  }
                }}
                placeholder="e.g. DEMO-4650"
                leftIcon={<Search className="w-4 h-4 text-muted" />}
                error={formErrors.orderId}
              />
            </div>

            <div className="md:col-span-5">
              <Input
                label="Customer Phone Number"
                type="tel"
                required
                value={phoneInput}
                onChange={(e) => {
                  setPhoneInput(e.target.value);
                  if (formErrors.phone) {
                    setFormErrors((p) => ({ ...p, phone: undefined }));
                  }
                }}
                placeholder="03XX-XXXXXXX"
                leftIcon={<Phone className="w-4 h-4 text-muted" />}
                error={formErrors.phone}
              />
            </div>

            <div className="md:col-span-2 md:pt-[26px]">
              <Button
                type="submit"
                fullWidth
                loading={searching}
                className="min-h-[46px]"
              >
                Track Order
              </Button>
            </div>
          </div>
        </form>

        {/* Live order tracking note */}
        <div className="rounded-input border border-border bg-cream/70 p-3.5 flex items-start gap-2.5 text-xs sm:text-sm text-body">
          <Info className="w-4 h-4 text-[#D9232D] shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">
            Order lookup verifies your Order ID and phone number against our server and updates
            automatically as your order progresses.
          </p>
        </div>
      </Card>

      {/* RATE LIMITED STATE */}
      {lookupResult.status === 'rate-limited' && (
        <Card role="status" className="p-7 sm:p-9 text-center space-y-3">
          <div className="w-14 h-14 rounded-full bg-[#D9232D]/10 text-[#D9232D] inline-flex items-center justify-center mx-auto">
            <AlertCircle className="w-7 h-7" aria-hidden="true" />
          </div>
          <h2 className="font-display text-2xl sm:text-3xl text-ink">
            Too many lookup attempts
          </h2>
          <p className="text-sm sm:text-base text-body max-w-lg mx-auto leading-relaxed">
            Please wait a minute and try searching for your order again.
          </p>
        </Card>
      )}

      {/* 5. NOT FOUND STATE */}
      {lookupResult.status === 'not-found' && (
        <Card role="status" className="p-7 sm:p-9 text-center space-y-4">
          <div className="w-14 h-14 rounded-full bg-[#D9232D]/10 text-[#D9232D] inline-flex items-center justify-center mx-auto">
            <AlertCircle className="w-7 h-7" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-display text-2xl sm:text-3xl text-ink">
              We couldn&apos;t find an order with these details.
            </h2>
            <p className="text-sm sm:text-base text-body max-w-lg mx-auto leading-relaxed">
              Please double-check your Order ID and customer phone number and try again.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link
              to="/menu"
              className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-pill bg-[#D9232D] hover:bg-[#b91c25] text-white font-bold text-sm transition-colors"
            >
              Browse Menu
            </Link>
            <Link
              to="/contact"
              className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-pill border border-border bg-cream hover:border-[#D9232D] text-ink hover:text-[#D9232D] font-bold text-sm transition-colors"
            >
              Contact Us
            </Link>
          </div>
        </Card>
      )}

      {/* 3 & 4. FOUND ORDER: PROGRESS TRACKER + STRUCTURED DETAILS */}
      {lookupResult.status === 'found' && foundOrder && stageInfo && (
        <div className="space-y-6">
          {/* Status Header + Progress Tracker Card */}
          <Card className="p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-[0.14em] text-muted">
                    Order Number
                  </span>
                  <span className="font-display text-2xl sm:text-3xl text-ink tabular-nums">
                    {foundOrder.id}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyOrderId(foundOrder.id)}
                    aria-label={`Copy order number ${foundOrder.id}`}
                    className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-border bg-cream hover:border-[#D9232D] text-ink hover:text-[#D9232D] transition-colors cursor-pointer"
                  >
                    {copiedId ? (
                      <Check className="w-3.5 h-3.5 text-[#D9232D]" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>

                <p className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-muted">
                  <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{formatDate(foundOrder.createdAt)}</span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {stageInfo.isCancelled ? (
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-pill bg-danger/10 border border-danger/30 text-xs font-bold uppercase tracking-wide text-danger">
                    <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Status: {stageInfo.customerLabel}</span>
                  </span>
                ) : stageInfo.isDelivered ? (
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-pill bg-success/10 border border-success/30 text-xs font-bold uppercase tracking-wide text-success">
                    <PackageCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Status: {stageInfo.customerLabel}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-pill bg-[#D9232D]/10 border border-[#D9232D]/25 text-xs font-bold uppercase tracking-wide text-[#D9232D]">
                    <span>Status: {stageInfo.customerLabel}</span>
                  </span>
                )}
              </div>
            </div>

            {/* Progress Timeline OR Cancelled Banner */}
            {stageInfo.isCancelled ? (
              <div
                role="status"
                className="rounded-[16px] border border-danger/30 bg-danger/5 p-5 flex items-start gap-3.5"
              >
                <XCircle className="w-6 h-6 text-danger shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1">
                  <h3 className="font-display text-xl text-danger uppercase">
                    Order Cancelled
                  </h3>
                  <p className="text-sm text-body leading-relaxed">
                    This order has been marked as cancelled. If you have questions regarding this
                    order, please contact our support team.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {stageInfo.isDelivered && (
                  <div
                    role="status"
                    className="rounded-[14px] border border-success/30 bg-success/10 px-4 py-3 flex items-center gap-2.5 text-sm font-medium text-ink"
                  >
                    <PackageCheck className="w-5 h-5 text-success shrink-0" aria-hidden="true" />
                    <span>
                      {foundOrder.orderType === 'pickup'
                        ? 'Your pick-up order has been completed.'
                        : 'Your order has been delivered.'}
                    </span>
                  </div>
                )}

                {/* Desktop 5-step horizontal timeline */}
                <div className="hidden md:block relative pt-2">
                  <div
                    aria-hidden="true"
                    className="absolute top-[26px] left-[10%] right-[10%] h-[3px] bg-border rounded-full"
                  >
                    <div
                      className="h-full bg-[#D9232D] rounded-full transition-all duration-300"
                      style={{
                        width: `${(stageInfo.activeStageIndex / (progressSteps.length - 1)) * 100}%`,
                      }}
                    />
                  </div>

                  <ol className="relative grid grid-cols-5 gap-3">
                    {progressSteps.map((step, index) => {
                      const StepIcon = step.icon;
                      const isCompleted =
                        stageInfo.isDelivered || index < stageInfo.activeStageIndex;
                      const isCurrent =
                        !stageInfo.isDelivered && index === stageInfo.activeStageIndex;

                      return (
                        <li
                          key={step.key}
                          className="flex flex-col items-center text-center gap-2.5 min-w-0"
                        >
                          <span
                            className={`relative z-10 w-10 h-10 rounded-full flex items-center justify-center transition-all ${
                              isCompleted
                                ? 'bg-[#D9232D] text-white shadow-[0_4px_12px_rgba(217,35,45,0.28)]'
                                : isCurrent
                                  ? 'bg-[#D9232D] text-white ring-4 ring-[#D9232D]/20 shadow-[0_4px_14px_rgba(217,35,45,0.35)]'
                                  : 'bg-surface border-2 border-border text-muted'
                            }`}
                          >
                            {isCompleted ? (
                              <Check className="w-5 h-5 stroke-[2.5]" aria-hidden="true" />
                            ) : (
                              <StepIcon className="w-4 h-4" aria-hidden="true" />
                            )}
                          </span>

                          <div className="space-y-0.5">
                            <p
                              className={`text-xs font-bold leading-snug ${
                                isCompleted || isCurrent ? 'text-ink' : 'text-muted'
                              }`}
                            >
                              {step.label}
                            </p>
                            <p
                              className={`text-[11px] font-medium ${
                                isCurrent
                                  ? 'text-[#D9232D]'
                                  : isCompleted
                                    ? 'text-success'
                                    : 'text-muted'
                              }`}
                            >
                              {isCompleted ? 'Completed' : isCurrent ? 'In Progress' : 'Upcoming'}
                            </p>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </div>

                {/* Mobile vertical stepper */}
                <ol className="md:hidden space-y-4">
                  {progressSteps.map((step, index) => {
                    const StepIcon = step.icon;
                    const isCompleted =
                      stageInfo.isDelivered || index < stageInfo.activeStageIndex;
                    const isCurrent =
                      !stageInfo.isDelivered && index === stageInfo.activeStageIndex;
                    const isLast = index === progressSteps.length - 1;

                    return (
                      <li key={step.key} className="relative flex items-start gap-3.5">
                        {!isLast && (
                          <span
                            aria-hidden="true"
                            className={`absolute left-[18px] top-9 bottom-[-16px] w-[2px] ${
                              isCompleted ? 'bg-[#D9232D]' : 'bg-border'
                            }`}
                          />
                        )}
                        <span
                          className={`relative z-10 w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                            isCompleted
                              ? 'bg-[#D9232D] text-white'
                              : isCurrent
                                ? 'bg-[#D9232D] text-white ring-4 ring-[#D9232D]/20'
                                : 'bg-surface border-2 border-border text-muted'
                          }`}
                        >
                          {isCompleted ? (
                            <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
                          ) : (
                            <StepIcon className="w-4 h-4" aria-hidden="true" />
                          )}
                        </span>
                        <div className="pt-1 space-y-0.5 min-w-0">
                          <p
                            className={`text-sm font-bold ${
                              isCompleted || isCurrent ? 'text-ink' : 'text-muted'
                            }`}
                          >
                            {step.label}
                          </p>
                          <p
                            className={`text-xs font-medium ${
                              isCurrent
                                ? 'text-[#D9232D]'
                                : isCompleted
                                  ? 'text-success'
                                  : 'text-muted'
                            }`}
                          >
                            {isCompleted ? 'Completed' : isCurrent ? 'Current stage' : 'Upcoming'}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}
          </Card>

          {liveTracking &&
            liveTracking.orderType === 'Delivery' &&
            typeof liveTracking.deliveryLat === 'number' &&
            typeof liveTracking.deliveryLng === 'number' && (
              <Card className="p-0 overflow-hidden">
                <div className="px-6 py-4 border-b border-border flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-xl text-ink uppercase">
                      Live Delivery Tracking
                    </h3>
                    <p className="text-xs text-muted">
                      {liveTracking.rider
                        ? `Rider: ${liveTracking.rider.name} · ${liveTracking.rider.vehicleLabel}`
                        : 'Preparing your order at branch — rider will appear once assigned.'}
                    </p>
                  </div>
                  {typeof liveTracking.etaMinutes === 'number' && (
                    <span className="px-3 py-1 rounded-pill bg-primary-soft text-primary-dark text-xs font-bold tabular-nums">
                      {liveTracking.etaMinutes === 0
                        ? 'Arrived'
                        : `ETA ~${liveTracking.etaMinutes} min`}
                    </span>
                  )}
                </div>
                <LiveDeliveryMap
                  pickup={
                    typeof liveTracking.pickupLat === 'number' &&
                    typeof liveTracking.pickupLng === 'number'
                      ? {
                          lat: liveTracking.pickupLat,
                          lng: liveTracking.pickupLng,
                          label: liveTracking.branchName || 'Sha G Branch',
                        }
                      : null
                  }
                  destination={{
                    lat: liveTracking.deliveryLat,
                    lng: liveTracking.deliveryLng,
                    label: liveTracking.deliveryAddress || 'Your Address',
                  }}
                  rider={
                    liveTracking.rider &&
                    typeof liveTracking.rider.lat === 'number' &&
                    typeof liveTracking.rider.lng === 'number'
                      ? {
                          lat: liveTracking.rider.lat,
                          lng: liveTracking.rider.lng,
                          label: `Rider: ${liveTracking.rider.name}`,
                        }
                      : null
                  }
                  heightClassName="h-64"
                />
              </Card>
            )}

          {/* Order Details + Ordered Items Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Customer & Delivery/Pickup Card */}
            <Card className="lg:col-span-5 p-6 space-y-5">
              <h3 className="font-display text-2xl text-ink tracking-tight border-b border-border pb-3">
                Order Details
              </h3>

              <dl className="space-y-3.5 text-sm">
                <div className="space-y-0.5">
                  <dt className="text-xs font-bold uppercase tracking-wide text-muted">
                    Order Type
                  </dt>
                  <dd className="font-bold text-ink inline-flex items-center gap-1.5">
                    {foundOrder.orderType === 'pickup' ? (
                      <Store className="w-4 h-4 text-[#D9232D]" aria-hidden="true" />
                    ) : (
                      <Truck className="w-4 h-4 text-[#D9232D]" aria-hidden="true" />
                    )}
                    <span>{foundOrder.orderType === 'pickup' ? 'Pick-Up' : 'Delivery'}</span>
                  </dd>
                </div>

                {cleanText(foundOrder.customer?.name) && (
                  <div className="space-y-0.5">
                    <dt className="text-xs font-bold uppercase tracking-wide text-muted">
                      Customer Name
                    </dt>
                    <dd className="font-medium text-ink">
                      {cleanText(foundOrder.customer.name)}
                    </dd>
                  </div>
                )}

                {foundOrder.customer?.phone && (
                  <div className="space-y-0.5">
                    <dt className="text-xs font-bold uppercase tracking-wide text-muted">
                      Customer Phone
                    </dt>
                    <dd className="font-medium text-ink tabular-nums">
                      {lookupResult.verifiedByPhone
                        ? foundOrder.customer.phone
                        : maskPhone(foundOrder.customer.phone)}
                    </dd>
                  </div>
                )}

                {foundOrder.orderType === 'delivery' && foundOrder.address && (
                  <div className="space-y-0.5">
                    <dt className="text-xs font-bold uppercase tracking-wide text-muted">
                      Delivery Location
                    </dt>
                    <dd className="font-medium text-ink space-y-0.5 break-words">
                      {cleanText(foundOrder.address.fullAddress) && (
                        <p>{cleanText(foundOrder.address.fullAddress)}</p>
                      )}
                      {(cleanText(foundOrder.address.areaName) ||
                        cleanText(foundOrder.address.city)) && (
                        <p className="text-muted inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 shrink-0 text-[#D9232D]" aria-hidden="true" />
                          <span>
                            {[
                              cleanText(foundOrder.address.areaName),
                              cleanText(foundOrder.address.city),
                            ]
                              .filter(Boolean)
                              .join(', ')}
                          </span>
                        </p>
                      )}
                    </dd>
                  </div>
                )}

                {foundOrder.orderType === 'pickup' && foundOrder.branch && (
                  <div className="space-y-0.5">
                    <dt className="text-xs font-bold uppercase tracking-wide text-muted">
                      Pick-Up Branch
                    </dt>
                    <dd className="font-medium text-ink space-y-0.5 break-words">
                      {cleanText(foundOrder.branch.name) && (
                        <p>{cleanText(foundOrder.branch.name)}</p>
                      )}
                      {cleanText(foundOrder.branch.address) && (
                        <p className="text-muted">{cleanText(foundOrder.branch.address)}</p>
                      )}
                    </dd>
                  </div>
                )}

                {cleanText(foundOrder.notes) && (
                  <div className="space-y-0.5">
                    <dt className="text-xs font-bold uppercase tracking-wide text-muted">
                      Order Note
                    </dt>
                    <dd className="text-body break-words">{cleanText(foundOrder.notes)}</dd>
                  </div>
                )}
              </dl>

              <div className="pt-2 border-t border-border">
                <Link
                  to={`/order-confirmed/${encodeURIComponent(foundOrder.id)}`}
                  className="inline-flex items-center gap-1.5 text-sm font-bold text-[#D9232D] hover:underline"
                >
                  <span>View full order confirmation &amp; PDF receipt</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
            </Card>

            {/* Right: Ordered Items & Totals */}
            <Card className="lg:col-span-7 p-6 space-y-5">
              <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
                <div className="flex items-center gap-2.5">
                  <ShoppingBag className="w-5 h-5 text-[#D9232D]" aria-hidden="true" />
                  <h3 className="font-display text-2xl text-ink tracking-tight">
                    Ordered Items
                  </h3>
                </div>
                <span className="text-xs font-bold uppercase tracking-wide text-muted tabular-nums">
                  {foundOrder.items.reduce((sum, item) => sum + item.qty, 0)} items
                </span>
              </div>

              <ul className="divide-y divide-border">
                {foundOrder.items.map((item, idx) => {
                  const catalogProduct = productMap.get(item.productId);
                  const optionGroups = catalogProduct
                    ? resolveOptionSelections(catalogProduct, item.selectedOptions)
                    : [];
                  const lineTotal = item.unitPrice * item.qty;

                  return (
                    <li
                      key={`${item.productId}-${idx}`}
                      className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-4"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="font-bold text-sm sm:text-base text-ink leading-snug">
                          <span className="tabular-nums">{item.qty}x</span> {item.productName}
                        </p>
                        {optionGroups.length > 0 && (
                          <p className="text-xs text-muted">
                            {optionGroups
                              .map((g) => `${g.groupName}: ${g.optionNames.join(', ')}`)
                              .join(' · ')}
                          </p>
                        )}
                        {cleanText(item.specialInstructions) && (
                          <p className="text-xs italic text-muted">
                            Note: {cleanText(item.specialInstructions)}
                          </p>
                        )}
                      </div>
                      <p className="font-bold text-sm sm:text-base text-ink tabular-nums whitespace-nowrap shrink-0">
                        {formatPKR(lineTotal)}
                      </p>
                    </li>
                  );
                })}
              </ul>

              <dl className="pt-4 border-t border-border space-y-2 text-sm">
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-muted">Subtotal</dt>
                  <dd className="font-medium text-ink tabular-nums">
                    {formatPKR(foundOrder.subtotal)}
                  </dd>
                </div>

                {foundOrder.orderType === 'delivery' && (
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-muted">Delivery Fee</dt>
                    <dd className="font-medium text-ink tabular-nums">
                      {formatPKR(foundOrder.deliveryFee)}
                    </dd>
                  </div>
                )}

                {typeof foundOrder.taxAmount === 'number' && foundOrder.taxAmount > 0 && (
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-muted">Tax</dt>
                    <dd className="font-medium text-ink tabular-nums">
                      {formatPKR(foundOrder.taxAmount)}
                    </dd>
                  </div>
                )}

                <div className="pt-2.5 border-t border-border flex items-baseline justify-between gap-4">
                  <dt className="font-display text-lg text-ink uppercase tracking-tight">
                    Order Total
                  </dt>
                  <dd className="font-display text-2xl sm:text-3xl text-[#D9232D] tabular-nums">
                    {formatPKR(foundOrder.total)}
                  </dd>
                </div>
              </dl>

              {restaurantConfig.phone && cleanText(restaurantConfig.phone) && (
                <p className="text-xs text-muted pt-1">
                  Support Phone: {cleanText(restaurantConfig.phone)}
                </p>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* 6. ADDITIONAL HELP SECTION */}
      <section
        aria-labelledby="track-help-heading"
        className="rounded-[24px] p-7 sm:p-10 text-white shadow-[0_14px_34px_rgba(217,35,45,0.20)] flex flex-col md:flex-row md:items-center md:justify-between gap-6"
        style={{
          background: 'linear-gradient(135deg, #D9232D 0%, #A91D1D 100%)',
        }}
      >
        <div className="space-y-2 max-w-xl">
          <h2
            id="track-help-heading"
            className="font-display text-[30px] sm:text-[38px] leading-[1.04] text-white tracking-tight"
          >
            Need Help With Your Order?
          </h2>
          <p className="text-sm sm:text-base text-white/90 leading-relaxed">
            If you have questions about your items, delivery details, or order status, our team is
            ready to assist you.
          </p>
        </div>

        <div className="shrink-0">
          <Link
            to="/contact"
            className="inline-flex items-center justify-center gap-2 min-h-[46px] px-7 py-2.5 rounded-pill bg-[#FFF6EE] hover:bg-white text-[#1A1A1A] font-sans font-bold text-sm sm:text-[15px] shadow-card transition-all duration-200 whitespace-nowrap"
          >
            <span>Contact Us</span>
            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
