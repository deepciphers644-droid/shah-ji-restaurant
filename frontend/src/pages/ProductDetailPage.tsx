import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ProductDetailTemplate } from '../components/menu';
import { Card, Skeleton } from '../components/ui';
import { useCart, useToast } from '../hooks';
import { menuKeys } from '../lib/queryClient';
import { getCategories, getProductById, getProducts } from '../services/menuService';
import type { OptionGroup, Product } from '../types';
import { calculateProductUnitPrice } from '../utils/cartUtils';

function getInitialOptionSelections(groups?: OptionGroup[]): Record<string, string[]> {
  if (!groups) return {};
  const defaults: Record<string, string[]> = {};
  for (const group of groups) {
    if (group.type === 'single' && group.required && group.options.length > 0) {
      defaults[group.id] = [group.options[0].id];
    } else {
      defaults[group.id] = [];
    }
  }
  return defaults;
}

export function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { addItem } = useCart();
  const { showToast } = useToast();

  const { data: product = null, isLoading: productLoading } = useQuery({
    queryKey: menuKeys.product(id ?? ''),
    queryFn: () => (id ? getProductById(id) : Promise.resolve(null)),
    enabled: Boolean(id),
  });
  const { data: categories = [], isLoading: categoriesLoading } = useQuery({
    queryKey: menuKeys.categories,
    queryFn: getCategories,
  });
  const { data: allProducts = [], isLoading: allProductsLoading } = useQuery({
    queryKey: menuKeys.products,
    queryFn: () => getProducts(),
  });

  const loading = productLoading || categoriesLoading || allProductsLoading;

  const category = useMemo(
    () => (product ? categories.find((c) => c.slug === product.categorySlug) ?? null : null),
    [categories, product],
  );

  const [selectedOptions, setSelectedOptions] = useState<Record<string, string[]>>(() =>
    getInitialOptionSelections(product?.optionGroups),
  );
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [qty, setQty] = useState(1);
  const [validationAttempted, setValidationAttempted] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    setQty(1);
    setSpecialInstructions('');
    setValidationAttempted(false);
    setSelectedOptions(getInitialOptionSelections(product?.optionGroups));
  }, [id, product?.id]);

  const hasDiscount =
    Boolean(product) &&
    typeof product?.discountPrice === 'number' &&
    product.discountPrice < product.basePrice;

  const unitPrice = useMemo(() => {
    if (!product) return 0;
    return calculateProductUnitPrice(product, selectedOptions);
  }, [product, selectedOptions]);

  const optionDelta = useMemo(() => {
    if (!product) return 0;
    const base = product.discountPrice ?? product.basePrice;
    return unitPrice - base;
  }, [product, unitPrice]);

  const totalPrice = unitPrice * qty;

  const missingRequiredGroupIds = useMemo(() => {
    if (!product?.optionGroups) return new Set<string>();
    const missing = new Set<string>();
    for (const group of product.optionGroups) {
      if (group.required && (selectedOptions[group.id]?.length ?? 0) === 0) {
        missing.add(group.id);
      }
    }
    return missing;
  }, [product, selectedOptions]);

  // Related products: prefer same category first, fill up to 4 cards if category has fewer
  const { relatedProducts, allFromSameCategory } = useMemo(() => {
    if (!product) return { relatedProducts: [] as Product[], allFromSameCategory: true };
    const sameCategory = allProducts.filter(
      (item) => item.id !== product.id && item.categorySlug === product.categorySlug,
    );
    if (sameCategory.length >= 4) {
      return {
        relatedProducts: sameCategory.slice(0, 4),
        allFromSameCategory: true,
      };
    }
    const usedIds = new Set<string>([product.id, ...sameCategory.map((item) => item.id)]);
    const fallback = allProducts.filter((item) => !usedIds.has(item.id) && item.available);
    const combined = [...sameCategory, ...fallback].slice(0, 4);
    return {
      relatedProducts: combined,
      allFromSameCategory: sameCategory.length === combined.length,
    };
  }, [allProducts, product]);

  const handleSingleChange = (groupId: string, optionId: string) => {
    setSelectedOptions((prev) => ({
      ...prev,
      [groupId]: [optionId],
    }));
  };

  const handleMultiToggle = (groupId: string, optionId: string) => {
    setSelectedOptions((prev) => {
      const current = prev[groupId] ?? [];
      const exists = current.includes(optionId);
      const next = exists ? current.filter((val) => val !== optionId) : [...current, optionId];
      return {
        ...prev,
        [groupId]: next,
      };
    });
  };

  const handleAddToCart = () => {
    if (!product || !product.available) return;

    setValidationAttempted(true);
    if (missingRequiredGroupIds.size > 0) {
      showToast('Please select all required options before adding to cart.', 'error');
      return;
    }

    addItem({
      productId: product.id,
      qty,
      selectedOptions,
      specialInstructions: specialInstructions.trim(),
      unitPrice,
    });
    showToast(`${qty} × ${product.name} added to cart`, 'success');
  };

  if (loading) {
    return (
      <div className="w-full max-w-[1100px] mx-auto -mt-2 sm:-mt-6 md:-mt-10 -mb-4 sm:-mb-6 md:-mb-8">
        <Skeleton className="h-5 w-44 mb-5" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8 items-stretch">
          <Skeleton className="w-full aspect-[4/3] sm:max-h-[380px] md:max-h-none md:aspect-auto md:h-[520px] lg:h-[clamp(560px,70vh,640px)] rounded-card" />
          <div className="p-5 sm:p-7 rounded-card border border-border bg-surface flex flex-col justify-between md:h-[520px] lg:h-[clamp(560px,70vh,640px)]">
            <div className="space-y-4">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-9 w-3/4" />
              <Skeleton className="h-8 w-28" />
              <Skeleton className="h-16 w-full rounded-input" />
              <Skeleton className="h-20 w-full rounded-input" />
            </div>
            <Skeleton className="h-12 w-full rounded-pill" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="w-full max-w-[1100px] mx-auto -mt-2 sm:-mt-6 md:-mt-10 -mb-4 sm:-mb-6 md:-mb-8">
        <Card className="max-w-xl mx-auto p-8 text-center space-y-4">
          <h1 className="font-display text-ink">Item Not Found</h1>
          <p className="text-body">
            The menu item you are looking for could not be found.
          </p>
          <div className="flex justify-center gap-3">
            <Link
              to="/menu"
              className="inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 rounded-pill bg-primary text-on-primary text-sm font-bold hover:bg-primary-dark transition-colors"
            >
              Browse Menu
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <ProductDetailTemplate
      product={product}
      category={category}
      relatedProducts={relatedProducts}
      allFromSameCategory={allFromSameCategory}
      unitPrice={unitPrice}
      hasDiscount={hasDiscount}
      optionDelta={optionDelta}
      totalPrice={totalPrice}
      qty={qty}
      onQtyChange={setQty}
      selectedOptions={selectedOptions}
      onSingleOptionChange={handleSingleChange}
      onMultiOptionToggle={handleMultiToggle}
      missingRequiredGroupIds={missingRequiredGroupIds}
      validationAttempted={validationAttempted}
      specialInstructions={specialInstructions}
      onSpecialInstructionsChange={setSpecialInstructions}
      onAddToCart={handleAddToCart}
      onBack={() => navigate(-1)}
    />
  );
}
