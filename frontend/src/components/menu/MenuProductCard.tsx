import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart, useToast } from '../../hooks';
import { prefetchProductRoute } from '../../lib/queryClient';
import type { Product } from '../../types';
import { formatPKR } from '../../utils/formatPKR';
import { AddButton, Badge, Card, OptimizedImage } from '../ui';

interface MenuProductCardProps {
  product: Product;
  className?: string;
  subCategoryLabel?: string;
}

const CATEGORY_DISPLAY_FALLBACK: Record<string, string> = {
  'hot-deals': 'Hot Deal',
  'regular-pizza': 'Regular Pizza',
  'crust-pizza': 'Crust Pizza',
  'sha-g-special-pizza': 'Special Pizza',
  'bbq-menu': 'BBQ',
  'bbq-shawarmas': 'BBQ Shawarma',
  'bbq-paratha-rolls': 'Paratha Roll',
  'bbq-platters': 'BBQ Platter',
  fries: 'Fries',
  'grill-rolls': 'Grill Roll',
  'sides-and-extras': 'Sides',
  'round-burgers': 'Burger',
  'long-burgers': 'Long Burger',
  sandwiches: 'Sandwich',
  shawarma: 'Shawarma',
  'shawarma-platters': 'Platter',
  'paratha-wraps': 'Paratha Wrap',
  drinks: 'Drinks',
};

