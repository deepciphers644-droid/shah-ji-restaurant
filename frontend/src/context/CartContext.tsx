import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { CartItem } from '../types';
import { buildCartLineKey, calculateProductUnitPrice } from '../utils/cartTotals';
import { safeReadStorage, safeWriteStorage } from '../utils/validators';
import { useCatalog } from './CatalogContext';
import { useToastContext } from './ToastContext';

const CART_STORAGE_KEY = 'shag_cart_v1';

function isValidCartArray(value: unknown): value is CartItem[] {
  if (!Array.isArray(value)) return false;
  return value.every(
    (item) =>
      item &&
      typeof item === 'object' &&
      typeof (item as CartItem).productId === 'string' &&
      typeof (item as CartItem).qty === 'number' &&
      (item as CartItem).qty > 0 &&
      typeof (item as CartItem).unitPrice === 'number' &&
      typeof (item as CartItem).specialInstructions === 'string' &&
      typeof (item as CartItem).selectedOptions === 'object' &&
      (item as CartItem).selectedOptions !== null,
  );
}

interface CartContextValue {
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  isDrawerOpen: boolean;
  highlightedLineKey: string | null;
  badgeBumpTick: number;
  openDrawer: () => void;
  closeDrawer: () => void;
  addItem: (item: CartItem, options?: { openDrawer?: boolean }) => void;
  updateQty: (index: number, qty: number) => void;
  removeItem: (index: number) => CartItem | null;
  restoreItem: (item: CartItem, index?: number) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
  const { showToast } = useToastContext();
  const { products: catalogProducts, syncedFromServer } = useCatalog();
  const staleToastShownRef = useRef(false);
  const highlightTimerRef = useRef<number | null>(null);

  const [items, setItems] = useState<CartItem[]>(() =>
    safeReadStorage<CartItem[]>(CART_STORAGE_KEY, [], isValidCartArray),
  );

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [highlightedLineKey, setHighlightedLineKey] = useState<string | null>(null);
  const [badgeBumpTick, setBadgeBumpTick] = useState(0);

  // Reconcile persisted cart items only after the live catalog has synced from the server
  // so Admin-created products are never stripped on initial load before /api/catalog/menu resolves.
  useEffect(() => {
    if (!syncedFromServer || items.length === 0) return;

    const productMap = new Map(catalogProducts.map((p) => [p.id, p]));
    let removedAny = false;
    let priceChanged = false;
    const cleaned: CartItem[] = [];

    for (const item of items) {
      const product = productMap.get(item.productId);
      if (!product) {
        removedAny = true;
        continue;
      }
      const liveUnitPrice = calculateProductUnitPrice(product, item.selectedOptions);
      if (liveUnitPrice !== item.unitPrice) {
        priceChanged = true;
        cleaned.push({ ...item, unitPrice: liveUnitPrice });
      } else {
        cleaned.push(item);
      }
    }

    if (!removedAny && !priceChanged) return;

    safeWriteStorage(CART_STORAGE_KEY, cleaned);
    setItems(cleaned);

    if (removedAny && !staleToastShownRef.current) {
      staleToastShownRef.current = true;
      showToast('Some items were removed because they are no longer on the menu.', 'info');
    }
    if (priceChanged) {
      showToast('Some prices in your cart have been updated.', 'info');
    }
  }, [items, catalogProducts, syncedFromServer, showToast]);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  const openDrawer = useCallback(() => setIsDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setIsDrawerOpen(false), []);

  const persist = useCallback((next: CartItem[]) => {
    setItems(next);
    safeWriteStorage(CART_STORAGE_KEY, next);
  }, []);

