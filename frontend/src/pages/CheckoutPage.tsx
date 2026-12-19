import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  CreditCard,
  MapPin,
  Percent,
  Receipt,
  ShoppingBag,
  Smartphone,
  Store,
  Trash2,
  Truck,
  Wallet,
} from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Button, OptimizedImage } from '../components/ui';
import { sampleAreas } from '../data/areas';
import { sampleBranches } from '../data/branches';
import { restaurantConfig } from '../data/config';
import { useCatalog } from '../context/CatalogContext';
import { useCart, useCustomer, useLocationState, useOrders, useToast } from '../hooks';
import type { Branch, PaymentMethodOption } from '../types';
import { computeCartTotals, resolveCartLines, type ResolvedCartLine } from '../utils/cartTotals';
import { formatPKR } from '../utils/formatPKR';
import {
  cityNameToId,
  resolveCanonicalBranch,
  resolveCanonicalZone,
} from '../utils/locationAliases';
import { isRequiredText, isValidPakistanMobile } from '../utils/validators';

type FormFieldKey = 'fullName' | 'mobile' | 'completeAddress' | 'paymentMethod';

function formatPakistanMobile(raw: string): string {
  const trimmed = raw.trimStart();
  if (trimmed.startsWith('+')) {
    const digits = trimmed.replace(/\D/g, '').slice(0, 12);
    if (digits.startsWith('92')) {
      const rest = digits.slice(2);
      if (!rest) return '+92';
      if (rest.length <= 3) return `+92 ${rest}`;
      return `+92 ${rest.slice(0, 3)} ${rest.slice(3, 10)}`;
    }
    return `+${digits}`;
  }

  const digits = trimmed.replace(/\D/g, '').slice(0, 11);
  if (!digits) return '';
  if (digits.length <= 4) return digits;
  return `${digits.slice(0, 4)}-${digits.slice(4)}`;
}

function cleanDisplayValue(value: string | undefined | null, fallback = 'To be provided'): string {
  if (!value) return fallback;
  const trimmed = value.trim();
  if (!trimmed || trimmed.toLowerCase() === 'null' || trimmed.toLowerCase() === 'undefined') {
    return fallback;
  }
  return trimmed;
}

function getPaymentShortDescription(method: PaymentMethodOption): string {
  const id = method.id.toLowerCase();
  if (id.includes('card')) return 'Pay by card at your door';
  if (method.isOnline || id.includes('online') || id.includes('bank')) {
    return 'Send via bank or wallet';
  }
  return 'Pay when you receive';
}

function PaymentOptionIcon({ method }: { method: PaymentMethodOption }) {
  if (method.isOnline) {
    return <Smartphone className="w-4 h-4 sm:w-[18px] sm:h-[18px] shrink-0" aria-hidden="true" />;
  }
  if (method.id.toLowerCase().includes('card')) {
    return <CreditCard className="w-4 h-4 sm:w-[18px] sm:h-[18px] shrink-0" aria-hidden="true" />;
  }
  return <Wallet className="w-4 h-4 sm:w-[18px] sm:h-[18px] shrink-0" aria-hidden="true" />;
}

function SummaryItemRow({ line }: { line: ResolvedCartLine }) {
  const [imgFailed, setImgFailed] = useState(false);
  const optionText =
    line.selectedOptionDetails.length > 0
      ? line.selectedOptionDetails
          .map((group) => `${group.groupName}: ${group.optionNames.join(', ')}`)
          .join(' · ')
      : null;
  const noteText = line.item.specialInstructions.trim() || null;

  return (
    <li
      className={`flex items-start gap-3 py-3 first:pt-0 last:pb-0 ${
        !line.available ? 'opacity-65' : ''
      }`}
    >
      <div className="w-12 h-12 rounded-input overflow-hidden bg-ink border border-border shrink-0">
        {line.imageUrl && !imgFailed ? (
          <OptimizedImage
            src={line.imageUrl}
            alt={line.productName}
            sizes="48px"
            placeholderStyle="cream-blur"
            onError={() => setImgFailed(true)}
            className="w-full h-full"
            imgClassName="w-full h-full object-cover object-center"
          />
        ) : (
          <div
            aria-hidden="true"
            className="w-full h-full flex items-end p-1 select-none"
            style={{
              background:
                'linear-gradient(145deg, var(--color-ink) 0%, color-mix(in oklab, var(--color-primary-dark) 55%, var(--color-ink)) 100%)',
            }}
          >
            <span className="font-display text-[10px] leading-none tracking-tight text-warning uppercase">
              Sha G
            </span>
          </div>
        )}
      </div>

      <div className="flex-1 min-w-0 space-y-0.5">
        <p className="text-sm font-bold text-ink leading-snug break-words">
          {line.item.qty}x {line.productName}
        </p>
        {optionText && (
          <p className="text-xs text-body leading-snug break-words">{optionText}</p>
        )}
        {noteText && (
          <p className="text-xs italic text-muted leading-snug break-words">{noteText}</p>
        )}
        {!line.available && (
          <p className="text-[11px] font-bold uppercase tracking-wide text-danger">
            Temporarily Unavailable
          </p>
        )}
      </div>

      <p className="text-sm font-bold text-ink tabular-nums whitespace-nowrap shrink-0">
        {formatPKR(line.lineTotal)}
      </p>
    </li>
  );
}

