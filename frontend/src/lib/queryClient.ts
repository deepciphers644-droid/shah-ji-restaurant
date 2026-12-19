import { QueryClient } from '@tanstack/react-query';
import { IMAGE_MANIFEST } from '../data/imageManifest';
import { getCategories, getProductById, getProducts } from '../services/menuService';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 10 * 60 * 1000,
      gcTime: 30 * 60 * 1000,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      retry: false,
    },
  },
});

export const menuKeys = {
  categories: ['menu', 'categories'] as const,
  products: ['menu', 'products'] as const,
  product: (id: string) => ['menu', 'product', id] as const,
  search: (query: string) => ['menu', 'search', query] as const,
};

let productDetailPagePromise: Promise<typeof import('../pages/ProductDetailPage')> | null = null;
const prefetchedProductIds = new Set<string>();
const prefetchedImageUrls = new Set<string>();

export function loadProductDetailPage() {
  if (!productDetailPagePromise) {
    productDetailPagePromise = import('../pages/ProductDetailPage');
  }
  return productDetailPagePromise;
}

function getBestPrefetchImageSrc(imageUrl: string): string {
  const meta = IMAGE_MANIFEST[imageUrl];
  if (!meta) return imageUrl;

  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
  const candidates = meta.srcSet.split(',').map((entry) => entry.trim().split(/\s+/));
  if (isMobile) {
    return candidates.find(([, w]) => w === '400w')?.[0] ?? imageUrl;
  }
  return candidates.find(([, w]) => w === '800w')?.[0] ?? imageUrl;
}

export function prefetchProductRoute(productId: string, imageUrl?: string) {
  if (!productId) return;

  // 1. Prefetch lazy route chunk once
  void loadProductDetailPage();

  // 2. Ensure menu catalog & product cache entries are warm
  if (!prefetchedProductIds.has(productId)) {
    prefetchedProductIds.add(productId);
    void queryClient.prefetchQuery({
      queryKey: menuKeys.categories,
      queryFn: getCategories,
    });
    void queryClient.prefetchQuery({
      queryKey: menuKeys.products,
      queryFn: () => getProducts(),
    });
    void queryClient.prefetchQuery({
      queryKey: menuKeys.product(productId),
      queryFn: () => getProductById(productId),
    });
  }

  // 3. Softly warm the sized WebP product photo for instant detail view
  if (imageUrl && typeof window !== 'undefined' && !prefetchedImageUrls.has(imageUrl)) {
    prefetchedImageUrls.add(imageUrl);
    const targetSrc = getBestPrefetchImageSrc(imageUrl);
    const img = new Image();
    img.decoding = 'async';
    img.src = targetSrc;
  }
}