export function MenuProductCard({
  product,
  className = '',
  subCategoryLabel,
}: MenuProductCardProps) {
  const navigate = useNavigate();
  const { addItem } = useCart();
  const { showToast } = useToast();
  const [imgFailed, setImgFailed] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const addedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (addedTimerRef.current !== null) {
        window.clearTimeout(addedTimerRef.current);
      }
    };
  }, []);

  const hasRequiredOptions = Boolean(product.optionGroups?.some((group) => group.required));
  const hasPriceOptions = Boolean(
    product.optionGroups?.some((group) =>
      group.options.some((option) => option.priceDelta !== 0),
    ),
  );

  const effectivePrice = product.discountPrice ?? product.basePrice;
  const hasDiscount =
    typeof product.discountPrice === 'number' && product.discountPrice < product.basePrice;
  const discountPercent = hasDiscount
    ? Math.round(((product.basePrice - effectivePrice) / product.basePrice) * 100)
    : 0;

  const productDetailPath = `/product/${product.id}`;

  const handlePrefetch = () => {
    prefetchProductRoute(product.id, product.imageUrl);
  };

  const openProductDetail = () => {
    navigate(productDetailPath);
  };

  const handleAddClick = () => {
    if (!product.available) {
      return;
    }

    if (hasRequiredOptions) {
      openProductDetail();
      return;
    }

    addItem(
      {
        productId: product.id,
        qty: 1,
        selectedOptions: {},
        specialInstructions: '',
        unitPrice: effectivePrice,
      },
      { openDrawer: false },
    );
    showToast('Added to cart', 'success');

    if (addedTimerRef.current !== null) {
      window.clearTimeout(addedTimerRef.current);
    }
    setJustAdded(true);
    addedTimerRef.current = window.setTimeout(() => {
      setJustAdded(false);
      addedTimerRef.current = null;
    }, 1100);
  };

  const showRealImage = Boolean(product.imageUrl && !imgFailed);
  const categoryLabel = CATEGORY_DISPLAY_FALLBACK[product.categorySlug] ?? 'Sha G Kitchen';

  return (
    <Card
      onClick={(e) => {
        if (e.defaultPrevented) return;
        const target = e.target as HTMLElement | null;
        if (target?.closest('button, a')) return;
        openProductDetail();
      }}
      onMouseEnter={handlePrefetch}
      onTouchStart={handlePrefetch}
      onFocus={handlePrefetch}
      className={`group relative flex flex-col overflow-hidden min-w-0 cursor-pointer transition-[transform,box-shadow] duration-300 ease-out motion-safe:hover:scale-[1.03] motion-safe:hover:-translate-y-1 hover:shadow-card-hover hover:z-10 ${!product.available ? 'opacity-80' : ''} ${className}`}
    >
      <Link
        to={productDetailPath}
        aria-label={`View ${product.name}`}
        className="block relative aspect-[4/3] w-full overflow-hidden bg-cream cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset"
      >
        {showRealImage ? (
          <OptimizedImage
            src={product.imageUrl!}
            alt={product.name}
            sizes="(max-width: 639px) 46vw, (max-width: 1023px) 30vw, 270px"
            placeholderStyle="shimmer"
            onError={() => setImgFailed(true)}
            className="w-full h-full"
            imgClassName="w-full h-full object-cover object-center transition-transform duration-300 ease-out group-hover:scale-[1.04]"
          />
        ) : (
          <div
            className="w-full h-full flex flex-col items-start justify-end p-3 sm:p-4 text-left select-none transition-transform duration-300 ease-out motion-safe:group-hover:scale-[1.04]"
            style={{
              background:
                'linear-gradient(145deg, var(--color-ink) 0%, color-mix(in oklab, var(--color-primary-dark) 55%, var(--color-ink)) 100%)',
            }}
          >
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.16em] text-warning">
              Sha G Menu
            </span>
            <span className="font-display text-lg sm:text-2xl tracking-tight text-on-primary uppercase leading-none mt-1 truncate max-w-full">
              {categoryLabel}
            </span>
          </div>
        )}

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-ink/45 to-transparent"
        />

        {product.badge ? (
          <div className="absolute top-2.5 left-2.5 sm:top-3 sm:left-3">
            <Badge variant={product.badge} />
          </div>
        ) : (
          hasDiscount &&
          discountPercent > 0 && (
            <div className="absolute top-2.5 left-2.5 sm:top-3 sm:left-3">
              <Badge variant="best-seller">{discountPercent}% OFF</Badge>
            </div>
          )
        )}
      </Link>

      <div className="p-3 flex-1 flex flex-col gap-3 min-w-0">
        <div className="space-y-1 min-w-0">
          {subCategoryLabel && (
            <span className="inline-block text-[10px] sm:text-[11px] font-bold uppercase tracking-wide text-primary bg-primary-soft px-2 py-0.5 rounded-pill">
              {subCategoryLabel}
            </span>
          )}
          <h3 className="font-display text-lg sm:text-[21px] leading-[1.2] tracking-tight text-ink uppercase group-hover:text-primary transition-colors line-clamp-2">
            <Link
              to={productDetailPath}
              className="rounded-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
            >
              {product.name}
            </Link>
          </h3>
        </div>

        <div className="mt-auto space-y-1.5 min-w-0">
          {!product.available && (
            <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wide text-danger">
              Temporarily Unavailable
            </p>
          )}

          <div className="flex items-center justify-between gap-3 min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 min-w-0 flex-1">
              <div className="flex items-baseline gap-1 flex-wrap min-w-0">
                {hasPriceOptions && (
                  <span className="text-[11px] sm:text-xs font-medium text-muted">from</span>
                )}
                <span className="font-display text-xl sm:text-2xl leading-none tracking-tight text-primary tabular-nums">
                  {formatPKR(effectivePrice)}
                </span>
              </div>

              {hasDiscount && (
                <span className="text-[11px] sm:text-xs text-muted line-through tabular-nums">
                  {formatPKR(product.basePrice)}
                </span>
              )}
            </div>

            <AddButton
              added={justAdded}
              disabled={!product.available}
              aria-label="Add to cart"
              title={
                !product.available
                  ? 'Temporarily Unavailable'
                  : hasRequiredOptions
                    ? 'Select required options'
                    : 'Add to cart'
              }
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleAddClick();
              }}
            />
          </div>
        </div>
      </div>
    </Card>
  );
}
