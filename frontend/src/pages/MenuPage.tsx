import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { HotDealsGrid, MenuHeroSlider, MenuProductCard, SectionBanner } from '../components/menu';
import {
  Button,
  Card,
  Chip,
  Input,
  ProductCardSkeleton,
  Skeleton,
} from '../components/ui';
import { menuKeys } from '../lib/queryClient';
import { getCategories, getProducts } from '../services/menuService';
import type { Product } from '../types';

const PIZZA_SUBCATEGORY_SLUGS = [
  'regular-pizza',
  'crust-pizza',
  'sha-g-special-pizza',
] as const;

const BBQ_SUBCATEGORY_SLUGS = [
  'bbq-menu',
  'bbq-shawarmas',
  'bbq-paratha-rolls',
  'bbq-platters',
] as const;

const BURGERS_SUBCATEGORY_SLUGS = [
  'round-burgers',
  'long-burgers',
] as const;

const SHAWARMA_SUBCATEGORY_SLUGS = [
  'shawarma',
  'shawarma-platters',
] as const;

const ROLLS_WRAPS_SUBCATEGORY_SLUGS = [
  'grill-rolls',
  'paratha-wraps',
] as const;

const SANDWICHES_SUBCATEGORY_SLUGS = ['sandwiches'] as const;

const FRIES_SIDES_SUBCATEGORY_SLUGS = [
  'fries',
  'sides-and-extras',
] as const;

const DRINKS_SUBCATEGORY_SLUGS = ['drinks'] as const;

const SUBCATEGORY_FALLBACK_NAMES: Record<string, string> = {
  'regular-pizza': 'Regular Pizza',
  'crust-pizza': 'Crust Pizza',
  'sha-g-special-pizza': 'Sha G Special Pizza',
  'bbq-menu': 'BBQ Menu',
  'bbq-shawarmas': 'BBQ Shawarmas',
  'bbq-paratha-rolls': 'BBQ Paratha Rolls',
  'bbq-platters': 'BBQ Platters',
  'round-burgers': 'Round Burgers',
  'long-burgers': 'Long Burgers',
  shawarma: 'Shawarma',
  'shawarma-platters': 'Shawarma Platters',
  'grill-rolls': 'Grill Rolls',
  'paratha-wraps': 'Paratha Wraps',
  sandwiches: 'Sandwiches',
  fries: 'Fries',
  'sides-and-extras': 'Sides & Extras',
  drinks: 'Drinks',
};

type BannerGroupSlug =
  | 'hot-deals'
  | 'pizza'
  | 'bbq'
  | 'burgers'
  | 'shawarma'
  | 'rolls-wraps'
  | 'sandwiches'
  | 'fries-sides'
  | 'drinks';

type FilterableBannerSlug = Exclude<
  BannerGroupSlug,
  'hot-deals' | 'sandwiches' | 'drinks'
>;

interface CombinedGroupConfig {
  slug: BannerGroupSlug;
  name: string;
  tagline: string; // Placeholder copy pending client approval
  art: string;
  subCategorySlugs: readonly string[];
  hasSubFilter: boolean;
}

