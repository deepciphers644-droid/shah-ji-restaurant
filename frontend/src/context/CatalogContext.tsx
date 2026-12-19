import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { categories as seedCategories, products as seedProducts } from '../data/menu';
import { apiUrl } from '../lib/apiClient';
import { queryClient } from '../lib/queryClient';
import { getSocket } from '../lib/socketClient';
import { invalidateCatalogCache } from '../services/menuService';
import type { Category, Product } from '../types';
import type { AdminBranch, AdminDeliveryZone, AdminPromotion } from '../types/admin';

interface CatalogContextValue {
  categories: Category[];
  products: Product[];
  promotions: AdminPromotion[];
  zones: AdminDeliveryZone[];
  branches: AdminBranch[];
  syncedFromServer: boolean;
  zonesSynced: boolean;
  branchesSynced: boolean;
  refreshCatalog: () => Promise<void>;
}

const CatalogContext = createContext<CatalogContextValue | null>(null);

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [categories, setCategories] = useState<Category[]>(seedCategories);
  const [products, setProducts] = useState<Product[]>(seedProducts);
  const [promotions, setPromotions] = useState<AdminPromotion[]>([]);
  const [zones, setZones] = useState<AdminDeliveryZone[]>([]);
  const [branches, setBranches] = useState<AdminBranch[]>([]);
  const [syncedFromServer, setSyncedFromServer] = useState(false);
  const [zonesSynced, setZonesSynced] = useState(false);
  const [branchesSynced, setBranchesSynced] = useState(false);

  const refreshCatalog = useCallback(async () => {
    try {
      const [menuRes, zonesRes, branchesRes] = await Promise.all([
        fetch(apiUrl('/api/catalog/menu')),
        fetch(apiUrl('/api/catalog/zones')).catch(() => null),
        fetch(apiUrl('/api/catalog/branches')).catch(() => null),
      ]);

      if (menuRes.ok) {
        const json = (await menuRes.json()) as {
          data?: {
            categories?: {
              id: string;
              slug: string;
              name: string;
              imageUrl?: string;
              isActive?: boolean;
            }[];
            products?: Product[];
            promotions?: AdminPromotion[];
          };
        };
        if (json.data?.categories?.length) {
          setCategories(
            json.data.categories
              .filter((c) => c.isActive !== false)
              .map((c) => ({
                id: c.id,
                slug: c.slug,
                name: c.name,
                imageLabel: c.name,
                imageUrl: c.imageUrl,
              })),
          );
        }
        if (json.data?.products?.length) {
          setProducts(
            json.data.products.map((p) => ({
              ...p,
              image: p.image || p.name,
            })),
          );
        }
        if (Array.isArray(json.data?.promotions)) {
          setPromotions(json.data.promotions);
        }
        setSyncedFromServer(true);
      }

      if (zonesRes && zonesRes.ok) {
        const zonesJson = (await zonesRes.json()) as {
          data?: AdminDeliveryZone[];
        };
        if (Array.isArray(zonesJson.data)) {
          setZones(zonesJson.data);
          setZonesSynced(true);
        }
      }

      if (branchesRes && branchesRes.ok) {
        const branchesJson = (await branchesRes.json()) as {
          data?: AdminBranch[];
        };
        if (Array.isArray(branchesJson.data)) {
          setBranches(branchesJson.data);
          setBranchesSynced(true);
        }
      }
    } catch {
      // Fall back to bundled seed data gracefully
    }
  }, []);

  useEffect(() => {
    void refreshCatalog();

    const socket = getSocket();
    const handleUpdate = () => {
      invalidateCatalogCache();
      void queryClient.invalidateQueries({ queryKey: ['menu'] });
      void refreshCatalog();
    };
    socket.on('catalog:updated', handleUpdate);
    return () => {
      socket.off('catalog:updated', handleUpdate);
    };
  }, [refreshCatalog]);

  const value = useMemo(
    () => ({
      categories,
      products,
      promotions,
      zones,
      branches,
      syncedFromServer,
      zonesSynced,
      branchesSynced,
      refreshCatalog,
    }),
    [
      categories,
      products,
      promotions,
      zones,
      branches,
      syncedFromServer,
      zonesSynced,
      branchesSynced,
      refreshCatalog,
    ],
  );

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export function useCatalog(): CatalogContextValue {
  const ctx = useContext(CatalogContext);
  if (!ctx) throw new Error('useCatalog must be used inside CatalogProvider');
  return ctx;
}
