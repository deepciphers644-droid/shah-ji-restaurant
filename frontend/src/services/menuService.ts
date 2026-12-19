import { apiUrl } from '../lib/apiClient';
import { categories as seedCategories, products as seedProducts } from '../data/menu';
import type { Category, Product } from '../types';

interface RemoteCatalog {
  categories: Category[];
  products: Product[];
}

let cachedCatalog: RemoteCatalog | null = null;
let cachedAt = 0;
const CACHE_TTL_MS = 10_000;

async function fetchCatalog(): Promise<RemoteCatalog> {
  if (cachedCatalog && Date.now() - cachedAt < CACHE_TTL_MS) {
    return cachedCatalog;
  }
  try {
    const res = await fetch(apiUrl('/api/catalog/menu'));
    if (!res.ok) throw new Error('Catalog fetch failed');
    const json = (await res.json()) as {
      data?: {
        categories?: { id: string; slug: string; name: string; imageUrl?: string; isActive?: boolean }[];
        products?: Product[];
      };
    };
    const cats: Category[] = (json.data?.categories ?? seedCategories)
      .filter((c) => ('isActive' in c ? c.isActive !== false : true))
      .map((c) => ({
        id: c.id,
        slug: c.slug,
        name: c.name,
        imageLabel: c.name,
        imageUrl: c.imageUrl,
      }));
    const prods: Product[] = (json.data?.products ?? seedProducts).map((p) => ({
      ...p,
      image: p.image || p.name,
    }));
    cachedCatalog = { categories: cats, products: prods };
    cachedAt = Date.now();
    return cachedCatalog;
  } catch {
    return { categories: [...seedCategories], products: [...seedProducts] };
  }
}

export function invalidateCatalogCache(): void {
  cachedCatalog = null;
  cachedAt = 0;
}

export async function getCategories(): Promise<Category[]> {
  const { categories } = await fetchCatalog();
  return [...categories];
}

export async function getProducts(categorySlug?: string): Promise<Product[]> {
  const { products } = await fetchCatalog();
  if (!categorySlug) {
    return [...products];
  }
  return products.filter((item) => item.categorySlug === categorySlug);
}

export async function getProductById(id: string): Promise<Product | null> {
  const { products } = await fetchCatalog();
  return products.find((item) => item.id === id) ?? null;
}

export async function searchProducts(query: string): Promise<Product[]> {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return [];
  }
  const { categories, products } = await fetchCatalog();
  const categoryNameBySlug = new Map(
    categories.map((c) => [c.slug, c.name.toLowerCase()]),
  );
  return products.filter((item) => {
    const categoryName = categoryNameBySlug.get(item.categorySlug) ?? '';
    return (
      item.name.toLowerCase().includes(normalized) ||
      item.description.toLowerCase().includes(normalized) ||
      item.categorySlug.toLowerCase().includes(normalized) ||
      categoryName.includes(normalized)
    );
  });
}

export async function getFeaturedProducts(limit = 6): Promise<Product[]> {
  const { products } = await fetchCatalog();
  const flagged = products.filter((item) => item.badge && item.available);
  return flagged.slice(0, limit);
}