const BANNER_GROUP_CONFIGS: readonly CombinedGroupConfig[] = [
  {
    slug: 'hot-deals',
    name: 'Hot Deals',
    tagline: 'Big savings, big flavour', // Placeholder tagline pending client approval
    art: '/images/sections/hot-deals.png',
    subCategorySlugs: ['hot-deals'],
    hasSubFilter: false,
  },
  {
    slug: 'pizza',
    name: 'Pizza',
    tagline: 'Fresh from the oven', // Placeholder tagline pending client approval
    art: '/images/sections/pizza.png',
    subCategorySlugs: PIZZA_SUBCATEGORY_SLUGS,
    hasSubFilter: true,
  },
  {
    slug: 'bbq',
    name: 'BBQ',
    tagline: 'Fired up and ready', // Placeholder tagline pending client approval
    art: '/images/sections/bbq.png',
    subCategorySlugs: BBQ_SUBCATEGORY_SLUGS,
    hasSubFilter: true,
  },
  {
    slug: 'burgers',
    name: 'Burgers',
    tagline: 'Stacked and juicy', // Placeholder tagline pending client approval
    art: '/images/sections/burgers.png',
    subCategorySlugs: BURGERS_SUBCATEGORY_SLUGS,
    hasSubFilter: true,
  },
  {
    slug: 'shawarma',
    name: 'Shawarma',
    tagline: 'Wrapped fresh', // Placeholder tagline pending client approval
    art: '/images/sections/shawarma.png',
    subCategorySlugs: SHAWARMA_SUBCATEGORY_SLUGS,
    hasSubFilter: true,
  },
  {
    slug: 'rolls-wraps',
    name: 'Rolls & Wraps',
    tagline: 'Rolled to order', // Placeholder tagline pending client approval
    art: '/images/sections/rolls-wraps.png',
    subCategorySlugs: ROLLS_WRAPS_SUBCATEGORY_SLUGS,
    hasSubFilter: true,
  },
  {
    slug: 'sandwiches',
    name: 'Sandwiches',
    tagline: 'Between two slices', // Placeholder tagline pending client approval
    art: '/images/sections/sandwiches.png',
    subCategorySlugs: SANDWICHES_SUBCATEGORY_SLUGS,
    hasSubFilter: false,
  },
  {
    slug: 'fries-sides',
    name: 'Fries & Sides',
    tagline: 'Crispy sides', // Placeholder tagline pending client approval
    art: '/images/sections/fries-sides.png',
    subCategorySlugs: FRIES_SIDES_SUBCATEGORY_SLUGS,
    hasSubFilter: true,
  },
  {
    slug: 'drinks',
    name: 'Drinks',
    tagline: 'Stay refreshed', // Placeholder tagline pending client approval
    art: '/images/sections/drinks.png',
    subCategorySlugs: DRINKS_SUBCATEGORY_SLUGS,
    hasSubFilter: false,
  },
];

const BANNER_CONFIG_BY_SLUG = new Map<BannerGroupSlug, CombinedGroupConfig>(
  BANNER_GROUP_CONFIGS.map((group) => [group.slug, group]),
);

const SUBCATEGORY_TO_BANNER_SLUG = new Map<string, BannerGroupSlug>();
for (const group of BANNER_GROUP_CONFIGS) {
  for (const subSlug of group.subCategorySlugs) {
    SUBCATEGORY_TO_BANNER_SLUG.set(subSlug, group.slug);
  }
}

function isFilterableBannerSlug(slug: BannerGroupSlug): slug is FilterableBannerSlug {
  return slug !== 'hot-deals' && slug !== 'sandwiches' && slug !== 'drinks';
}

function resolveSectionSlug(catParam: string): {
  sectionSlug: string;
  subFilterSlug?: string;
} {
  if (!catParam) return { sectionSlug: '' };
  if (BANNER_CONFIG_BY_SLUG.has(catParam as BannerGroupSlug)) {
    return { sectionSlug: catParam };
  }
  const mappedGroup = SUBCATEGORY_TO_BANNER_SLUG.get(catParam);
  if (mappedGroup) {
    return { sectionSlug: mappedGroup, subFilterSlug: catParam };
  }
  return { sectionSlug: catParam };
}

interface RenderBannerSection {
  slug: BannerGroupSlug;
  name: string;
  tagline: string;
  art: string;
  hasSubFilter: boolean;
  subCategories: { slug: string; name: string }[];
  allItems: Product[];
  items: Product[];
}