function FieldErrorMessage({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-danger">
      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </p>
  );
}

export function CheckoutPage() {
  const navigate = useNavigate();
  const formId = useId();
  const { location } = useLocationState();
  const {
    products: catalogProducts,
    syncedFromServer,
    zones: catalogZones,
    zonesSynced,
    branches: catalogBranches,
    branchesSynced,
  } = useCatalog();
  const { items, removeItem, clearCart } = useCart();
  const { customer, saveCustomer } = useCustomer();
  const { placeDemoOrder } = useOrders();
  const { showToast } = useToast();

  const staleHandledRef = useRef(false);
  const submittingRef = useRef(false);

  const [fullName, setFullName] = useState(() => customer?.name ?? '');
  const [mobile, setMobile] = useState(() =>
    customer?.phone ? formatPakistanMobile(customer.phone) : '',
  );
  const [completeAddress, setCompleteAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState(
    () => restaurantConfig.paymentMethods[0]?.id ?? 'cod',
  );

  const [touched, setTouched] = useState<Partial<Record<FormFieldKey, boolean>>>({});
  const [errors, setErrors] = useState<Partial<Record<FormFieldKey, string>>>({});
  const [showSubmitSummary, setShowSubmitSummary] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [customerGps, setCustomerGps] = useState<{ lat: number; lng: number } | null>(() =>
    typeof location?.lat === 'number' && typeof location?.lng === 'number'
      ? { lat: location.lat, lng: location.lng }
      : null,
  );
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'loading' | 'captured' | 'denied' | 'unavailable'>('idle');

  const fieldRefs = useRef<Record<FormFieldKey, HTMLElement | null>>({
    fullName: null,
    mobile: null,
    completeAddress: null,
    paymentMethod: null,
  });

  useEffect(() => {
    document.title = 'Checkout | Sha G Fast Food';
  }, []);

  // Guard: strip stale menu items no longer in the live catalog with a single toast
  const catalogProductIds = useMemo(
    () => new Set(catalogProducts.map((product) => product.id)),
    [catalogProducts],
  );

  useEffect(() => {
    if (!syncedFromServer) return;
    const staleIndices: number[] = [];
    items.forEach((entry, index) => {
      if (!catalogProductIds.has(entry.productId)) {
        staleIndices.push(index);
      }
    });
    if (staleIndices.length > 0) {
      for (let i = staleIndices.length - 1; i >= 0; i -= 1) {
        removeItem(staleIndices[i]);
      }
      if (!staleHandledRef.current) {
        staleHandledRef.current = true;
        showToast('Some items no longer on the menu were removed from your cart.', 'info');
      }
    }
  }, [items, catalogProductIds, syncedFromServer, removeItem, showToast]);

  const lines = useMemo(
    () => resolveCartLines(items, catalogProducts),
    [items, catalogProducts],
  );
  const totals = useMemo(() => computeCartTotals(lines, location), [lines, location]);

  const resolvedBranch: Branch | null = useMemo(() => {
    if (!location || location.orderType !== 'pickup') return null;
    if (branchesSynced) {
      const liveMatch = resolveCanonicalBranch(
        location.branchId,
        catalogBranches,
        location.branchName,
      );
      if (liveMatch) {
        return {
          id: liveMatch.id,
          cityId: cityNameToId(liveMatch.cityName),
          areaId: location.areaId ?? '',
          name: liveMatch.name,
          address: liveMatch.address,
          hours: liveMatch.openingHours,
          directionsDisabled: /to be provided|sample/i.test(liveMatch.address),
        };
      }
      return null;
    }
    const match = sampleBranches.find((branch) => branch.id === location.branchId);
    if (match) return match;
    if (location.branchId && location.branchName) {
      return {
        id: location.branchId,
        cityId: location.cityId,
        areaId: location.areaId ?? '',
        name: location.branchName,
        address: location.branchAddress || 'To be provided',
        hours: 'To be provided',
        directionsDisabled: true,
      };
    }
    return null;
  }, [location, catalogBranches, branchesSynced]);

  const matchedArea = useMemo(() => {
    if (!location || location.orderType !== 'delivery') return null;
    if (zonesSynced) {
      const liveZone = resolveCanonicalZone(
        location.areaId,
        catalogZones,
        location.areaName,
      );
      if (!liveZone) return null;
      return {
        id: liveZone.id,
        cityId: cityNameToId(liveZone.cityName),
        name: liveZone.areaName,
        lat: liveZone.lat,
        lng: liveZone.lng,
        radiusKm: liveZone.radiusKm,
        deliveryFee: liveZone.deliveryChargePkr,
        estimatedTimeMinutes: liveZone.estimatedMinutes,
      };
    }
    return (
      sampleAreas.find(
        (area) =>
          (location.areaId && area.id === location.areaId) ||
          (location.areaName && area.name.toLowerCase() === location.areaName.toLowerCase()),
      ) ?? null
    );
  }, [location, catalogZones, zonesSynced]);

  // Redirect if no saved location or missing branch for pickup
  if (!location) {
    return <Navigate to="/location" replace />;
  }

  const isPickup = location.orderType === 'pickup';
  if (isPickup && !resolvedBranch) {
    return <Navigate to="/location" replace />;
  }
  if (!isPickup && !location.areaName && !location.cityName) {
    return <Navigate to="/location" replace />;
  }

  // Empty cart friendly state
  if (lines.length === 0) {
    return (
      <div className="max-w-[776px] mx-auto w-full lg:px-2 space-y-8">
        <div className="bg-surface rounded-[20px] border border-border shadow-card p-6 sm:p-10 max-w-xl mx-auto text-center space-y-5">
          <div className="w-16 h-16 rounded-pill bg-primary-soft text-primary flex items-center justify-center mx-auto">
            <ShoppingBag className="w-7 h-7" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-3xl sm:text-4xl text-ink uppercase">
              Your cart is empty
            </h1>
            <p className="text-sm sm:text-base text-body">
              Add items from our menu before proceeding to checkout.
            </p>
          </div>
          <div>
            <Link
              to="/menu"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 text-sm font-bold rounded-pill bg-primary text-on-primary hover:bg-primary-dark transition-colors"
            >
              <span>Browse Menu</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const validateSingleField = (key: FormFieldKey, value?: string): string | undefined => {
    switch (key) {
      case 'fullName': {
        const text = typeof value === 'string' ? value : fullName;
        if (!isRequiredText(text, 2)) {
          return 'Please enter your full name (at least 2 characters).';
        }
        return undefined;
      }
      case 'mobile': {
        const text = typeof value === 'string' ? value : mobile;
        if (!text.trim()) {
          return 'Please enter your Pakistani mobile number.';
        }
        if (!isValidPakistanMobile(text)) {
          return 'Use format 03XX-XXXXXXX or +92 3XX XXXXXXX.';
        }
        return undefined;
      }
      case 'completeAddress': {
        if (isPickup) return undefined;
        const text = typeof value === 'string' ? value : completeAddress;
        if (!isRequiredText(text, 4)) {
          return 'Please enter your house/flat no., street, and block.';
        }
        return undefined;
      }
      case 'paymentMethod': {
        const text = typeof value === 'string' ? value : paymentMethod;
        if (!text.trim()) {
          return 'Please select a payment method.';
        }
        return undefined;
      }
      default:
        return undefined;
    }
  };

  const handleFieldBlur = (key: FormFieldKey) => {
    setTouched((prev) => ({ ...prev, [key]: true }));
    const nextError = validateSingleField(key);
    setErrors((prev) => {
      const copy = { ...prev };
      if (nextError) {
        copy[key] = nextError;
      } else {
        delete copy[key];
      }
      return copy;
    });
  };

  const handleRemoveUnavailable = () => {
    const unavailableIndices: number[] = [];
    lines.forEach((line) => {
      if (!line.available) {
        unavailableIndices.push(line.index);
      }
    });
    for (let i = unavailableIndices.length - 1; i >= 0; i -= 1) {
      removeItem(unavailableIndices[i]);
    }
    if (unavailableIndices.length > 0) {
      showToast('Unavailable item(s) removed from your cart.', 'info');
    }
  };

  const areaEstimatedMinutes =
    matchedArea?.estimatedTimeMinutes ??
    (location.estimatedTimeMinutes > 0 ? location.estimatedTimeMinutes : 45);
  const areaBadgeText = [location.areaName, location.cityName].filter(Boolean).join(', ');

  const selectedPaymentOption = restaurantConfig.paymentMethods.find(
    (method) => method.id === paymentMethod,
  );
  const isMobileValid = Boolean(mobile.trim()) && isValidPakistanMobile(mobile);
  const taxPercentLabel = Math.round(totals.taxRate * 1000) / 10;

  const canPlaceOrder = !submitting && !totals.hasUnavailableItems && !totals.belowMinimumOrder;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;

    if (totals.hasUnavailableItems || totals.belowMinimumOrder) {
      return;
    }

    const keysInOrder: FormFieldKey[] = isPickup
      ? ['fullName', 'mobile', 'paymentMethod']
      : ['fullName', 'mobile', 'completeAddress', 'paymentMethod'];

    const nextErrors: Partial<Record<FormFieldKey, string>> = {};
    const nextTouched: Partial<Record<FormFieldKey, boolean>> = {};
    let firstInvalidKey: FormFieldKey | null = null;

    for (const key of keysInOrder) {
      nextTouched[key] = true;
      const err = validateSingleField(key);
      if (err) {
        nextErrors[key] = err;
        if (!firstInvalidKey) {
          firstInvalidKey = key;
        }
      }
    }

    setTouched((prev) => ({ ...prev, ...nextTouched }));
    setErrors(nextErrors);

    if (firstInvalidKey) {
      setShowSubmitSummary(true);
      const target = fieldRefs.current[firstInvalidKey];
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        window.setTimeout(() => {
          target.focus({ preventScroll: true });
        }, 120);
      }
      return;
    }

    setShowSubmitSummary(false);
    submittingRef.current = true;
    setSubmitting(true);

    try {
      const orderPromise = placeDemoOrder({
        items: lines
          .filter((line) => line.available)
          .map((line) => ({
            productId: line.item.productId,
            productName: line.productName,
            qty: line.item.qty,
            selectedOptions: line.item.selectedOptions,
            specialInstructions: line.item.specialInstructions,
            unitPrice: line.unitPrice,
          })),
        orderType: location.orderType,
        customer: {
          name: fullName.trim(),
          phone: mobile.trim(),
        },
        ...(isPickup
          ? { branch: resolvedBranch ?? undefined }
          : {
              address: {
                zoneId: matchedArea?.id ?? location.areaId,
                fullAddress: completeAddress.trim(),
                areaName: matchedArea?.name ?? location.areaName ?? '',
                ...(location.cityName ? { city: location.cityName } : {}),
                ...(typeof (customerGps?.lat ?? location.lat) === 'number'
                  ? { lat: customerGps?.lat ?? location.lat }
                  : {}),
                ...(typeof (customerGps?.lng ?? location.lng) === 'number'
                  ? { lng: customerGps?.lng ?? location.lng }
                  : {}),
              },
            }),
        notes: '',
        paymentMethod: selectedPaymentOption?.label ?? paymentMethod,
        subtotal: totals.subtotal,
        deliveryFee: totals.deliveryFee,
        ...(totals.taxAmount > 0 ? { taxAmount: totals.taxAmount, taxRate: totals.taxRate } : {}),
        total: totals.grandTotal,
        ...(isPickup ? {} : { estimatedTimeMinutes: areaEstimatedMinutes }),
      });

      const [createdOrder] = await Promise.all([
        orderPromise,
        new Promise<void>((resolve) => {
          window.setTimeout(resolve, 800);
        }),
      ]);

      saveCustomer({
        name: fullName.trim(),
        phone: mobile.trim(),
      });
      clearCart();
      navigate(`/order-confirmed/${createdOrder.id}`, { replace: true });
    } catch (err) {
      const message =
        err instanceof Error && err.message.trim()
          ? err.message
          : 'Could not complete your order. Please try again.';
      showToast(message, 'error');
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const renderTotalsBreakdown = () => (
    <dl className="space-y-2.5 text-sm">
      <div className="flex items-center justify-between gap-4">
        <dt className="inline-flex items-center gap-2 text-body">
          <Receipt className="w-4 h-4 text-muted shrink-0" aria-hidden="true" />
          <span>Subtotal</span>
        </dt>
        <dd className="font-bold text-ink tabular-nums">{formatPKR(totals.subtotal)}</dd>
      </div>

      {totals.taxRate > 0 && totals.taxAmount > 0 && (
        <div className="flex items-center justify-between gap-4">
          <dt className="inline-flex items-center gap-2 text-body">
            <Percent className="w-4 h-4 text-muted shrink-0" aria-hidden="true" />
            <span>Tax ({taxPercentLabel}%)</span>
          </dt>
          <dd className="font-bold text-ink tabular-nums">{formatPKR(totals.taxAmount)}</dd>
        </div>
      )}

      <div className="flex items-center justify-between gap-4">
        <dt className="inline-flex items-center gap-2 text-body">
          {isPickup ? (
            <Store className="w-4 h-4 text-muted shrink-0" aria-hidden="true" />
          ) : (
            <Truck className="w-4 h-4 text-muted shrink-0" aria-hidden="true" />
          )}
          <span>Delivery Fee</span>
        </dt>
        <dd className="font-bold text-ink tabular-nums text-right">
          {isPickup ? 'Pick-up: no delivery fee' : formatPKR(totals.deliveryFee)}
        </dd>
      </div>

      <div className="pt-3 mt-1 border-t border-border flex items-baseline justify-between gap-4">
        <dt className="font-display text-lg sm:text-xl text-ink uppercase tracking-tight">
          Grand Total
        </dt>
        <dd className="font-display text-2xl sm:text-3xl text-primary tabular-nums">
          {formatPKR(totals.grandTotal)}
        </dd>
      </div>
    </dl>
  );

  return (
    <div className="max-w-[760px] mx-auto w-full lg:px-2 pt-2 sm:pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] space-y-5 lg:space-y-6">
      {/* Small Stepper Above Title + Page Title */}
      <div className="space-y-3">
        <nav aria-label="Checkout progress">
          <ol className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <li className="inline-flex items-center gap-1.5 text-success">
              <span className="w-5 h-5 rounded-pill bg-success text-on-primary inline-flex items-center justify-center">
                <Check className="w-3 h-3" aria-hidden="true" />
              </span>
              <span>Cart</span>
            </li>
            <li aria-hidden="true" className="text-muted">
              /
            </li>
            <li
              aria-current="step"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-pill bg-surface border border-primary ring-2 ring-[var(--color-accent,var(--color-warning))] text-ink"
            >
              <span className="w-4 h-4 rounded-pill bg-primary text-on-primary text-[10px] inline-flex items-center justify-center">
                2
              </span>
              <span>Checkout</span>
            </li>
            <li aria-hidden="true" className="text-muted">
              /
            </li>
            <li className="inline-flex items-center gap-1.5 text-muted">
              <span className="w-5 h-5 rounded-pill border border-border bg-surface text-[10px] inline-flex items-center justify-center">
                3
              </span>
              <span>Confirmation</span>
            </li>
          </ol>
        </nav>

        <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl text-ink uppercase tracking-tight">
          Checkout
        </h1>
      </div>

      {/* Unavailable Items Alert */}
      {totals.hasUnavailableItems && (
        <div
          role="alert"
          className="rounded-[20px] border border-danger/40 bg-primary-soft p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3 min-w-0">
            <AlertTriangle className="w-5 h-5 text-danger shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1 text-sm text-danger min-w-0">
              <p className="font-bold">Some items in your cart are temporarily unavailable</p>
              <p className="break-words">
                Remove unavailable items before placing your order:{' '}
                <span className="font-bold">
                  {lines
                    .filter((l) => !l.available)
                    .map((l) => l.productName)
                    .join(', ')}
                </span>
                .
              </p>
            </div>
          </div>

          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Trash2 className="w-4 h-4" aria-hidden="true" />}
            onClick={handleRemoveUnavailable}
            className="shrink-0 self-start sm:self-center"
          >
            Remove unavailable
          </Button>
        </div>
      )}

      {/* Single-Column Checkout Form */}
      <form
        id={formId}
        noValidate
        onSubmit={handleSubmit}
        className="space-y-4 sm:space-y-5 lg:space-y-6"
      >
        {/* Delivery-Type Banner */}
        <div className="bg-surface rounded-[20px] border border-border shadow-card p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <span className="w-10 h-10 rounded-pill bg-primary-soft text-primary flex items-center justify-center shrink-0">
              {isPickup ? (
                <Store className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Truck className="w-5 h-5" aria-hidden="true" />
              )}
            </span>
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium text-ink">This is a</span>
                <span className="inline-flex items-center px-3 py-0.5 rounded-pill bg-primary text-on-primary text-xs font-bold uppercase tracking-wide">
                  {isPickup ? 'Pick-Up Order' : 'Delivery Order'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-body">
                Just a last step, please enter your details.
              </p>
            </div>
          </div>

          <Link
            to="/location"
            className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-pill border border-border bg-cream hover:bg-primary-soft hover:border-primary text-xs sm:text-sm font-bold text-ink hover:text-primary transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            Change
          </Link>
        </div>

        {/* Section 1: Your Details */}
        <section
          aria-labelledby="checkout-details-heading"
          className="bg-surface rounded-[20px] border border-border shadow-card p-4 sm:p-6 lg:p-7 space-y-4 sm:space-y-5"
        >
          <div className="flex items-center gap-3">
            <span
              className="w-8 h-8 rounded-pill flex items-center justify-center text-sm font-bold text-ink shrink-0"
              style={{ backgroundColor: 'var(--color-accent, var(--color-warning))' }}
            >
              1
            </span>
            <h2
              id="checkout-details-heading"
              className="font-display text-xl sm:text-2xl lg:text-[26px] text-ink tracking-tight"
            >
              Your details
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 lg:gap-5">
            {/* Full Name */}
            <div className="min-w-0">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label htmlFor="checkout-full-name" className="text-sm font-medium text-ink">
                  Full name
                </label>
                <span className="px-2 py-0.5 rounded-pill bg-primary-soft text-primary text-[11px] font-bold">
                  Required
                </span>
              </div>
              <input
                id="checkout-full-name"
                ref={(el) => {
                  fieldRefs.current.fullName = el;
                }}
                type="text"
                autoComplete="name"
                required
                value={fullName}
                onChange={(e) => {
                  const nextVal = e.target.value;
                  setFullName(nextVal);
                  if (touched.fullName) {
                    const err = validateSingleField('fullName', nextVal);
                    setErrors((prev) => {
                      const copy = { ...prev };
                      if (err) copy.fullName = err;
                      else delete copy.fullName;
                      return copy;
                    });
                  }
                }}
                onBlur={() => handleFieldBlur('fullName')}
                placeholder="Enter your full name"
                aria-invalid={errors.fullName ? true : undefined}
                aria-describedby={errors.fullName ? 'checkout-full-name-error' : undefined}
                className={`scroll-mt-28 w-full h-12 min-h-[48px] bg-surface text-body placeholder:text-muted text-base rounded-input border px-3.5 transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-primary/25 ${
                  errors.fullName
                    ? 'border-danger focus:border-danger'
                    : 'border-border focus:border-primary'
                }`}
              />
              <FieldErrorMessage id="checkout-full-name-error" message={errors.fullName} />
            </div>

            {/* Mobile Number */}
            <div className="min-w-0">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label htmlFor="checkout-mobile" className="text-sm font-medium text-ink">
                  Mobile number
                </label>
                <span className="px-2 py-0.5 rounded-pill bg-primary-soft text-primary text-[11px] font-bold">
                  Required
                </span>
              </div>
              <div className="relative flex items-center">
                <input
                  id="checkout-mobile"
                  ref={(el) => {
                    fieldRefs.current.mobile = el;
                  }}
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  required
                  value={mobile}
                  onChange={(e) => {
                    const formatted = formatPakistanMobile(e.target.value);
                    setMobile(formatted);
                    if (touched.mobile) {
                      const err = validateSingleField('mobile', formatted);
                      setErrors((prev) => {
                        const copy = { ...prev };
                        if (err) copy.mobile = err;
                        else delete copy.mobile;
                        return copy;
                      });
                    }
                  }}
                  onBlur={() => handleFieldBlur('mobile')}
                  placeholder="03XX-XXXXXXX"
                  aria-invalid={errors.mobile ? true : undefined}
                  aria-describedby={errors.mobile ? 'checkout-mobile-error' : undefined}
                  className={`scroll-mt-28 w-full h-12 min-h-[48px] bg-surface text-body placeholder:text-muted text-base rounded-input border pl-3.5 pr-10 transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-primary/25 ${
                    errors.mobile
                      ? 'border-danger focus:border-danger'
                      : 'border-border focus:border-primary'
                  }`}
                />
                {isMobileValid && (
                  <CheckCircle2
                    className="w-5 h-5 text-success absolute right-3 pointer-events-none"
                    aria-hidden="true"
                  />
                )}
              </div>
              <FieldErrorMessage id="checkout-mobile-error" message={errors.mobile} />
            </div>
          </div>
        </section>

        {/* Section 2: Delivery Address (hidden for Pick-Up; shows Pick-Up branch card instead) */}
        <section
          aria-labelledby="checkout-fulfillment-heading"
          className="bg-surface rounded-[20px] border border-border shadow-card p-4 sm:p-6 lg:p-7 space-y-4 sm:space-y-5"
        >
          <div className="flex items-center gap-3">
            <span
              className="w-8 h-8 rounded-pill flex items-center justify-center text-sm font-bold text-ink shrink-0"
              style={{ backgroundColor: 'var(--color-accent, var(--color-warning))' }}
            >
              2
            </span>
            <h2
              id="checkout-fulfillment-heading"
              className="font-display text-xl sm:text-2xl lg:text-[26px] text-ink tracking-tight"
            >
              {isPickup ? 'Pick-up outlet' : 'Delivery address'}
            </h2>
          </div>

          {!isPickup ? (
            <div className="min-w-0">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="checkout-complete-address"
                  className="text-sm font-medium text-ink"
                >
                  Complete address
                </label>
                <span className="px-2 py-0.5 rounded-pill bg-primary-soft text-primary text-[11px] font-bold">
                  Required
                </span>
              </div>

              <div
                className={`w-full min-h-[48px] bg-surface rounded-input border flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 px-3.5 py-1.5 transition-colors duration-150 focus-within:ring-2 focus-within:ring-primary/25 ${
                  errors.completeAddress
                    ? 'border-danger focus-within:border-danger'
                    : 'border-border focus-within:border-primary'
                }`}
              >
                <input
                  id="checkout-complete-address"
                  ref={(el) => {
                    fieldRefs.current.completeAddress = el;
                  }}
                  type="text"
                  autoComplete="street-address"
                  required
                  value={completeAddress}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setCompleteAddress(nextVal);
                    if (touched.completeAddress) {
                      const err = validateSingleField('completeAddress', nextVal);
                      setErrors((prev) => {
                        const copy = { ...prev };
                        if (err) copy.completeAddress = err;
                        else delete copy.completeAddress;
                        return copy;
                      });
                    }
                  }}
                  onBlur={() => handleFieldBlur('completeAddress')}
                  placeholder="House / flat no., street, block"
                  aria-invalid={errors.completeAddress ? true : undefined}
                  aria-describedby={
                    errors.completeAddress ? 'checkout-complete-address-error' : undefined
                  }
                  className="scroll-mt-28 flex-1 min-w-0 w-full sm:w-auto min-h-[36px] bg-transparent text-body placeholder:text-muted text-base py-1 focus:outline-none"
                />

                {areaBadgeText && (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-pill bg-cream border border-border text-xs font-medium text-ink max-w-full min-w-0 shrink-0">
                    <MapPin className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                    <span className="truncate max-w-[170px] sm:max-w-[220px]">
                      {areaBadgeText}
                    </span>
                    <Link
                      to="/location"
                      className="ml-1 inline-flex items-center min-h-[28px] font-bold text-primary hover:underline shrink-0"
                    >
                      Change
                    </Link>
                  </div>
                )}
              </div>
              <FieldErrorMessage
                id="checkout-complete-address-error"
                message={errors.completeAddress}
              />

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-input bg-cream/70 border border-border px-3 py-2 text-xs">
                <div className="flex items-center gap-2 text-body min-w-0">
                  <MapPin className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {gpsStatus === 'captured' && customerGps
                      ? `GPS pin saved (${customerGps.lat.toFixed(4)}, ${customerGps.lng.toFixed(4)})`
                      : gpsStatus === 'denied'
                        ? 'Location permission denied — delivery uses your typed address.'
                        : gpsStatus === 'unavailable'
                          ? 'GPS unavailable on this device — delivery uses your typed address.'
                          : 'Optional: share your exact GPS pin for faster rider navigation.'}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={gpsStatus === 'loading'}
                  onClick={() => {
                    if (!('geolocation' in navigator)) {
                      setGpsStatus('unavailable');
                      return;
                    }
                    setGpsStatus('loading');
                    navigator.geolocation.getCurrentPosition(
                      (pos) => {
                        setCustomerGps({
                          lat: pos.coords.latitude,
                          lng: pos.coords.longitude,
                        });
                        setGpsStatus('captured');
                        showToast('GPS delivery pin captured.', 'success');
                      },
                      (err) => {
                        setGpsStatus(err.code === err.PERMISSION_DENIED ? 'denied' : 'unavailable');
                      },
                      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
                    );
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-pill border border-border bg-surface hover:border-primary text-[11px] font-bold text-primary shrink-0 cursor-pointer disabled:opacity-60"
                >
                  {gpsStatus === 'loading' ? 'Locating...' : gpsStatus === 'captured' ? 'Update Pin' : 'Use Current GPS'}
                </button>
              </div>
            </div>
          ) : (
            resolvedBranch && (
              <div className="rounded-input border border-border bg-cream p-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <p className="text-base font-bold text-ink break-words">
                      {resolvedBranch.name}
                    </p>
                    <p className="text-sm text-body break-words">
                      {cleanDisplayValue(resolvedBranch.address)}
                    </p>
                  </div>

                  <Link
                    to="/location"
                    className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-pill border border-border bg-surface hover:bg-primary-soft hover:border-primary text-xs sm:text-sm font-bold text-ink hover:text-primary transition-colors self-start sm:self-center shrink-0"
                  >
                    Change
                  </Link>
                </div>
              </div>
            )
          )}
        </section>

        {/* Section 3: Payment Method (One compact row of 3 equal cards on all screen sizes) */}
        <section
          aria-labelledby="checkout-payment-heading"
          className="bg-surface rounded-[20px] border border-border shadow-card p-4 sm:p-6 lg:p-7 space-y-4"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span
                className="w-8 h-8 rounded-pill flex items-center justify-center text-sm font-bold text-ink shrink-0"
                style={{ backgroundColor: 'var(--color-accent, var(--color-warning))' }}
              >
                3
              </span>
              <h2
                id="checkout-payment-heading"
                className="font-display text-xl sm:text-2xl lg:text-[26px] text-ink tracking-tight"
              >
                Payment method
              </h2>
            </div>
            <span className="px-2 py-0.5 rounded-pill bg-primary-soft text-primary text-[11px] font-bold">
              Required
            </span>
          </div>

          <div
            role="radiogroup"
            aria-labelledby="checkout-payment-heading"
            aria-invalid={errors.paymentMethod ? true : undefined}
            aria-describedby={errors.paymentMethod ? 'checkout-payment-error' : undefined}
            className="grid grid-cols-3 gap-2 sm:gap-3"
          >
            {restaurantConfig.paymentMethods.map((method, idx) => {
              const isSelected = paymentMethod === method.id;
              return (
                <label
                  key={method.id}
                  className={`scroll-mt-28 flex flex-col items-center justify-center text-center min-w-0 min-h-[96px] sm:min-h-[108px] px-1.5 py-2.5 sm:px-3 sm:py-3.5 rounded-[14px] cursor-pointer transition-colors duration-150 focus-within:ring-2 focus-within:ring-primary/35 ${
                    isSelected
                      ? 'border-[1.5px] border-primary bg-primary-soft/65'
                      : 'border border-border bg-surface hover:border-primary/45 hover:bg-cream/50'
                  }`}
                >
                  <input
                    ref={
                      idx === 0
                        ? (el) => {
                            fieldRefs.current.paymentMethod = el;
                          }
                        : undefined
                    }
                    type="radio"
                    name="paymentMethod"
                    value={method.id}
                    checked={isSelected}
                    onChange={() => {
                      setPaymentMethod(method.id);
                      setErrors((prev) => {
                        const copy = { ...prev };
                        delete copy.paymentMethod;
                        return copy;
                      });
                    }}
                    className="sr-only"
                  />

                  <span
                    className={`w-7 h-7 sm:w-9 sm:h-9 rounded-full flex items-center justify-center shrink-0 mb-1.5 transition-colors duration-150 ${
                      isSelected
                        ? 'bg-primary text-on-primary'
                        : 'bg-cream text-ink border border-border'
                    }`}
                  >
                    <PaymentOptionIcon method={method} />
                  </span>

                  <span className="font-bold text-[11px] sm:text-[13px] text-ink leading-tight break-words w-full">
                    {method.label}
                  </span>
                  <span className="mt-0.5 text-[10px] sm:text-[11px] text-muted leading-tight break-words w-full">
                    {getPaymentShortDescription(method)}
                  </span>
                </label>
              );
            })}
          </div>

          <FieldErrorMessage id="checkout-payment-error" message={errors.paymentMethod} />
        </section>

        {/* Section 4: Your Order (Single-column bottom section: stacked on mobile, 2 columns on tablet/desktop) */}
        <section
          aria-labelledby="checkout-order-summary-heading"
          className="bg-surface rounded-[20px] border border-border shadow-card p-4 sm:p-6 lg:p-7 space-y-5"
        >
          <div className="flex items-center justify-between gap-3">
            <h2
              id="checkout-order-summary-heading"
              className="font-display text-xl sm:text-2xl lg:text-[26px] text-ink tracking-tight"
            >
              Your order
            </h2>
            <Link
              to="/cart"
              className="inline-flex items-center min-h-[44px] px-2 text-sm font-bold text-primary hover:underline shrink-0"
            >
              Edit cart
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] gap-5 sm:gap-6 items-start">
            <div className="min-w-0">
              <ul className="divide-y divide-border">
                {lines.map((line) => (
                  <SummaryItemRow key={line.lineKey} line={line} />
                ))}
              </ul>
            </div>

            <div className="min-w-0 pt-4 sm:pt-0 border-t sm:border-t-0 sm:border-l border-border sm:pl-6">
              {renderTotalsBreakdown()}
            </div>
          </div>

          {totals.belowMinimumOrder && totals.minimumOrder !== null && (
            <div
              role="alert"
              className="rounded-input border border-warning/40 bg-warning/15 p-3.5 text-xs font-medium text-ink"
            >
              Minimum order is {formatPKR(totals.minimumOrder)}. Add{' '}
              {formatPKR(totals.minimumShortfall)} more to place your order.
            </div>
          )}

          {showSubmitSummary && Object.keys(errors).length > 0 && (
            <p
              role="alert"
              className="flex items-center gap-1.5 text-xs font-bold text-danger"
            >
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Please fix the highlighted fields above</span>
            </p>
          )}

          <div className="pt-2 space-y-2.5">
            <Button
              type="submit"
              size="lg"
              fullWidth
              loading={submitting}
              disabled={!canPlaceOrder}
              leftIcon={<ShoppingBag className="w-5 h-5" aria-hidden="true" />}
              className="h-12 min-h-[48px]"
            >
              Place Order
            </Button>

            <div className="text-center">
              <Link
                to="/menu"
                className="inline-flex items-center justify-center min-h-[44px] px-3 text-sm font-bold text-primary hover:underline"
              >
                Continue to add more items
              </Link>
            </div>

            <p className="text-xs text-muted text-center leading-relaxed break-words">
              By placing your order you agree to our{' '}
              <Link
                to="/terms"
                className="font-semibold text-ink underline underline-offset-2 hover:text-primary"
              >
                Terms
              </Link>{' '}
              and{' '}
              <Link
                to="/cancellation-policy"
                className="font-semibold text-ink underline underline-offset-2 hover:text-primary"
              >
                Refund Policy
              </Link>
              .
            </p>
          </div>
        </section>
      </form>
    </div>
  );
}