  const addItem = useCallback(
    (incoming: CartItem, options?: { openDrawer?: boolean }) => {
      const product = catalogProducts.find((p) => p.id === incoming.productId);
      if (!product || !product.available) {
        return;
      }
      const missingRequired = Boolean(
        product.optionGroups?.some(
          (group) => group.required && (incoming.selectedOptions[group.id]?.length ?? 0) === 0,
        ),
      );
      if (missingRequired) {
        return;
      }

      const verifiedUnitPrice = calculateProductUnitPrice(product, incoming.selectedOptions);
      const normalizedIncoming: CartItem = {
        ...incoming,
        qty: Math.max(1, Math.round(incoming.qty)),
        specialInstructions: incoming.specialInstructions.trim(),
        unitPrice: verifiedUnitPrice,
      };

      const incomingLineKey = buildCartLineKey(normalizedIncoming);

      setItems((prev) => {
        const matchIndex = prev.findIndex(
          (existing) => buildCartLineKey(existing) === incomingLineKey,
        );
        let next: CartItem[];
        if (matchIndex >= 0) {
          next = prev.map((entry, idx) =>
            idx === matchIndex
              ? { ...entry, qty: entry.qty + normalizedIncoming.qty, unitPrice: verifiedUnitPrice }
              : entry,
          );
        } else {
          next = [...prev, normalizedIncoming];
        }
        safeWriteStorage(CART_STORAGE_KEY, next);
        return next;
      });

      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
      setHighlightedLineKey(incomingLineKey);
      highlightTimerRef.current = window.setTimeout(() => {
        setHighlightedLineKey(null);
        highlightTimerRef.current = null;
      }, 1200);

      setBadgeBumpTick((tick) => tick + 1);
      if (options?.openDrawer ?? true) {
        setIsDrawerOpen(true);
      }
    },
    [catalogProducts],
  );

  const updateQty = useCallback((index: number, qty: number) => {
    setItems((prev) => {
      const next =
        qty <= 0
          ? prev.filter((_, idx) => idx !== index)
          : prev.map((item, idx) => (idx === index ? { ...item, qty } : item));
      safeWriteStorage(CART_STORAGE_KEY, next);
      return next;
    });
  }, []);

  const removeItem = useCallback(
    (index: number): CartItem | null => {
      const target = items[index] ?? null;
      if (!target) return null;
      setItems((prev) => {
        const next = prev.filter((_, idx) => idx !== index);
        safeWriteStorage(CART_STORAGE_KEY, next);
        return next;
      });
      return target;
    },
    [items],
  );

  const restoreItem = useCallback((item: CartItem, index?: number) => {
    setItems((prev) => {
      const next = [...prev];
      const safeIndex =
        typeof index === 'number' && index >= 0 && index <= next.length
          ? index
          : next.length;
      next.splice(safeIndex, 0, item);
      safeWriteStorage(CART_STORAGE_KEY, next);
      return next;
    });
  }, []);

  const clearCart = useCallback(() => {
    persist([]);
  }, [persist]);

  const itemCount = useMemo(
    () => items.reduce((sum, item) => sum + item.qty, 0),
    [items],
  );

  const subtotal = useMemo(() => {
    const productMap = new Map(catalogProducts.map((p) => [p.id, p]));
    return items.reduce((sum, item) => {
      const product = productMap.get(item.productId);
      if (!product || !product.available) return sum;
      return sum + item.qty * calculateProductUnitPrice(product, item.selectedOptions);
    }, 0);
  }, [items, catalogProducts]);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      itemCount,
      subtotal,
      isDrawerOpen,
      highlightedLineKey,
      badgeBumpTick,
      openDrawer,
      closeDrawer,
      addItem,
      updateQty,
      removeItem,
      restoreItem,
      clearCart,
    }),
    [
      items,
      itemCount,
      subtotal,
      isDrawerOpen,
      highlightedLineKey,
      badgeBumpTick,
      openDrawer,
      closeDrawer,
      addItem,
      updateQty,
      removeItem,
      restoreItem,
      clearCart,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCartContext(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCartContext must be used within CartProvider');
  }
  return ctx;
}