export function MenuPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCat = searchParams.get('cat') ?? '';
  const initialResolved = resolveSectionSlug(initialCat);

  const { data: categories = [], isLoading: categoriesLoading } = useQuery({
    queryKey: menuKeys.categories,
    queryFn: getCategories,
  });
  const { data: products = [], isLoading: productsLoading } = useQuery({
    queryKey: menuKeys.products,
    queryFn: () => getProducts(),
  });
  const loading = categoriesLoading || productsLoading;

  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategorySlug, setActiveCategorySlug] = useState<string>(
    initialResolved.sectionSlug || 'hot-deals',
  );
  const [subFilters, setSubFilters] = useState<Record<FilterableBannerSlug, string>>(() => ({
    pizza:
      initialResolved.sectionSlug === 'pizza' && initialResolved.subFilterSlug
        ? initialResolved.subFilterSlug
        : 'all',
    bbq:
      initialResolved.sectionSlug === 'bbq' && initialResolved.subFilterSlug
        ? initialResolved.subFilterSlug
        : 'all',
    burgers:
      initialResolved.sectionSlug === 'burgers' && initialResolved.subFilterSlug
        ? initialResolved.subFilterSlug
        : 'all',
    shawarma:
      initialResolved.sectionSlug === 'shawarma' && initialResolved.subFilterSlug
        ? initialResolved.subFilterSlug
        : 'all',
    'rolls-wraps':
      initialResolved.sectionSlug === 'rolls-wraps' && initialResolved.subFilterSlug
        ? initialResolved.subFilterSlug
        : 'all',
    'fries-sides':
      initialResolved.sectionSlug === 'fries-sides' && initialResolved.subFilterSlug
        ? initialResolved.subFilterSlug
        : 'all',
  }));

  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});
  const chipBarRef = useRef<HTMLDivElement | null>(null);
  const stickyBarRef = useRef<HTMLDivElement | null>(null);
  const hasScrolledInitialCat = useRef(false);

  const scrollToChipsBar = useCallback(() => {
    const barEl = stickyBarRef.current;
    if (!barEl) return;
    const headerOffset = window.innerWidth >= 768 ? 82 : 70;
    const targetTop =
      barEl.getBoundingClientRect().top + window.scrollY - headerOffset;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({
      top: Math.max(0, targetTop),
      behavior: reduced ? 'auto' : 'smooth',
    });
  }, []);

  const subCategoryNameBySlug = useMemo(() => {
    const map = new Map<string, string>(Object.entries(SUBCATEGORY_FALLBACK_NAMES));
    for (const c of categories) {
      map.set(c.slug, c.name);
    }
    return map;
  }, [categories]);

  const scrollToCategory = useCallback((slug: string, behavior: ScrollBehavior = 'smooth') => {
    const el = sectionRefs.current[slug];
    if (!el) return;
    el.scrollIntoView({ behavior, block: 'start' });
  }, []);

  const navPillSections = useMemo(() => {
    const pills: { id: string; slug: string; name: string }[] = [];

    for (const group of BANNER_GROUP_CONFIGS) {
      const hasItems = products.some((item) =>
        group.subCategorySlugs.includes(item.categorySlug),
      );
      if (hasItems) {
        pills.push({
          id: `pill-${group.slug}`,
          slug: group.slug,
          name: group.name,
        });
      }
    }

    return pills;
  }, [products]);

  // Scroll to ?cat=slug when loaded or when query param changes
  const catParam = searchParams.get('cat') ?? '';
  useEffect(() => {
    if (loading || !catParam || navPillSections.length === 0) return;
    const { sectionSlug, subFilterSlug } = resolveSectionSlug(catParam);
    const exists = navPillSections.some((c) => c.slug === sectionSlug);
    if (!exists) return;

    setActiveCategorySlug(sectionSlug);
    if (isFilterableBannerSlug(sectionSlug as BannerGroupSlug) && subFilterSlug) {
      const key = sectionSlug as FilterableBannerSlug;
      setSubFilters((prev) => ({ ...prev, [key]: subFilterSlug }));
    }

    const behavior: ScrollBehavior = hasScrolledInitialCat.current ? 'smooth' : 'auto';
    hasScrolledInitialCat.current = true;

    const timer = window.setTimeout(() => {
      scrollToCategory(sectionSlug, behavior);
    }, 60);

    return () => window.clearTimeout(timer);
  }, [catParam, navPillSections, loading, scrollToCategory]);

  // Keep active category chip centered/visible in horizontal bar
  useEffect(() => {
    if (!activeCategorySlug || !chipBarRef.current) return;
    const chipEl = chipBarRef.current.querySelector<HTMLElement>(
      `[data-chip-slug="${activeCategorySlug}"]`,
    );
    chipEl?.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }, [activeCategorySlug]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const renderSections = useMemo<RenderBannerSection[]>(() => {
    const result: RenderBannerSection[] = [];

    for (const group of BANNER_GROUP_CONFIGS) {
      const subCategories = group.subCategorySlugs.map((slug) => ({
        slug,
        name: subCategoryNameBySlug.get(slug) ?? slug,
      }));

      const groupProducts = products.filter((item) => {
        if (!group.subCategorySlugs.includes(item.categorySlug)) return false;
        if (!normalizedQuery) return true;
        const subName = (subCategoryNameBySlug.get(item.categorySlug) ?? '').toLowerCase();
        return (
          item.name.toLowerCase().includes(normalizedQuery) ||
          item.description.toLowerCase().includes(normalizedQuery) ||
          group.name.toLowerCase().includes(normalizedQuery) ||
          subName.includes(normalizedQuery) ||
          item.categorySlug.toLowerCase().includes(normalizedQuery)
        );
      });

      if (groupProducts.length === 0) continue;

      const activeSub = isFilterableBannerSlug(group.slug)
        ? subFilters[group.slug]
        : 'all';

      const visibleItems =
        group.hasSubFilter && activeSub !== 'all'
          ? groupProducts.filter((item) => item.categorySlug === activeSub)
          : groupProducts;

      result.push({
        slug: group.slug,
        name: group.name,
        tagline: group.tagline,
        art: group.art,
        hasSubFilter: group.hasSubFilter,
        subCategories,
        allItems: groupProducts,
        items: visibleItems,
      });
    }

    return result;
  }, [products, normalizedQuery, subFilters, subCategoryNameBySlug]);

  // Highlight category pill based on scroll position
  useEffect(() => {
    if (loading || renderSections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);

        if (visible.length > 0) {
          const slug = visible[0].target.getAttribute('data-category-slug');
          if (slug) {
            setActiveCategorySlug(slug);
          }
        }
      },
      {
        rootMargin: '-180px 0px -55% 0px',
        threshold: 0,
      },
    );

    for (const section of renderSections) {
      const el = sectionRefs.current[section.slug];
      if (el) {
        observer.observe(el);
      }
    }

    return () => observer.disconnect();
  }, [loading, renderSections]);

  const handleCategoryClick = (slug: string) => {
    setActiveCategorySlug(slug);
    setSearchParams({ cat: slug }, { replace: true });
    if (normalizedQuery) {
      setSearchQuery('');
      window.setTimeout(() => scrollToCategory(slug, 'smooth'), 40);
    } else {
      scrollToCategory(slug, 'smooth');
    }
  };

  const totalMatches = useMemo(
    () => renderSections.reduce((sum, section) => sum + section.allItems.length, 0),
    [renderSections],
  );

  return (
    <div className="space-y-6 sm:space-y-8 -mt-2 md:-mt-6">
      {/* Menu Hero Slider */}
      <MenuHeroSlider onExploreClick={scrollToChipsBar} />

      {/* Sticky Category Chips & Filter Input Bar directly below Hero */}
      <div
        ref={stickyBarRef}
        role="navigation"
        aria-label="Menu categories"
        className="sticky top-16 md:top-20 z-30 -mx-4 sm:-mx-6 px-4 sm:px-6 py-3 bg-cream/95 backdrop-blur-sm border-y border-border"
      >
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          {loading ? (
            <div className="flex items-center gap-2 overflow-x-auto pb-1 min-w-0 w-full md:flex-1">
              {Array.from({ length: 8 }).map((_, idx) => (
                <Skeleton key={idx} className="h-11 w-28 rounded-pill shrink-0" />
              ))}
            </div>
          ) : (
            <div
              ref={chipBarRef}
              className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0 min-w-0 w-full md:flex-1 no-scrollbar"
            >
              {navPillSections.map((pill) => (
                <Chip
                  key={pill.id}
                  data-chip-slug={pill.slug}
                  active={activeCategorySlug === pill.slug}
                  onClick={() => handleCategoryClick(pill.slug)}
                >
                  {pill.name}
                </Chip>
              ))}
            </div>
          )}

          <div className="w-full md:w-64 lg:w-72 shrink-0">
            <Input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter menu items..."
              aria-label="Filter menu items"
              leftIcon={<Search className="w-4 h-4" />}
              rightSlot={
                searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear menu filter"
                    className="p-1.5 rounded-pill text-muted hover:text-ink cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                ) : undefined
              }
            />
          </div>
        </div>
      </div>

      {/* Search Filter Status */}
      {normalizedQuery && !loading && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-body">
          <p>
            Showing{' '}
            <span className="font-bold text-ink tabular-nums">{totalMatches}</span>{' '}
            {totalMatches === 1 ? 'item' : 'items'} matching &ldquo;
            <span className="font-bold text-ink">{searchQuery.trim()}</span>&rdquo;
          </p>
          <Button variant="ghost" size="sm" onClick={() => setSearchQuery('')}>
            Clear filter
          </Button>
        </div>
      )}

      {/* Loading Skeletons */}
      {loading ? (
        <div className="space-y-12">
          {Array.from({ length: 3 }).map((_, sectionIdx) => (
            <div key={sectionIdx} className="space-y-6">
              <div className="flex items-center gap-4">
                <Skeleton className="w-24 aspect-[4/3] rounded-input shrink-0" />
                <div className="space-y-2">
                  <Skeleton className="h-8 w-48" />
                  <Skeleton className="h-4 w-64" />
                </div>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6">
                {Array.from({ length: 4 }).map((__, cardIdx) => (
                  <ProductCardSkeleton key={cardIdx} />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : renderSections.length === 0 ? (
        /* Empty State */
        <Card className="p-8 sm:p-12 text-center space-y-4">
          <h2 className="font-display text-ink">No Matching Items</h2>
          <p className="text-body max-w-md mx-auto">
            No sample menu items matched &ldquo;{searchQuery.trim()}&rdquo;. Clear the
            search filter to view all categories again.
          </p>
          <div>
            <Button onClick={() => setSearchQuery('')}>Clear search</Button>
          </div>
        </Card>
      ) : (
        /* Menu Sections */
        <div className="!mt-0">
          {renderSections.map((section) => {
            const filterKey = isFilterableBannerSlug(section.slug)
              ? section.slug
              : null;
            const activeSub = filterKey ? subFilters[filterKey] : 'all';
            const activeSubName =
              section.subCategories.find((s) => s.slug === activeSub)?.name ?? '';

            return (
              <section
                key={section.slug}
                id={`cat-${section.slug}`}
                data-category-slug={section.slug}
                ref={(node) => {
                  sectionRefs.current[section.slug] = node;
                }}
                aria-labelledby={`heading-${section.slug}`}
                className="scroll-mt-32 md:scroll-mt-36"
              >
                <SectionBanner
                  name={section.name}
                  tagline={section.tagline}
                  art={section.art}
                  headingId={`heading-${section.slug}`}
                  eager={false}
                  mirrorRight={section.slug !== 'drinks'}
                />

                {section.hasSubFilter && filterKey && (
                  <div
                    role="group"
                    aria-label={`${section.name} sub-categories`}
                    className="flex flex-wrap items-center justify-center gap-2 mb-6 sm:mb-8"
                  >
                    <Chip
                      active={activeSub === 'all'}
                      onClick={() =>
                        setSubFilters((prev) => ({
                          ...prev,
                          [filterKey]: 'all',
                        }))
                      }
                    >
                      All
                    </Chip>
                    {section.subCategories.map((sub) => (
                      <Chip
                        key={sub.slug}
                        active={activeSub === sub.slug}
                        onClick={() =>
                          setSubFilters((prev) => ({
                            ...prev,
                            [filterKey]: sub.slug,
                          }))
                        }
                      >
                        {sub.name}
                      </Chip>
                    ))}
                  </div>
                )}

                {section.items.length === 0 ? (
                  <Card className="p-6 sm:p-8 text-center space-y-3">
                    <p className="text-sm sm:text-base text-body">
                      No items currently listed under{' '}
                      <span className="font-bold text-ink">{activeSubName}</span>.
                    </p>
                    {filterKey && (
                      <div>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            setSubFilters((prev) => ({
                              ...prev,
                              [filterKey]: 'all',
                            }))
                          }
                        >
                          Show all {section.name}
                        </Button>
                      </div>
                    )}
                  </Card>
                ) : section.slug === 'hot-deals' ? (
                  <HotDealsGrid items={section.items} />
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6">
                    {section.items.map((product) => (
                      <MenuProductCard
                        key={product.id}
                        product={product}
                        subCategoryLabel={
                          section.hasSubFilter
                            ? subCategoryNameBySlug.get(product.categorySlug)
                            : undefined
                        }
                      />
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
