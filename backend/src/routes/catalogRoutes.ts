
import { Router } from 'express';
import { prisma } from '../config/prisma.ts';

const catalogRoutes = Router();

// Read the original frontend-compatible record stored in PostgreSQL JSONB.
function legacyRecord(value: unknown, fallback: Record<string, unknown>) {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }

  return fallback;
}

async function getCatalog() {
  const [
    categories,
    products,
    promotions,
    branches,
    zones,
    websiteContent,
    metadata,
  ] = await Promise.all([
    prisma.category.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
    }),

prisma.product.findMany({
  orderBy: { sortOrder: 'asc' },
  include: {
    optionGroups: {
      orderBy: { sortOrder: 'asc' },
      include: {
        choices: {
          orderBy: { sortOrder: 'asc' },
        },
      },
    },
  },
}),

    prisma.promotion.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
    }),

    prisma.restaurantBranch.findMany({
      where: { isActive: true },
    }),

    prisma.deliveryZone.findMany({
      where: { isAvailable: true },
    }),

    prisma.websiteContent.findUnique({
      where: { id: 'default' },
    }),

    prisma.storeMetadata.findUnique({
      where: { id: 'default' },
    }),
  ]);

  return {
    categories: categories.map((item) =>
      legacyRecord(item.legacyData, {
        id: item.id,
        slug: item.slug,
        name: item.name,
        description: item.description,
        imageUrl: item.imageUrl,
        isActive: item.isActive,
        sortOrder: item.sortOrder,
      }),
    ),

products: products.map((item) => {
  const legacy = legacyRecord(item.legacyData, {
    id: item.id,
    name: item.name,
    slug: item.slug,
    description: item.description,
    basePrice: item.basePricePkr,
    imageUrl: item.imageUrl,
    available: item.isAvailable,
  });

  return {
    ...legacy,
    optionGroups: item.optionGroups.map((group) => ({
      id: group.code,
      name: group.name,
      type: group.type.toLowerCase(),
      required: group.required,
      options: group.choices.map((choice) => ({
        id: choice.code,
        name: choice.name,
        priceDelta: choice.priceDeltaPkr,
      })),
    })),
  };
}),

    promotions: promotions.map((item) =>
      legacyRecord(item.legacyData, {
        id: item.id,
        title: item.title,
        subtitle: item.subtitle,
        imageUrl: item.imageUrl,
        isActive: item.isActive,
      }),
    ),

    branches: branches.map((item) =>
      legacyRecord(item.legacyData, {
        id: item.id,
        name: item.name,
        address: item.address,
        isActive: item.isActive,
      }),
    ),

    zones: zones.map((item) =>
      legacyRecord(item.legacyData, {
        id: item.id,
        name: item.name,
        isAvailable: item.isAvailable,
      }),
    ),

    websiteContent: websiteContent
      ? {
          heroBanners: websiteContent.heroBanners,
          promoBanners: websiteContent.promoBanners,
          contact: websiteContent.contact,
          updatedAt: websiteContent.updatedAt,
        }
      : {
          heroBanners: [],
          promoBanners: [],
          contact: {},
        },

    updatedAt: metadata?.updatedAt ?? new Date(),
  };
}

catalogRoutes.get('/menu', async (_req, res, next) => {
  try {
    const catalog = await getCatalog();

    res.json({
      success: true,
      data: {
        categories: catalog.categories,
        products: catalog.products,
        promotions: catalog.promotions,
        updatedAt: catalog.updatedAt,
      },
    });
  } catch (error) {
    next(error);
  }
});

catalogRoutes.get('/categories', async (_req, res, next) => {
  try {
    const catalog = await getCatalog();
    res.json({ success: true, data: catalog.categories });
  } catch (error) {
    next(error);
  }
});

catalogRoutes.get('/promotions', async (_req, res, next) => {
  try {
    const catalog = await getCatalog();
    res.json({ success: true, data: catalog.promotions });
  } catch (error) {
    next(error);
  }
});

catalogRoutes.get('/branches', async (_req, res, next) => {
  try {
    const catalog = await getCatalog();
    res.json({ success: true, data: catalog.branches });
  } catch (error) {
    next(error);
  }
});

catalogRoutes.get('/zones', async (_req, res, next) => {
  try {
    const catalog = await getCatalog();
    res.json({ success: true, data: catalog.zones });
  } catch (error) {
    next(error);
  }
});

catalogRoutes.get('/content', async (_req, res, next) => {
  try {
    const catalog = await getCatalog();
    res.json({ success: true, data: catalog.websiteContent });
  } catch (error) {
    next(error);
  }
});

export { catalogRoutes };
