import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Minus,
  Plus,
  ShoppingBag,
} from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Category, Product } from '../../types';
import { formatPKR } from '../../utils/formatPKR';
import { Badge, Button, Card, OptimizedImage, SectionHeading, Textarea } from '../ui';
import { MenuProductCard } from './MenuProductCard';

export const MAX_INSTRUCTIONS_LENGTH = 200;

interface ProductDetailTemplateProps {
  product: Product;
  category: Category | null;
  relatedProducts: Product[];
  allFromSameCategory: boolean;
  unitPrice: number;
  hasDiscount: boolean;
  optionDelta: number;
  totalPrice: number;
  qty: number;
  onQtyChange: (nextQty: number) => void;
  selectedOptions: Record<string, string[]>;
  onSingleOptionChange: (groupId: string, optionId: string) => void;
  onMultiOptionToggle: (groupId: string, optionId: string) => void;
  missingRequiredGroupIds: Set<string>;
  validationAttempted: boolean;
  specialInstructions: string;
  onSpecialInstructionsChange: (value: string) => void;
  onAddToCart: () => void;
  onBack: () => void;
}

export function ProductDetailTemplate({
  product,
  category,
  relatedProducts,
  allFromSameCategory,
  unitPrice,
  hasDiscount,
  optionDelta,
  totalPrice,
  qty,
  onQtyChange,
  selectedOptions,
  onSingleOptionChange,
  onMultiOptionToggle,
  missingRequiredGroupIds,
  validationAttempted,
  specialInstructions,
  onSpecialInstructionsChange,
  onAddToCart,
  onBack,
}: ProductDetailTemplateProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [descExpanded, setDescExpanded] = useState(false);
  const [isDescClamped, setIsDescClamped] = useState(false);

  const descRef = useRef<HTMLParagraphElement | null>(null);

  useEffect(() => {
    setImgFailed(false);
    setDescExpanded(false);
  }, [product.id]);

  const descriptionText = product.description?.trim() ?? '';

  useLayoutEffect(() => {
    const el = descRef.current;
    if (!el || !descriptionText) {
      setIsDescClamped(false);
      return;
    }

    const measureOverflow = () => {
      if (!descExpanded) {
        setIsDescClamped(el.scrollHeight > el.clientHeight + 2);
      }
    };

    measureOverflow();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measureOverflow);
    observer.observe(el);
    return () => observer.disconnect();
  }, [descriptionText, descExpanded, product.id]);

  const showRealImage = Boolean(product.imageUrl && !imgFailed);
  const hasOptionGroups = Boolean(product.optionGroups && product.optionGroups.length > 0);

  return (
    <div className="w-full max-w-[1100px] mx-auto -mt-2 sm:-mt-6 md:-mt-10 -mb-4 sm:-mb-6 md:-mb-8">
      {/* Breadcrumb Back Action (~24px below sticky header, 20px above main section) */}
      <nav
        aria-label="Breadcrumb"
        className="mb-5 flex flex-wrap items-center gap-2 text-sm text-muted"
      >
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 font-medium text-ink hover:text-primary transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back</span>
        </button>
        <span aria-hidden="true">/</span>
        <Link to="/menu" className="hover:text-primary transition-colors">
          Menu
        </Link>
        {category && (
          <>
            <span aria-hidden="true">/</span>
            <Link
              to={`/menu?cat=${encodeURIComponent(category.slug)}`}
              className="hover:text-primary transition-colors"
            >
              {category.name}
            </Link>
          </>
        )}
      </nav>

      {/* Main Product Module: Identical fixed card heights on tablet & desktop */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8 items-stretch">
        {/* Product Photo Card */}
        <div className="min-w-0">
          <div className="relative w-full overflow-hidden rounded-card border border-border bg-cream shadow-card aspect-[4/3] sm:max-h-[380px] md:max-h-none md:aspect-auto md:h-[520px] lg:h-[clamp(560px,70vh,640px)]">
            {showRealImage ? (
              <OptimizedImage
                src={product.imageUrl!}
                alt={product.name}
                sizes="(max-width: 767px) 94vw, 520px"
                eager
                fetchPriority="high"
                placeholderStyle="shimmer"
                onError={() => setImgFailed(true)}
                className="w-full h-full"
                imgClassName="w-full h-full object-cover object-center"
              />
            ) : (
              <div
                className="absolute inset-0 w-full h-full flex flex-col items-start justify-end p-6 select-none"
                style={{
                  background:
                    'linear-gradient(145deg, var(--color-ink) 0%, color-mix(in oklab, var(--color-primary-dark) 55%, var(--color-ink)) 100%)',
                }}
              >
                <span className="text-xs font-bold uppercase tracking-[0.18em] text-warning">
                  {category?.name ?? 'Sha G Menu'}
                </span>
                <span className="font-display text-3xl text-on-primary uppercase mt-1 line-clamp-2">
                  {product.name}
                </span>
              </div>
            )}

            {product.badge && (
              <div className="absolute top-4 left-4 z-10">
                <Badge variant={product.badge} />
              </div>
            )}
          </div>
        </div>

        {/* Product Info & Configuration Card */}
        <Card className="p-5 sm:p-7 flex flex-col min-w-0 h-auto md:h-[520px] lg:h-[clamp(560px,70vh,640px)] overflow-hidden">
          {/* a) Fixed Top Block: Category + Availability, Title (max 2 lines), Price + Divider */}
          <div className="shrink-0 space-y-3 pb-4 border-b border-border">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {category ? (
                <span className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
                  {category.name}
                </span>
              ) : (
                <span />
              )}

              {product.available ? (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-success">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Available</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-danger">
                  <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Temporarily Unavailable</span>
                </span>
              )}
            </div>

            <h1 className="font-display text-[26px] sm:text-[30px] lg:text-[34px] leading-[1.08] text-ink tracking-tight line-clamp-2">
              {product.name}
            </h1>

            <div className="flex flex-wrap items-baseline gap-2.5">
              <span className="font-display text-2xl sm:text-3xl text-primary tabular-nums leading-none">
                {formatPKR(unitPrice)}
              </span>
              {hasDiscount && (
                <span className="text-sm text-muted line-through tabular-nums">
                  {formatPKR(product.basePrice + optionDelta)}
                </span>
              )}
              {optionDelta > 0 && (
                <span className="text-xs font-medium text-muted tabular-nums">
                  (includes +{formatPKR(optionDelta)} options)
                </span>
              )}
            </div>
          </div>

          {/* b) Scrollable Middle Block (aligned top, scrolls internally when content exceeds height) */}
          <div className="flex-1 min-h-0 md:overflow-y-auto pt-4 pb-2 space-y-5 md:pr-1">
            {/* Short Description (only rendered if product has one) */}
            {descriptionText && (
              <div className="space-y-1.5">
                <p
                  ref={descRef}
                  className={`text-sm sm:text-[15px] text-body leading-relaxed ${
                    descExpanded ? '' : 'line-clamp-3'
                  }`}
                >
                  {descriptionText}
                </p>
                {(isDescClamped || descExpanded) && (
                  <button
                    type="button"
                    onClick={() => setDescExpanded((prev) => !prev)}
                    className="text-xs font-bold text-primary hover:text-primary-dark underline underline-offset-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-xs"
                  >
                    {descExpanded ? 'Show less' : 'Read more'}
                  </button>
                )}
              </div>
            )}

            {/* Customization Options (only rendered if product has option groups) */}
            {hasOptionGroups && (
              <div className="space-y-5">
                {product.optionGroups!.map((group) => {
                  const selectedIds = selectedOptions[group.id] ?? [];
                  const showMissingError =
                    validationAttempted && missingRequiredGroupIds.has(group.id);

                  return (
                    <fieldset
                      key={group.id}
                      className="space-y-3"
                      aria-required={group.required}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <legend className="font-display text-lg text-ink uppercase">
                          {group.name}
                        </legend>
                        <span
                          className={`text-xs font-bold ${
                            showMissingError
                              ? 'text-danger'
                              : group.required
                                ? 'text-primary'
                                : 'text-muted'
                          }`}
                        >
                          {group.required ? 'Required' : 'Optional'}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-3">
                        {group.options.map((opt) => {
                          const isSelected = selectedIds.includes(opt.id);
                          const isSingle = group.type === 'single';

                          return (
                            <label
                              key={opt.id}
                              className={`min-w-0 min-h-[44px] px-3.5 py-2.5 rounded-input border flex items-center justify-between gap-3 transition-all duration-150 ease-out cursor-pointer focus-within:ring-2 focus-within:ring-primary/25 ${
                                isSelected
                                  ? 'bg-primary-soft border-primary text-ink font-bold'
                                  : showMissingError
                                    ? 'bg-surface border-danger/60 text-body hover:border-primary/50'
                                    : 'bg-cream/60 border-border text-body hover:border-primary/50'
                              }`}
                            >
                              <span className="inline-flex items-center gap-2.5 min-w-0">
                                <input
                                  type={isSingle ? 'radio' : 'checkbox'}
                                  name={isSingle ? group.id : `${group.id}-${opt.id}`}
                                  checked={isSelected}
                                  onChange={() =>
                                    isSingle
                                      ? onSingleOptionChange(group.id, opt.id)
                                      : onMultiOptionToggle(group.id, opt.id)
                                  }
                                  className="sr-only"
                                />
                                <span
                                  aria-hidden="true"
                                  className={`w-4 h-4 border flex items-center justify-center shrink-0 ${
                                    isSingle ? 'rounded-full' : 'rounded-[4px]'
                                  } ${
                                    isSelected
                                      ? 'bg-primary border-primary text-on-primary'
                                      : 'border-muted bg-surface'
                                  }`}
                                >
                                  {isSelected &&
                                    (isSingle ? (
                                      <span className="w-1.5 h-1.5 rounded-full bg-on-primary" />
                                    ) : (
                                      <Check className="w-3 h-3" />
                                    ))}
                                </span>
                                <span className="text-sm leading-snug line-clamp-2 break-words">
                                  {opt.name}
                                </span>
                              </span>

                              <span className="text-xs font-bold text-primary tabular-nums shrink-0">
                                {opt.priceDelta > 0
                                  ? `+${formatPKR(opt.priceDelta)}`
                                  : 'Included'}
                              </span>
                            </label>
                          );
                        })}
                      </div>

                      {showMissingError && (
                        <p role="alert" className="text-xs font-medium text-danger">
                          Please choose an option for {group.name}.
                        </p>
                      )}
                    </fieldset>
                  );
                })}
              </div>
            )}

            {/* Special Instructions */}
            <div className="space-y-2">
              <label
                htmlFor="product-special-instructions"
                className="block text-sm font-medium text-ink"
              >
                Special instructions (optional)
              </label>
              <Textarea
                id="product-special-instructions"
                value={specialInstructions}
                maxLength={MAX_INSTRUCTIONS_LENGTH}
                onChange={(e) => onSpecialInstructionsChange(e.target.value)}
                placeholder="Any spice level or preparation note..."
                rows={2}
                className="h-[64px] min-h-[64px] max-h-[64px] py-2 text-sm resize-none"
              />
              <div className="flex items-center justify-between gap-2 text-xs text-muted">
                <span className="truncate">Subject to restaurant approval</span>
                <span className="tabular-nums shrink-0">
                  {specialInstructions.length}/{MAX_INSTRUCTIONS_LENGTH}
                </span>
              </div>
            </div>
          </div>

          {/* c) Fixed Bottom Block: Quantity & Add to Cart always pinned in one row */}
          <div className="shrink-0 pt-4 mt-auto">
            <div className="flex flex-row items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="inline-flex items-center justify-between border border-border rounded-pill bg-cream px-1.5 py-1 min-h-[46px] sm:min-h-[48px] shrink-0">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  disabled={!product.available || qty <= 1}
                  onClick={() => onQtyChange(Math.max(1, qty - 1))}
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-pill inline-flex items-center justify-center text-ink hover:bg-surface disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <Minus className="w-4 h-4" aria-hidden="true" />
                </button>
                <span className="w-7 sm:w-8 text-center text-sm sm:text-base font-bold text-ink tabular-nums">
                  {qty}
                </span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  disabled={!product.available}
                  onClick={() => onQtyChange(qty + 1)}
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-pill inline-flex items-center justify-center text-ink hover:bg-surface disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="flex-1 min-w-0">
                <Button
                  type="button"
                  size="md"
                  fullWidth
                  disabled={!product.available}
                  onClick={onAddToCart}
                  leftIcon={<ShoppingBag className="w-4 h-4" aria-hidden="true" />}
                  className="min-h-[46px] sm:min-h-[48px] px-3 sm:px-5 text-[13.5px] sm:text-[15px]"
                >
                  {product.available
                    ? `Add to Cart · ${formatPKR(totalPrice)}`
                    : 'Temporarily Unavailable'}
                </Button>
              </div>
            </div>
          </div>
        </Card>
      </section>

      {/* You May Also Like (40px gap below main section) */}
      {relatedProducts.length > 0 && (
        <section aria-label="You May Also Like" className="mt-10 space-y-5">
          <SectionHeading
            title="You May Also Like"
            subtitle={
              category && allFromSameCategory
                ? `More items from ${category.name}.`
                : category
                  ? `More from ${category.name} and kitchen favourites.`
                  : 'More items from this category.'
            }
          />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {relatedProducts.map((related) => (
              <MenuProductCard key={related.id} product={related} className="h-full" />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
