import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CupSoda,
  Flame,
  MapPin,
  MessageSquarePlus,
  Minus,
  Pizza,
  Plus,
  ShoppingBag,
  StickyNote,
  Store,
  Tag,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCatalog } from '../../context/CatalogContext';
import { useCart, useLocationState, useToast } from '../../hooks';
import type { Product } from '../../types';
import {
  computeCartTotals,
  resolveCartLines,
  type ResolvedOptionSelection,
} from '../../utils/cartTotals';
import { OptimizedImage } from '../ui';
import { formatPKR } from '../../utils/formatPKR';

const KITCHEN_NOTE_STORAGE_KEY = 'shag_kitchen_instructions_v1';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

function getFocusableElements(container: HTMLElement | null): HTMLElement[] {
  if (!container) return [];
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => el.offsetParent !== null || el === document.activeElement,
  );
}

function cleanLabelText(text: string | undefined | null): string {
  if (!text) return '';
  return text
    .replace(/\((?:to be confirmed|sample option|sample|demo|placeholder)\)/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function formatCleanVariantText(details: ResolvedOptionSelection[]): string {
  if (!details.length) return '';
  const parts: string[] = [];

  for (const group of details) {
    const isSampleGroup = /\(sample/i.test(group.groupName);
    const cleanedGroup = cleanLabelText(group.groupName);
    const cleanedOptions = group.optionNames
      .map((name) => cleanLabelText(name))
      .filter(Boolean);

    if (cleanedOptions.length === 0) continue;

    if (isSampleGroup || !cleanedGroup) {
      parts.push(cleanedOptions.join(', '));
    } else {
      parts.push(`${cleanedGroup}: ${cleanedOptions.join(', ')}`);
    }
  }

  return parts.join(' · ');
}

function safeReadTextStorage(key: string): string {
  try {
    return localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

function safeWriteTextStorage(key: string, value: string): void {
  try {
    if (value.trim()) {
      localStorage.setItem(key, value);
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // Storage unavailable — keep in-memory state cleanly
  }
}

function CategoryMiniIcon({ categorySlug }: { categorySlug: string }) {
  if (categorySlug === 'drinks') {
    return <CupSoda className="w-6 h-6 text-[#D9232D]" aria-hidden="true" />;
  }
  if (categorySlug.includes('pizza')) {
    return <Pizza className="w-6 h-6 text-[#D9232D]" aria-hidden="true" />;
  }
  if (categorySlug.includes('bbq')) {
    return <Flame className="w-6 h-6 text-[#D9232D]" aria-hidden="true" />;
  }
  return <Utensils className="w-6 h-6 text-[#D9232D]" aria-hidden="true" />;
}

function CartItemThumb({
  imageUrl,
  productName,
  categorySlug,
}: {
  imageUrl?: string;
  productName: string;
  categorySlug: string;
}) {
  const [failed, setFailed] = useState(false);

  if (imageUrl && !failed) {
    return (
      <OptimizedImage
        src={imageUrl}
        alt={productName}
        sizes="72px"
        placeholderStyle="cream-blur"
        onError={() => setFailed(true)}
        className="w-full h-full"
        imgClassName="w-full h-full object-cover object-center"
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className="w-full h-full flex flex-col items-center justify-center gap-1 p-1.5 bg-gradient-to-br from-[#FFF6EE] to-[#FCE4DA]"
    >
      <CategoryMiniIcon categorySlug={categorySlug} />
      <span className="font-display text-[10px] leading-none tracking-tight text-[#1A1A1A]/75 uppercase">
        Sha G
      </span>
    </div>
  );
}

function CarouselThumb({ product }: { product: Product }) {
  const [failed, setFailed] = useState(false);

  if (product.imageUrl && !failed) {
    return (
      <OptimizedImage
        src={product.imageUrl}
        alt={product.name}
        sizes="140px"
        placeholderStyle="cream-blur"
        onError={() => setFailed(true)}
        className="w-full h-full"
        imgClassName="w-full h-full object-cover object-center transition-transform duration-200 group-hover:scale-105"
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className="w-full h-full flex flex-col items-center justify-center gap-1 px-2 text-center bg-gradient-to-br from-[#FFF6EE] to-[#FCE4DA]"
    >
      <CategoryMiniIcon categorySlug={product.categorySlug} />
      <span className="text-[10px] font-bold uppercase tracking-wide text-[#78716C] line-clamp-1">
        {product.categorySlug.replace(/-/g, ' ')}
      </span>
    </div>
  );
}

export function CartDrawer() {
  const navigate = useNavigate();
  const { location } = useLocationState();
  const { products: catalogProducts } = useCatalog();
  const { showToast } = useToast();
  const {
    items,
    itemCount,
    isDrawerOpen,
    highlightedLineKey,
    closeDrawer,
    addItem,
    updateQty,
    removeItem,
    restoreItem,
  } = useCart();

  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const exitTimerRef = useRef<number | null>(null);
  const qtyBumpTimerRef = useRef<number | null>(null);
  const previousOpenRef = useRef(false);

  const [exitingLineKey, setExitingLineKey] = useState<string | null>(null);
  const [bumpedLineKey, setBumpedLineKey] = useState<string | null>(null);

  // Per-item collapsible note state
  const [editingNoteKey, setEditingNoteKey] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  // Kitchen instructions collapsible state
  const [kitchenNoteOpen, setKitchenNoteOpen] = useState(false);
  const [kitchenNote, setKitchenNote] = useState<string>(() =>
    safeReadTextStorage(KITCHEN_NOTE_STORAGE_KEY),
  );

  // Promo code collapsible state (collapsed by default)
  const [promoOpen, setPromoOpen] = useState(false);
  const [promoInput, setPromoInput] = useState('');
  const [promoMessage, setPromoMessage] = useState<string | null>(null);

  const lines = useMemo(
    () => resolveCartLines(items, catalogProducts),
    [items, catalogProducts],
  );
  const totals = useMemo(() => computeCartTotals(lines, location), [lines, location]);

  // Reset transient collapsible forms cleanly when drawer opens
  useEffect(() => {
    if (isDrawerOpen && !previousOpenRef.current) {
      setEditingNoteKey(null);
      setNoteDraft('');
      setPromoMessage(null);
    }
    previousOpenRef.current = isDrawerOpen;
  }, [isDrawerOpen]);

  useEffect(() => {
    return () => {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
      if (qtyBumpTimerRef.current !== null) {
        window.clearTimeout(qtyBumpTimerRef.current);
      }
    };
  }, []);

  const returnFocusToCartTrigger = useCallback(() => {
    window.requestAnimationFrame(() => {
      const trigger = document.querySelector<HTMLElement>('[data-cart-trigger="true"]');
      trigger?.focus();
    });
  }, []);

  const handleCloseWithFocusReturn = useCallback(() => {
    closeDrawer();
    returnFocusToCartTrigger();
  }, [closeDrawer, returnFocusToCartTrigger]);

  // Body scroll lock, initial focus, Escape handler, and strict Tab focus trap
  useEffect(() => {
    if (!isDrawerOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleCloseWithFocusReturn();
        return;
      }

      if (e.key === 'Tab') {
        const focusables = getFocusableElements(panelRef.current);
        if (focusables.length === 0) {
          e.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const activeEl = document.activeElement as HTMLElement | null;

        if (e.shiftKey) {
          if (!activeEl || activeEl === first || !panelRef.current?.contains(activeEl)) {
            e.preventDefault();
            last.focus();
          }
        } else if (!activeEl || activeEl === last || !panelRef.current?.contains(activeEl)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(focusTimer);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isDrawerOpen, handleCloseWithFocusReturn]);

  const triggerQtyBump = useCallback((lineKey: string) => {
    if (qtyBumpTimerRef.current !== null) {
      window.clearTimeout(qtyBumpTimerRef.current);
    }
    setBumpedLineKey(lineKey);
    qtyBumpTimerRef.current = window.setTimeout(() => {
      setBumpedLineKey(null);
      qtyBumpTimerRef.current = null;
    }, 260);
  }, []);

  const handleRemoveWithUndo = useCallback(
    (index: number, name: string, lineKey: string) => {
      const executeRemove = () => {
        setExitingLineKey(null);
        const removed = removeItem(index);
        if (!removed) return;
        showToast(`${name} removed from cart`, 'info', {
          actionLabel: 'Undo',
          onAction: () => restoreItem(removed, index),
        });
      };

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (prefersReducedMotion || exitingLineKey !== null) {
        if (exitTimerRef.current !== null) {
          window.clearTimeout(exitTimerRef.current);
          exitTimerRef.current = null;
        }
        executeRemove();
        return;
      }

      setExitingLineKey(lineKey);
      exitTimerRef.current = window.setTimeout(() => {
        exitTimerRef.current = null;
        executeRemove();
      }, 160);
    },
    [exitingLineKey, removeItem, restoreItem, showToast],
  );

  const handleOpenItemNote = (lineKey: string, existingNote: string) => {
    if (editingNoteKey === lineKey) {
      setEditingNoteKey(null);
      setNoteDraft('');
      return;
    }
    setEditingNoteKey(lineKey);
    setNoteDraft(existingNote);
  };

  const handleSaveItemNote = (index: number) => {
    const targetItem = items[index];
    if (!targetItem) {
      setEditingNoteKey(null);
      return;
    }
    const trimmed = noteDraft.trim();
    if (trimmed !== targetItem.specialInstructions.trim()) {
      const removed = removeItem(index);
      if (removed) {
        restoreItem({ ...removed, specialInstructions: trimmed }, index);
      }
      showToast(trimmed ? 'Item note saved' : 'Item note cleared', 'info');
    }
    setEditingNoteKey(null);
    setNoteDraft('');
  };

  // Smart recommendations: complement what is in cart (fries, sides, drinks) + trending/popular items, excluding anything already in cart
  const popularSuggestions = useMemo(() => {
    const inCartIds = new Set(items.map((entry) => entry.productId));
    const inCartCategories = new Set(lines.map((line) => line.product.categorySlug));

    const availablePool = catalogProducts.filter(
      (product) => product.available && !inCartIds.has(product.id),
    );

    const needsSides =
      lines.length > 0 &&
      !inCartCategories.has('fries') &&
      !inCartCategories.has('sides-and-extras');
    const needsDrinks = lines.length > 0 && !inCartCategories.has('drinks');

    const scoreProduct = (product: Product): number => {
      let score = 0;
      if (product.imageUrl) score += 20;
      if (product.badge === 'best-seller') score += 15;
      else if (product.badge === 'popular') score += 12;
      else if (product.badge === 'new') score += 8;

      if (needsSides && (product.categorySlug === 'sides-and-extras' || product.categorySlug === 'fries')) {
        score += 25;
      }
      if (needsDrinks && product.categorySlug === 'drinks') {
        score += 18;
      }
      if (
        lines.length === 0 &&
        (product.categorySlug === 'round-burgers' ||
          product.categorySlug === 'regular-pizza' ||
          product.categorySlug === 'sides-and-extras')
      ) {
        score += 14;
      }
      return score;
    };

    return [...availablePool]
      .sort((a, b) => scoreProduct(b) - scoreProduct(a))
      .slice(0, 8);
  }, [items, lines, catalogProducts]);

  const handleCarouselScroll = (direction: 'left' | 'right') => {
    const el = carouselRef.current;
    if (!el) return;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({
      left: direction === 'left' ? -200 : 200,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  const handleSuggestionAdd = (product: Product) => {
    const hasRequiredOptions = Boolean(product.optionGroups?.some((g) => g.required));
    if (hasRequiredOptions) {
      closeDrawer();
      navigate(`/product/${product.id}`);
      return;
    }

    addItem({
      productId: product.id,
      qty: 1,
      selectedOptions: {},
      specialInstructions: '',
      unitPrice: product.discountPrice ?? product.basePrice,
    });
    showToast(`${product.name} added to cart`, 'success');
  };

  const handleKitchenNoteChange = (value: string) => {
    setKitchenNote(value);
    safeWriteTextStorage(KITCHEN_NOTE_STORAGE_KEY, value);
  };

  const handlePromoSubmit = (e: FormEvent) => {
    e.preventDefault();
    const code = promoInput.trim().toUpperCase();
    if (!code) {
      setPromoMessage('Enter a promo code to apply.');
      return;
    }
    setPromoMessage(`Code "${code}" is not active right now.`);
  };

  const isPickup = location?.orderType === 'pickup';
  const isDelivery = location?.orderType === 'delivery';

  const cleanBranchName = cleanLabelText(location?.branchName);
  const cleanAreaName = cleanLabelText(location?.areaName);
  const cleanAddressLabel = cleanLabelText(location?.addressLabel);

  const locationSummaryText = location
    ? isPickup
      ? `Pick-up at ${cleanBranchName || cleanAreaName || 'selected branch'}`
      : `Delivery to ${cleanAreaName || cleanAddressLabel || 'selected area'}, ${location.cityName}`
    : 'Select delivery area or pick-up branch';

  const canCheckout =
    totals.activeItemCount > 0 &&
    !totals.hasUnavailableItems &&
    !totals.belowMinimumOrder;

  const handleCheckout = () => {
    if (!canCheckout) return;
    closeDrawer();
    navigate('/checkout');
  };

  const minimumOrderTarget =
    typeof totals.minimumOrder === 'number' && totals.minimumOrder > 0
      ? totals.minimumOrder
      : null;

  const minimumOrderProgress = minimumOrderTarget
    ? Math.min(100, Math.round((totals.subtotal / minimumOrderTarget) * 100))
    : 0;

  if (!isDrawerOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end items-stretch"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-drawer-title"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#1A1A1A]/55 backdrop-blur-[2px] [animation:drawer-backdrop-fade_200ms_var(--ease-out)]"
        onClick={handleCloseWithFocusReturn}
        aria-hidden="true"
      />

      {/* Panel: full-width on mobile, ~420px right-side sheet on desktop */}
      <div
        ref={panelRef}
        className="relative z-10 w-full sm:w-[420px] sm:max-w-[420px] h-full bg-[#FFF6EE] border-l border-[#F2D9C9] shadow-[0_12px_36px_rgba(26,26,26,0.24)] flex flex-col overflow-hidden rounded-none sm:rounded-l-[24px] [animation:drawer-slide-right_240ms_var(--ease-out)]"
      >
        {/* a) Fixed Red Header Bar */}
        <div className="bg-[#D9232D] text-[#FFFFFF] px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 shrink-0 shadow-[0_2px_10px_rgba(217,35,45,0.22)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-[10px] bg-[#FFFFFF]/15 flex items-center justify-center shrink-0">
              <ShoppingBag className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="flex items-center gap-2 min-w-0">
              <h2
                id="cart-drawer-title"
                className="font-display text-2xl text-[#FFFFFF] tracking-tight uppercase leading-none"
              >
                Your Cart
              </h2>
              <span className="inline-flex items-center justify-center min-w-6 h-6 px-2 rounded-full bg-[#FFFFFF] text-[#D9232D] text-xs font-bold tabular-nums">
                {itemCount}
              </span>
            </div>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={handleCloseWithFocusReturn}
            aria-label="Close cart drawer"
            className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-full bg-[#FFFFFF]/15 hover:bg-[#FFFFFF]/25 text-[#FFFFFF] inline-flex items-center justify-center transition-colors duration-150 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFFFFF]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Middle Content */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
          {/* b) Pickup / Delivery Strip */}
          <div className="flex items-center justify-between gap-3 bg-[#FFFFFF] border border-[#F2D9C9] rounded-[16px] px-3.5 py-2.5 shadow-[0_2px_10px_rgba(26,26,26,0.04)]">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-full bg-[#D9232D]/10 text-[#D9232D] inline-flex items-center justify-center shrink-0">
                {isPickup ? (
                  <Store className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <MapPin className="w-4 h-4" aria-hidden="true" />
                )}
              </span>
              <span className="text-xs sm:text-[13px] font-medium text-[#1A1A1A] leading-snug line-clamp-2 break-words">
                {locationSummaryText}
              </span>
            </div>

            <Link
              to="/location"
              onClick={closeDrawer}
              className="min-h-[40px] px-2.5 rounded-full inline-flex items-center text-xs font-bold text-[#D9232D] hover:bg-[#D9232D]/10 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9232D]"
            >
              Change
            </Link>
          </div>

          {lines.length === 0 ? (
            /* 4. Friendly Empty State */
            <div className="bg-[#FFFFFF] border border-[#F2D9C9] rounded-[20px] px-6 py-8 text-center space-y-4 shadow-[0_2px_12px_rgba(26,26,26,0.04)]">
              <div className="relative w-20 h-20 rounded-full bg-[#FFF6EE] border border-[#F2D9C9] text-[#D9232D] flex items-center justify-center mx-auto">
                <ShoppingBag className="w-8 h-8" aria-hidden="true" />
                <span className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[#D9232D] text-[#FFFFFF] flex items-center justify-center shadow-sm">
                  <Utensils className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display text-2xl text-[#1A1A1A] uppercase">
                  Your cart is empty
                </h3>
                <p className="text-sm text-[#44403C] max-w-[26ch] mx-auto">
                  Looks hungry in here! Add burgers, pizzas, or hot deals to start your order.
                </p>
              </div>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => {
                    closeDrawer();
                    navigate('/menu');
                  }}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-full bg-[#D9232D] hover:bg-[#B1161F] text-[#FFFFFF] text-sm font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9232D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFFFFF]"
                >
                  <span>Browse Menu</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Unavailable items alert */}
              {totals.hasUnavailableItems && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-[14px] border border-[#D9232D]/30 bg-[#D9232D]/5 px-3.5 py-3 text-xs font-medium text-[#B42318]"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    One or more items are temporarily unavailable. Remove them before checkout.
                  </span>
                </div>
              )}

              {/* c) Cart Item Cards */}
              <ul className="space-y-3">
                {lines.map((line) => {
                  const isHighlighted = highlightedLineKey === line.lineKey;
                  const isExiting = exitingLineKey === line.lineKey;
                  const isBumped = bumpedLineKey === line.lineKey;
                  const isNoteOpen = editingNoteKey === line.lineKey;
                  const variantSummary = formatCleanVariantText(line.selectedOptionDetails);
                  const savedNote = line.item.specialInstructions.trim();

                  return (
                    <li
                      key={line.lineKey}
                      className={`rounded-[16px] border bg-[#FFFFFF] p-3.5 shadow-[0_2px_10px_rgba(26,26,26,0.04)] transition-all duration-200 ease-out ${
                        !line.available ? 'opacity-65 bg-[#FFF6EE]' : ''
                      } ${
                        isExiting
                          ? 'opacity-0 -translate-x-3 scale-[0.98]'
                          : '[animation:cart-row-enter_200ms_var(--ease-out)]'
                      } ${
                        isHighlighted
                          ? '[animation:cart-row-highlight_1.2s_var(--ease-out)] border-[#D9232D]'
                          : 'border-[#F2D9C9]'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <Link
                          to={`/product/${line.item.productId}`}
                          onClick={closeDrawer}
                          aria-label={`View ${line.productName}`}
                          className="w-[72px] h-[72px] rounded-[12px] overflow-hidden border border-[#F2D9C9] shrink-0 block bg-[#FFF6EE]"
                        >
                          <CartItemThumb
                            imageUrl={line.imageUrl}
                            productName={line.productName}
                            categorySlug={line.product.categorySlug}
                          />
                        </Link>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <Link
                              to={`/product/${line.item.productId}`}
                              onClick={closeDrawer}
                              className="font-display text-[17px] text-[#1A1A1A] uppercase hover:text-[#D9232D] transition-colors leading-tight line-clamp-2"
                            >
                              {line.productName}
                            </Link>
                            <span
                              key={`price-${line.lineKey}-${line.item.qty}`}
                              className={`font-bold text-[15px] text-[#D9232D] tabular-nums whitespace-nowrap shrink-0 ${
                                isBumped ? '[animation:cart-qty-bump_220ms_var(--ease-out)]' : ''
                              }`}
                            >
                              {line.available ? formatPKR(line.lineTotal) : 'Unavailable'}
                            </span>
                          </div>

                          {variantSummary && (
                            <p className="text-xs text-[#78716C] leading-snug mt-0.5 break-words">
                              {variantSummary}
                            </p>
                          )}

                          {savedNote && !isNoteOpen && (
                            <p className="mt-1.5 text-xs text-[#44403C] bg-[#FFF6EE] border border-[#F2D9C9] rounded-[8px] px-2.5 py-1 break-words">
                              <span className="font-semibold text-[#1A1A1A]">Note:</span> {savedNote}
                            </p>
                          )}

                          {!line.available ? (
                            <div className="flex items-center justify-between gap-2 pt-2">
                              <span className="text-xs font-bold text-[#B42318]">
                                Temporarily unavailable
                              </span>
                              <button
                                type="button"
                                aria-label={`Remove ${line.productName}`}
                                onClick={() =>
                                  handleRemoveWithUndo(
                                    line.index,
                                    line.productName,
                                    line.lineKey,
                                  )
                                }
                                className="min-h-[38px] px-3 rounded-full border border-[#D9232D]/35 bg-[#FFFFFF] text-xs font-bold text-[#D9232D] hover:bg-[#D9232D]/5 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Remove</span>
                              </button>
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5">
                              {/* Quantity Stepper */}
                              <div className="inline-flex items-center border border-[#F2D9C9] rounded-full bg-[#FFF6EE]">
                                <button
                                  type="button"
                                  aria-label={
                                    line.item.qty <= 1
                                      ? `Remove ${line.productName}`
                                      : `Decrease quantity of ${line.productName}`
                                  }
                                  onClick={() => {
                                    if (line.item.qty <= 1) {
                                      handleRemoveWithUndo(
                                        line.index,
                                        line.productName,
                                        line.lineKey,
                                      );
                                    } else {
                                      updateQty(line.index, line.item.qty - 1);
                                      triggerQtyBump(line.lineKey);
                                    }
                                  }}
                                  className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-l-full text-[#1A1A1A] hover:text-[#D9232D] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9232D]"
                                >
                                  {line.item.qty <= 1 ? (
                                    <Trash2 className="w-4 h-4 text-[#D9232D]" aria-hidden="true" />
                                  ) : (
                                    <Minus className="w-4 h-4" aria-hidden="true" />
                                  )}
                                </button>
                                <span
                                  key={`qty-${line.lineKey}-${line.item.qty}`}
                                  aria-label="Quantity"
                                  className={`min-w-[1.75rem] text-center text-xs sm:text-sm font-bold text-[#1A1A1A] tabular-nums ${
                                    isBumped ? '[animation:cart-qty-bump_220ms_var(--ease-out)]' : ''
                                  }`}
                                >
                                  {line.item.qty}
                                </span>
                                <button
                                  type="button"
                                  aria-label={`Increase quantity of ${line.productName}`}
                                  onClick={() => {
                                    updateQty(line.index, line.item.qty + 1);
                                    triggerQtyBump(line.lineKey);
                                  }}
                                  className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-r-full text-[#1A1A1A] hover:text-[#D9232D] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9232D]"
                                >
                                  <Plus className="w-4 h-4" aria-hidden="true" />
                                </button>
                              </div>

                              {/* Optional Collapsible "Add note" Link */}
                              <button
                                type="button"
                                aria-expanded={isNoteOpen}
                                aria-label={
                                  savedNote
                                    ? `Edit note for ${line.productName}`
                                    : `Add note for ${line.productName}`
                                }
                                onClick={() => handleOpenItemNote(line.lineKey, savedNote)}
                                className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-lg text-xs font-semibold text-[#78716C] hover:text-[#D9232D] hover:bg-[#FFF6EE] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9232D]"
                              >
                                <MessageSquarePlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>{savedNote ? 'Edit note' : 'Add note'}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Collapsible Per-Item Note Input */}
                      {isNoteOpen && (
                        <div className="mt-3 pt-2.5 border-t border-[#F2D9C9] space-y-2">
                          <label htmlFor={`item-note-${line.index}`} className="sr-only">
                            Note for {line.productName}
                          </label>
                          <input
                            id={`item-note-${line.index}`}
                            type="text"
                            maxLength={140}
                            value={noteDraft}
                            onChange={(e) => setNoteDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleSaveItemNote(line.index);
                              }
                            }}
                            placeholder="e.g. No mayo, extra spicy, cut in half..."
                            className="w-full h-9 rounded-[10px] border border-[#F2D9C9] bg-[#FFF6EE] px-3 text-xs text-[#1A1A1A] placeholder:text-[#78716C] focus:border-[#D9232D] focus:outline-none"
                          />
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingNoteKey(null);
                                setNoteDraft('');
                              }}
                              className="px-2.5 py-1 text-xs font-semibold text-[#78716C] hover:text-[#1A1A1A] cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveItemNote(line.index)}
                              className="px-3.5 py-1 rounded-full bg-[#D9232D] hover:bg-[#B1161F] text-[#FFFFFF] text-xs font-bold transition-colors cursor-pointer"
                            >
                              Save note
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>

              {/* d) Dashed "+ Add more items" Button */}
              <button
                type="button"
                onClick={() => {
                  closeDrawer();
                  navigate('/menu');
                }}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-[14px] border-2 border-dashed border-[#F2D9C9] bg-[#FFFFFF]/70 hover:border-[#D9232D] hover:bg-[#D9232D]/5 text-sm font-bold text-[#D9232D] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9232D]"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add more items</span>
              </button>

              {/* e) Minimum Order Progress Bar (shown ONLY when restaurantConfig.minimumOrder is set) */}
              {minimumOrderTarget !== null && (
                <div className="rounded-[14px] border border-[#F2D9C9] bg-[#FFFFFF] p-3.5 space-y-2 shadow-[0_2px_10px_rgba(26,26,26,0.04)]">
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#1A1A1A]">
                    <span>
                      {totals.minimumShortfall > 0
                        ? `Add ${formatPKR(totals.minimumShortfall)} more to reach the ${formatPKR(minimumOrderTarget)} minimum order`
                        : 'Minimum order reached!'}
                    </span>
                    <span className="tabular-nums text-[#D9232D] font-bold">
                      {minimumOrderProgress}%
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={minimumOrderProgress}
                    aria-label="Minimum order progress"
                    className="h-2 w-full rounded-full bg-[#FFF6EE] border border-[#F2D9C9] overflow-hidden"
                  >
                    <div
                      className="h-full bg-[#D9232D] rounded-full transition-all duration-300"
                      style={{ width: `${minimumOrderProgress}%` }}
                    />
                  </div>
                </div>
              )}
            </>
          )}

          {/* f) "Popular with your order" Horizontal Carousel */}
          {popularSuggestions.length > 0 && (
            <section aria-labelledby="drawer-popular-heading" className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-6 h-6 rounded-full bg-[#D9232D]/10 text-[#D9232D] inline-flex items-center justify-center shrink-0">
                    <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                  <h3
                    id="drawer-popular-heading"
                    className="font-display text-lg text-[#1A1A1A] uppercase leading-none truncate"
                  >
                    Popular with your order
                  </h3>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    aria-label="Scroll popular items left"
                    onClick={() => handleCarouselScroll('left')}
                    className="min-w-[36px] min-h-[36px] w-9 h-9 rounded-full border border-[#F2D9C9] bg-[#FFFFFF] hover:border-[#D9232D] hover:text-[#D9232D] text-[#1A1A1A] inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9232D]"
                  >
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Scroll popular items right"
                    onClick={() => handleCarouselScroll('right')}
                    className="min-w-[36px] min-h-[36px] w-9 h-9 rounded-full border border-[#F2D9C9] bg-[#FFFFFF] hover:border-[#D9232D] hover:text-[#D9232D] text-[#1A1A1A] inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9232D]"
                  >
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div
                ref={carouselRef}
                tabIndex={0}
                aria-label="Popular items carousel"
                className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1 snap-x snap-mandatory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9232D] rounded-[14px]"
              >
                {popularSuggestions.map((product) => {
                  const hasPriceOptions = Boolean(
                    product.optionGroups?.some((g) =>
                      g.options.some((opt) => opt.priceDelta !== 0),
                    ),
                  );
                  const displayPrice = product.discountPrice ?? product.basePrice;

                  return (
                    <div
                      key={product.id}
                      className="group w-[136px] shrink-0 snap-start rounded-[14px] border border-[#F2D9C9] bg-[#FFFFFF] overflow-hidden shadow-[0_2px_8px_rgba(26,26,26,0.04)] flex flex-col"
                    >
                      <div className="relative h-24 w-full bg-[#FFF6EE] overflow-hidden shrink-0">
                        <Link
                          to={`/product/${product.id}`}
                          onClick={closeDrawer}
                          aria-label={`View ${product.name}`}
                          className="block w-full h-full"
                        >
                          <CarouselThumb product={product} />
                        </Link>
                        <button
                          type="button"
                          aria-label={`Add ${product.name} to cart`}
                          onClick={() => handleSuggestionAdd(product)}
                          className="absolute bottom-1.5 right-1.5 w-8 h-8 rounded-full bg-[#D9232D] hover:bg-[#B1161F] text-[#FFFFFF] shadow-[0_3px_10px_rgba(217,35,45,0.35)] active:scale-90 transition-all inline-flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFFFFF]"
                        >
                          <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="p-2.5 flex-1 flex flex-col justify-between gap-1">
                        <span className="text-xs font-bold text-[#D9232D] tabular-nums leading-none">
                          {hasPriceOptions
                            ? `From ${formatPKR(displayPrice)}`
                            : formatPKR(displayPrice)}
                        </span>
                        <Link
                          to={`/product/${product.id}`}
                          onClick={closeDrawer}
                          className="text-xs font-semibold text-[#1A1A1A] hover:text-[#D9232D] transition-colors line-clamp-2 leading-snug"
                        >
                          {product.name}
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* g & h) Kitchen Instructions + Promo Code (when cart has items) */}
          {lines.length > 0 && (
            <div className="space-y-2.5">
              {/* g) Special instructions for the kitchen (collapsible) */}
              <div className="rounded-[14px] border border-[#F2D9C9] bg-[#FFFFFF] overflow-hidden shadow-[0_2px_8px_rgba(26,26,26,0.03)]">
                <button
                  type="button"
                  aria-expanded={kitchenNoteOpen}
                  aria-controls="drawer-kitchen-instructions-panel"
                  onClick={() => setKitchenNoteOpen((open) => !open)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[#FFF6EE]/65 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#D9232D]"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <StickyNote className="w-4 h-4 text-[#D9232D] shrink-0" aria-hidden="true" />
                    <span className="text-xs sm:text-[13px] font-bold text-[#1A1A1A] truncate">
                      Special instructions for the kitchen
                    </span>
                    {kitchenNote.trim() && (
                      <span className="text-[11px] font-bold text-[#D9232D] shrink-0">
                        · Added
                      </span>
                    )}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#78716C] shrink-0 transition-transform duration-200 ${
                      kitchenNoteOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {kitchenNoteOpen && (
                  <div
                    id="drawer-kitchen-instructions-panel"
                    className="px-3.5 pb-3.5 pt-1 space-y-2 border-t border-[#F2D9C9]/70"
                  >
                    <label htmlFor="drawer-kitchen-note-input" className="sr-only">
                      Special instructions for the kitchen
                    </label>
                    <textarea
                      id="drawer-kitchen-note-input"
                      rows={2}
                      maxLength={240}
                      value={kitchenNote}
                      onChange={(e) => handleKitchenNoteChange(e.target.value)}
                      placeholder="Allergies, spice level, cutlery requests, or prep notes..."
                      className="w-full rounded-[10px] border border-[#F2D9C9] bg-[#FFF6EE] px-3 py-2 text-xs text-[#1A1A1A] placeholder:text-[#78716C] focus:border-[#D9232D] focus:outline-none resize-none"
                    />
                    {kitchenNote.trim() && (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleKitchenNoteChange('')}
                          className="text-[11px] font-semibold text-[#78716C] hover:text-[#D9232D] cursor-pointer"
                        >
                          Clear note
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* h) Promo code field (collapsed by default) */}
              <div className="rounded-[14px] border border-[#F2D9C9] bg-[#FFFFFF] overflow-hidden shadow-[0_2px_8px_rgba(26,26,26,0.03)]">
                <button
                  type="button"
                  aria-expanded={promoOpen}
                  aria-controls="drawer-promo-code-panel"
                  onClick={() => setPromoOpen((open) => !open)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[#FFF6EE]/65 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#D9232D]"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Tag className="w-4 h-4 text-[#D9232D] shrink-0" aria-hidden="true" />
                    <span className="text-xs sm:text-[13px] font-bold text-[#1A1A1A]">
                      Have a promo code?
                    </span>
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#78716C] shrink-0 transition-transform duration-200 ${
                      promoOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {promoOpen && (
                  <form
                    id="drawer-promo-code-panel"
                    onSubmit={handlePromoSubmit}
                    className="px-3.5 pb-3.5 pt-2 space-y-2 border-t border-[#F2D9C9]/70"
                  >
                    <div className="flex items-center gap-2">
                      <label htmlFor="drawer-promo-input" className="sr-only">
                        Promo code
                      </label>
                      <input
                        id="drawer-promo-input"
                        type="text"
                        value={promoInput}
                        onChange={(e) => {
                          setPromoInput(e.target.value);
                          if (promoMessage) setPromoMessage(null);
                        }}
                        placeholder="Enter promo code"
                        className="flex-1 min-w-0 h-10 rounded-[10px] border border-[#F2D9C9] bg-[#FFF6EE] px-3 text-xs font-medium text-[#1A1A1A] placeholder:text-[#78716C] uppercase focus:border-[#D9232D] focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="h-10 px-4 rounded-[10px] bg-[#1A1A1A] hover:bg-[#D9232D] text-[#FFFFFF] text-xs font-bold transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9232D]"
                      >
                        Apply
                      </button>
                    </div>
                    {promoMessage && (
                      <p role="status" className="text-[11px] font-medium text-[#78716C]">
                        {promoMessage}
                      </p>
                    )}
                  </form>
                )}
              </div>
            </div>
          )}
        </div>

        {/* 3. Always-Visible Sticky Footer */}
        <div className="px-4 sm:px-5 py-3.5 border-t border-[#F2D9C9] bg-[#FFFFFF] shrink-0 space-y-2.5 shadow-[0_-4px_16px_rgba(26,26,26,0.06)]">
          {lines.length > 0 && (
            <dl className="space-y-1.5 text-xs sm:text-[13px]">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#44403C]">
                  Subtotal ({totals.activeItemCount}{' '}
                  {totals.activeItemCount === 1 ? 'item' : 'items'})
                </dt>
                <dd className="font-semibold text-[#1A1A1A] tabular-nums">
                  {formatPKR(totals.subtotal)}
                </dd>
              </div>

              {isDelivery && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[#44403C]">Delivery Fee</dt>
                  <dd className="font-semibold text-[#1A1A1A] tabular-nums">
                    {formatPKR(totals.deliveryFee)}
                  </dd>
                </div>
              )}

              {totals.taxRate > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[#44403C]">
                    Tax ({Math.round(totals.taxRate * 100)}%)
                  </dt>
                  <dd className="font-semibold text-[#1A1A1A] tabular-nums">
                    {formatPKR(totals.taxAmount)}
                  </dd>
                </div>
              )}

              <div className="pt-1.5 border-t border-[#F2D9C9] flex items-baseline justify-between gap-2">
                <dt className="font-bold text-sm text-[#1A1A1A]">Grand Total</dt>
                <dd className="font-display text-2xl font-bold text-[#D9232D] tabular-nums leading-none">
                  {formatPKR(totals.grandTotal)}
                </dd>
              </div>
            </dl>
          )}

          {totals.belowMinimumOrder && totals.minimumOrder !== null && (
            <p role="alert" className="text-[11px] font-semibold text-[#D9232D] text-center">
              Add {formatPKR(totals.minimumShortfall)} more to reach minimum order (
              {formatPKR(totals.minimumOrder)}).
            </p>
          )}

          <button
            type="button"
            disabled={!canCheckout}
            onClick={handleCheckout}
            className="w-full min-h-[46px] px-5 py-2.5 rounded-full bg-[#D9232D] hover:bg-[#B1161F] text-[#FFFFFF] text-sm font-bold inline-flex items-center justify-center gap-2 transition-all duration-150 active:scale-[0.99] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9232D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFFFFF]"
          >
            <span>Checkout</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>

          <div className="text-center">
            <Link
              to="/cart"
              onClick={closeDrawer}
              className="inline-flex items-center justify-center px-3 py-1 text-xs font-bold text-[#D9232D] hover:text-[#B1161F] hover:underline underline-offset-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9232D] rounded-full"
            >
              View full cart
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
