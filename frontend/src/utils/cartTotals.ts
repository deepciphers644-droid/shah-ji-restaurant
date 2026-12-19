import { restaurantConfig } from '../data/config';
import type { CartItem, Product, SavedLocation } from '../types';

export interface ResolvedOptionSelection {
  groupId: string;
  groupName: string;
  optionNames: string[];
  priceDelta: number;
}

export interface ResolvedCartLine {
  index: number;
  lineKey: string;
  item: CartItem;
  product: Product;
  productName: string;
  imageUrl?: string;
  available: boolean;
  isValid: boolean;
  unitPrice: number;
  lineTotal: number;
  selectedOptionDetails: ResolvedOptionSelection[];
}

export interface CartTotalsSummary {
  subtotal: number;
  activeItemCount: number;
  deliveryFee: number;
  taxRate: number;
  taxAmount: number;
  grandTotal: number;
  minimumOrder: number | null;
  belowMinimumOrder: boolean;
  minimumShortfall: number;
  hasUnavailableItems: boolean;
}

export function buildCartLineKey(item: Pick<CartItem, 'productId' | 'selectedOptions' | 'specialInstructions'>): string {
  const sortedKeys = Object.keys(item.selectedOptions).sort();
  const normalized: Record<string, string[]> = {};
  for (const key of sortedKeys) {
    normalized[key] = [...item.selectedOptions[key]].sort();
  }
  return `${item.productId}::${JSON.stringify(normalized)}::${item.specialInstructions.trim()}`;
}

export function calculateProductUnitPrice(
  product: Product,
  selectedOptions: Record<string, string[]>,
): number {
  const basePrice =
    typeof product.discountPrice === 'number' && product.discountPrice > 0
      ? product.discountPrice
      : product.basePrice;
  if (!product.optionGroups || product.optionGroups.length === 0) {
    return Math.max(0, Math.round(basePrice));
  }

  let optionDelta = 0;
  for (const group of product.optionGroups) {
    const selectedIds = selectedOptions[group.id] ?? [];
    for (const option of group.options) {
      if (selectedIds.includes(option.id)) {
        optionDelta += option.priceDelta;
      }
    }
  }
  return Math.max(0, Math.round(basePrice + optionDelta));
}

export function resolveOptionSelections(
  product: Product,
  selectedOptions: Record<string, string[]>,
): ResolvedOptionSelection[] {
  if (!product.optionGroups) return [];

  const details: ResolvedOptionSelection[] = [];
  for (const group of product.optionGroups) {
    const selectedIds = selectedOptions[group.id] ?? [];
    if (selectedIds.length === 0) continue;

    const matchedOptions = group.options.filter((opt) => selectedIds.includes(opt.id));
    if (matchedOptions.length === 0) continue;

    details.push({
      groupId: group.id,
      groupName: group.name,
      optionNames: matchedOptions.map((opt) => opt.name),
      priceDelta: matchedOptions.reduce((sum, opt) => sum + opt.priceDelta, 0),
    });
  }
  return details;
}

export function resolveCartLines(
  items: CartItem[],
  products: Product[],
): ResolvedCartLine[] {
  const productMap = new Map(products.map((p) => [p.id, p]));
  const resolved: ResolvedCartLine[] = [];

  items.forEach((item, index) => {
    const product = productMap.get(item.productId);
    if (!product) {
      // Stale items missing from menu are omitted cleanly without synthetic fallback names
      return;
    }

    const missingRequired = Boolean(
      product.optionGroups?.some(
        (group) => group.required && (item.selectedOptions[group.id]?.length ?? 0) === 0,
      ),
    );
    const computedUnitPrice = calculateProductUnitPrice(product, item.selectedOptions);
    const available = product.available && !missingRequired;

    resolved.push({
      index,
      lineKey: buildCartLineKey(item),
      item,
      product,
      productName: product.name,
      imageUrl: product.imageUrl,
      available,
      isValid: available,
      unitPrice: computedUnitPrice,
      lineTotal: computedUnitPrice * item.qty,
      selectedOptionDetails: resolveOptionSelections(product, item.selectedOptions),
    });
  });

  return resolved;
}

export function computeCartTotals(
  lines: ResolvedCartLine[],
  location: SavedLocation | null,
): CartTotalsSummary {
  const activeLines = lines.filter((line) => line.available);
  const subtotal = activeLines.reduce((sum, line) => sum + line.lineTotal, 0);
  const activeItemCount = activeLines.reduce((sum, line) => sum + line.item.qty, 0);
  const deliveryFee =
    activeLines.length > 0 && location?.orderType === 'delivery'
      ? Math.max(0, location.deliveryFee)
      : 0;
  const taxRate = restaurantConfig.taxRate > 0 ? restaurantConfig.taxRate : 0;
  const taxAmount = taxRate > 0 ? Math.round(subtotal * taxRate) : 0;
  const grandTotal = subtotal + deliveryFee + taxAmount;
  const minimumOrder = restaurantConfig.minimumOrder;
  const belowMinimumOrder =
    typeof minimumOrder === 'number' && minimumOrder > 0 && subtotal < minimumOrder;
  const minimumShortfall = belowMinimumOrder ? minimumOrder - subtotal : 0;
  const hasUnavailableItems = lines.some((line) => !line.available);

  return {
    subtotal,
    activeItemCount,
    deliveryFee,
    taxRate,
    taxAmount,
    grandTotal,
    minimumOrder,
    belowMinimumOrder,
    minimumShortfall,
    hasUnavailableItems,
  };
}
