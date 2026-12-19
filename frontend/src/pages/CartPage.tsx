import {
  AlertTriangle,
  ArrowRight,
  MapPin,
  Minus,
  Plus,
  ShoppingBag,
  Store,
  Trash2,
} from 'lucide-react';
import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MenuProductCard } from '../components/menu';
import { Button, Card, OptimizedImage, SectionHeading } from '../components/ui';
import { useCatalog } from '../context/CatalogContext';
import { useCart, useLocationState, useToast } from '../hooks';
import { computeCartTotals, resolveCartLines } from '../utils/cartTotals';
import { formatPKR } from '../utils/formatPKR';

export function CartPage() {
  const navigate = useNavigate();
  const { location } = useLocationState();
  const { products: catalogProducts } = useCatalog();
  const { items, itemCount, updateQty, removeItem, restoreItem } = useCart();
  const { showToast } = useToast();

  const lines = useMemo(
    () => resolveCartLines(items, catalogProducts),
    [items, catalogProducts],
  );
  const totals = useMemo(() => computeCartTotals(lines, location), [lines, location]);

  const popularWithOrder = useMemo(() => {
    const inCartIds = new Set(items.map((entry) => entry.productId));
    return catalogProducts
      .filter(
        (product) =>
          product.available &&
          Boolean(product.imageUrl) &&
          !inCartIds.has(product.id),
      )
      .slice(0, 4);
  }, [items, catalogProducts]);

  const handleRemove = (index: number, name: string) => {
    const removed = removeItem(index);
    if (!removed) return;
    showToast(`${name} removed from cart`, 'info', {
      actionLabel: 'Undo',
      onAction: () => restoreItem(removed, index),
    });
  };

  const isPickup = location?.orderType === 'pickup';
  const canProceedToCheckout =
    lines.length > 0 && !totals.hasUnavailableItems && !totals.belowMinimumOrder;

  if (lines.length === 0) {
    return (
      <div className="space-y-14">
        <SectionHeading as="h1" title="Your Cart" />

        <Card className="max-w-xl mx-auto p-8 sm:p-10 text-center space-y-5">
          <div className="w-16 h-16 rounded-pill bg-primary-soft text-primary flex items-center justify-center mx-auto">
            <ShoppingBag className="w-7 h-7" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h2 className="font-display text-ink">Your cart is empty</h2>
            <p className="text-body">
              You haven&rsquo;t added any items yet. Browse the menu or check out our Hot Deals to start an order.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link
              to="/menu"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 text-sm font-bold rounded-pill bg-primary text-on-primary hover:bg-primary-dark transition-colors"
            >
              <span>Browse Menu</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link
              to="/menu?cat=hot-deals"
              className="inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 text-sm font-bold rounded-pill bg-surface text-primary border border-primary hover:bg-primary-soft transition-colors"
            >
              View Hot Deals
            </Link>
          </div>
        </Card>

        {popularWithOrder.length > 0 && (
          <section aria-labelledby="empty-popular-heading" className="space-y-6">
            <SectionHeading
              title="Popular Favourites"
              subtitle="Start with one of our popular items."
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
              {popularWithOrder.map((product) => (
                <MenuProductCard key={product.id} product={product} />
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-12 pb-24 lg:pb-0">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <SectionHeading
          as="h1"
          title="Your Cart"
          subtitle={`${itemCount} ${itemCount === 1 ? 'item' : 'items'} ready for your demo order.`}
        />
        <Link
          to="/menu"
          className="inline-flex items-center gap-1.5 min-h-[44px] px-5 py-2 rounded-pill border border-border bg-surface hover:bg-primary-soft hover:border-primary text-sm font-bold text-ink hover:text-primary transition-colors whitespace-nowrap"
        >
          <span>Add More Items</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>
      </div>

      {/* Unavailable Items Alert */}
      {totals.hasUnavailableItems && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-card border border-danger/35 bg-primary-soft px-5 py-4 text-sm text-danger"
        >
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-bold">Some items in your cart are unavailable</p>
            <p>
              Please remove unavailable items before proceeding to checkout.
            </p>
          </div>
        </div>
      )}

      {/* Main Two-Column Cart Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Location Card + Cart Items */}
        <div className="lg:col-span-8 space-y-6 min-w-0">
          {/* Order Type & Saved Location */}
          <Card className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-pill bg-primary-soft text-primary flex items-center justify-center shrink-0">
                {isPickup ? (
                  <Store className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <MapPin className="w-5 h-5" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-ink">
                  <span className="text-primary uppercase tracking-wide text-xs">
                    {location ? (isPickup ? 'Pick-Up' : 'Delivery') : 'Location Required'}
                  </span>
                  <span aria-hidden="true" className="text-muted">
                    ·
                  </span>
                  <span className="truncate">
                    {location
                      ? isPickup
                        ? `${location.branchName || 'Branch selected'} — ${location.cityName}`
                        : `${location.areaName || location.addressLabel || 'Area selected'}, ${location.cityName}`
                      : 'Select a city and area or branch for delivery/pick-up'}
                  </span>
                </div>
                <p className="text-xs text-muted">
                  {location
                    ? isPickup
                      ? 'Pick-up order · Zero delivery fee (demo)'
                      : `Sample coverage areas (demo) · Delivery fee ${formatPKR(totals.deliveryFee)}`
                    : 'Sample coverage areas (demo)'}
                </p>
              </div>
            </div>

            <Link
              to="/location"
              className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-pill border border-border bg-cream hover:bg-primary-soft hover:border-primary text-xs sm:text-sm font-bold text-ink hover:text-primary transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
            >
              {location ? 'Change Location' : 'Select Location'}
            </Link>
          </Card>

          {/* Line Items */}
          <Card className="divide-y divide-border overflow-hidden">
            {lines.map((line) => (
              <div
                key={`${line.item.productId}-${line.index}`}
                className={`p-4 sm:p-6 flex flex-col sm:flex-row gap-4 sm:gap-5 ${
                  !line.available ? 'opacity-65' : ''
                }`}
              >
                <Link
                  to={`/product/${line.item.productId}`}
                  className="w-full sm:w-28 aspect-[4/3] rounded-input overflow-hidden bg-ink border border-border shrink-0 block"
                >
                  {line.imageUrl ? (
                    <OptimizedImage
                      src={line.imageUrl}
                      alt={line.productName}
                      sizes="(max-width: 639px) 100vw, 112px"
                      placeholderStyle="cream-blur"
                      className="w-full h-full"
                      imgClassName="w-full h-full object-cover object-center"
                    />
                  ) : (
                    <div
                      className="w-full h-full flex items-end p-3"
                      style={{
                        background:
                          'linear-gradient(145deg, var(--color-ink) 0%, color-mix(in oklab, var(--color-primary-dark) 55%, var(--color-ink)) 100%)',
                      }}
                    >
                      <span className="font-display text-sm text-warning uppercase leading-none">
                        Sha G
                      </span>
                    </div>
                  )}
                </Link>

                <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <Link
                        to={`/product/${line.item.productId}`}
                        className="font-display text-xl sm:text-2xl text-ink uppercase hover:text-primary transition-colors leading-tight block"
                      >
                        {line.productName}
                      </Link>

                      <p className="text-xs text-muted tabular-nums">
                        Unit price: {formatPKR(line.unitPrice)}
                      </p>

                      {!line.available && (
                        <p className="text-xs font-bold text-danger">
                          Temporarily unavailable — please remove this item
                        </p>
                      )}

                      {line.selectedOptionDetails.length > 0 && (
                        <ul className="text-xs text-body space-y-0.5 pt-1">
                          {line.selectedOptionDetails.map((opt) => (
                            <li key={opt.groupId}>
                              <span className="font-medium text-ink">{opt.groupName}:</span>{' '}
                              {opt.optionNames.join(', ')}
                              {opt.priceDelta > 0 && (
                                <span className="text-muted tabular-nums">
                                  {' '}
                                  (+{formatPKR(opt.priceDelta)})
                                </span>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}

                      {line.item.specialInstructions && (
                        <p className="text-xs text-body italic pt-1">
                          Special instructions: {line.item.specialInstructions}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      aria-label={`Remove ${line.productName}`}
                      onClick={() => handleRemove(line.index, line.productName)}
                      className="min-w-[44px] min-h-[44px] -mr-2 -mt-2 rounded-pill inline-flex items-center justify-center text-muted hover:text-danger hover:bg-primary-soft transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-4 pt-1">
                    <div className="inline-flex items-center border border-border rounded-pill bg-cream">
                      <button
                        type="button"
                        aria-label={`Decrease quantity of ${line.productName}`}
                        onClick={() => {
                          if (line.item.qty <= 1) {
                            handleRemove(line.index, line.productName);
                          } else {
                            updateQty(line.index, line.item.qty - 1);
                          }
                        }}
                        className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-ink hover:text-primary cursor-pointer"
                      >
                        <Minus className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <span className="w-8 text-center text-sm font-bold text-ink tabular-nums">
                        {line.item.qty}
                      </span>
                      <button
                        type="button"
                        aria-label={`Increase quantity of ${line.productName}`}
                        onClick={() => updateQty(line.index, line.item.qty + 1)}
                        className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-ink hover:text-primary cursor-pointer"
                      >
                        <Plus className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>

                    <span className="font-display text-2xl text-primary tabular-nums leading-none">
                      {formatPKR(line.lineTotal)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </Card>
        </div>

        {/* Right Column: Sticky Order Summary */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24 min-w-0">
          <Card className="p-6 space-y-5">
            <h2 className="font-display text-2xl text-ink uppercase">Order Summary</h2>

            <dl className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-body">
                  Subtotal ({itemCount} {itemCount === 1 ? 'item' : 'items'})
                </dt>
                <dd className="font-bold text-ink tabular-nums">
                  {formatPKR(totals.subtotal)}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-2">
                <dt className="text-body">
                  {isPickup ? 'Delivery Fee (Pick-Up)' : 'Delivery Fee'}
                </dt>
                <dd className="font-bold text-ink tabular-nums">
                  {isPickup
                    ? formatPKR(0)
                    : location
                      ? formatPKR(totals.deliveryFee)
                      : 'Select location'}
                </dd>
              </div>

              {totals.taxRate > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-body">
                    Tax ({Math.round(totals.taxRate * 100)}%)
                  </dt>
                  <dd className="font-bold text-ink tabular-nums">
                    {formatPKR(totals.taxAmount)}
                  </dd>
                </div>
              )}

              <div className="pt-3 border-t border-border flex items-baseline justify-between gap-2">
                <dt className="font-bold text-base text-ink">Grand Total</dt>
                <dd className="font-display text-3xl text-primary tabular-nums leading-none">
                  {formatPKR(totals.grandTotal)}
                </dd>
              </div>
            </dl>

            {totals.belowMinimumOrder && totals.minimumOrder !== null && (
              <div
                role="alert"
                className="rounded-input border border-warning/50 bg-cream px-3.5 py-2.5 text-xs font-medium text-ink"
              >
                Minimum order is {formatPKR(totals.minimumOrder)}. Add{' '}
                {formatPKR(totals.minimumShortfall)} more to proceed.
              </div>
            )}

            <div className="space-y-2.5 pt-1">
              <Button
                type="button"
                size="lg"
                fullWidth
                disabled={!canProceedToCheckout}
                onClick={() => navigate('/checkout')}
                rightIcon={<ArrowRight className="w-4 h-4" aria-hidden="true" />}
              >
                {location ? 'Proceed to Checkout' : 'Select Location & Checkout'}
              </Button>

              <Link
                to="/menu"
                className="inline-flex items-center justify-center w-full min-h-[44px] px-4 py-2 text-sm font-bold text-primary hover:text-primary-dark transition-colors"
              >
                Add More Items
              </Link>
            </div>
          </Card>
        </aside>
      </div>

      {/* Popular With Your Order */}
      {popularWithOrder.length > 0 && (
        <section aria-labelledby="popular-with-order-heading" className="space-y-6">
          <SectionHeading
            title="Popular With Your Order"
            subtitle="Quick additions customers frequently pair with their meal."
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
            {popularWithOrder.map((product) => (
              <MenuProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}

      {/* Mobile Sticky Bottom Cart Bar */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-surface/95 backdrop-blur-sm border-t border-border shadow-card-hover px-4 py-3">
        <div className="max-w-container mx-auto flex items-center justify-between gap-3 min-w-0">
          <div className="min-w-0 shrink-0">
            <p className="text-xs text-muted leading-none">Grand Total</p>
            <p className="font-display text-2xl text-primary tabular-nums leading-tight mt-0.5">
              {formatPKR(totals.grandTotal)}
            </p>
          </div>
          <div className="flex-1 min-w-0 max-w-[220px]">
            <Button
              type="button"
              size="md"
              fullWidth
              disabled={!canProceedToCheckout}
              onClick={() => navigate('/checkout')}
              rightIcon={<ArrowRight className="w-4 h-4" aria-hidden="true" />}
            >
              Checkout
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
