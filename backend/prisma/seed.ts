import 'dotenv/config';
import { OptionGroupType, PrismaClient, ProductBadge } from '@prisma/client';
import { sampleAreas, sampleCities } from '../src/db/seed-data/data/areas.ts';
import { sampleBranches } from '../src/db/seed-data/data/branches.ts';
import { restaurantConfig } from '../src/db/seed-data/data/config.ts';
import { categories, products } from '../src/db/seed-data/data/menu.ts';
import type { ProductBadge as FrontendProductBadge } from '../src/db/seed-data/types/index.ts';

/**
 * DEVELOPMENT-ONLY DATABASE SEED SCRIPT
 *
 * Notice: Most baseline values from src/db/seed-data/* (branches, delivery fees/radii,
 * contact placeholders, and non-pizza sample menu items) are explicitly marked
 * as development/demo placeholders awaiting client confirmation.
 * Real production accounts, customer orders, payments, and complaints are NOT seeded.
 */

function assertDevelopmentEnvironment(): void {
  const nodeEnv = process.env.NODE_ENV ?? 'development';
  if (nodeEnv === 'production') {
    throw new Error('Refusing to run prisma/seed.ts when NODE_ENV=production.');
  }
  if (process.env.ALLOW_DEV_SEED === 'false') {
    throw new Error('Seed aborted because ALLOW_DEV_SEED=false.');
  }
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is not set. Configure .env before running the seed script.');
  }
}

function mapProductBadge(badge?: FrontendProductBadge): ProductBadge | null {
  switch (badge) {
    case 'best-seller':
      return ProductBadge.BEST_SELLER;
    case 'popular':
      return ProductBadge.POPULAR;
    case 'new':
      return ProductBadge.NEW;
    default:
      return null;
  }
}

async function seed(): Promise<void> {
  assertDevelopmentEnvironment();

  const prisma = new PrismaClient();

  try {
    console.info('[seed] Starting development-only database seed for Shazi / Sha G...');

    // 1. Restaurant baseline config (contains client placeholders)
    const restaurant = await prisma.restaurant.upsert({
      where: { slug: 'sha-g-demo' },
      update: {
        name: restaurantConfig.brandName,
        primaryCity: restaurantConfig.city,
        country: restaurantConfig.country,
        phone: restaurantConfig.phone,
        whatsapp: restaurantConfig.whatsapp,
        email: restaurantConfig.email,
        openingHours: restaurantConfig.openingHours,
        taxRate: restaurantConfig.taxRate,
        minimumOrderPkr: restaurantConfig.minimumOrder,
        isActive: true,
      },
      create: {
        slug: 'sha-g-demo',
        name: restaurantConfig.brandName,
        primaryCity: restaurantConfig.city,
        country: restaurantConfig.country,
        phone: restaurantConfig.phone,
        whatsapp: restaurantConfig.whatsapp,
        email: restaurantConfig.email,
        openingHours: restaurantConfig.openingHours,
        taxRate: restaurantConfig.taxRate,
        minimumOrderPkr: restaurantConfig.minimumOrder,
        isActive: true,
      },
    });

    // 2. Sample Cities
    const cityMap = new Map<string, string>();
    for (const city of sampleCities) {
      const dbCity = await prisma.city.upsert({
        where: { slug: city.id },
        update: {
          name: city.name,
          latitude: city.lat,
          longitude: city.lng,
          isActive: true,
        },
        create: {
          slug: city.id,
          name: city.name,
          latitude: city.lat,
          longitude: city.lng,
          isActive: true,
        },
      });
      cityMap.set(city.id, dbCity.id);
    }

    // 3. Sample Areas
    const areaMap = new Map<string, { id: string; lat: number; lng: number; radiusKm: number; fee: number; mins: number; name: string }>();
    for (const area of sampleAreas) {
      const dbCityId = cityMap.get(area.cityId);
      if (!dbCityId) continue;

      const dbArea = await prisma.area.upsert({
        where: {
          cityId_slug: {
            cityId: dbCityId,
            slug: area.id,
          },
        },
        update: {
          name: area.name,
          latitude: area.lat,
          longitude: area.lng,
          isActive: true,
        },
        create: {
          cityId: dbCityId,
          slug: area.id,
          name: area.name,
          latitude: area.lat,
          longitude: area.lng,
          isActive: true,
        },
      });

      areaMap.set(area.id, {
        id: dbArea.id,
        lat: area.lat,
        lng: area.lng,
        radiusKm: area.radiusKm,
        fee: area.deliveryFee,
        mins: area.estimatedTimeMinutes,
        name: area.name,
      });
    }

    // 4. Placeholder Branches + Demo DeliveryZones + Placeholder DeliveryCharges
    for (const branch of sampleBranches) {
      const dbCityId = cityMap.get(branch.cityId);
      const areaMeta = areaMap.get(branch.areaId);
      if (!dbCityId || !areaMeta) continue;

      const dbBranch = await prisma.restaurantBranch.upsert({
        where: { code: branch.id },
        update: {
          restaurantId: restaurant.id,
          cityId: dbCityId,
          areaId: areaMeta.id,
          name: branch.name,
          address: branch.address,
          latitude: areaMeta.lat,
          longitude: areaMeta.lng,
          openingHours: branch.hours,
          deliveryAvailable: true,
          pickupAvailable: true,
          isActive: true,
        },
        create: {
          code: branch.id,
          restaurantId: restaurant.id,
          cityId: dbCityId,
          areaId: areaMeta.id,
          name: branch.name,
          address: branch.address,
          latitude: areaMeta.lat,
          longitude: areaMeta.lng,
          openingHours: branch.hours,
          deliveryAvailable: true,
          pickupAvailable: true,
          isActive: true,
        },
      });

      const zoneCode = `zone-${branch.areaId}`;
      const dbZone = await prisma.deliveryZone.upsert({
        where: { code: zoneCode },
        update: {
          branchId: dbBranch.id,
          areaId: areaMeta.id,
          name: `${areaMeta.name} (Demo Zone)`,
          centerLat: areaMeta.lat,
          centerLng: areaMeta.lng,
          radiusKm: areaMeta.radiusKm,
          isAvailable: true,
        },
        create: {
          code: zoneCode,
          branchId: dbBranch.id,
          areaId: areaMeta.id,
          name: `${areaMeta.name} (Demo Zone)`,
          centerLat: areaMeta.lat,
          centerLng: areaMeta.lng,
          radiusKm: areaMeta.radiusKm,
          isAvailable: true,
        },
      });

      const existingCharge = await prisma.deliveryCharge.findFirst({
        where: { deliveryZoneId: dbZone.id, isActive: true },
      });

      if (!existingCharge) {
        await prisma.deliveryCharge.create({
          data: {
            deliveryZoneId: dbZone.id,
            feePkr: areaMeta.fee,
            estimatedMinutes: areaMeta.mins,
            isActive: true,
          },
        });
      }
    }

    // 5. Menu Categories
    const categoryMap = new Map<string, string>();
    for (let i = 0; i < categories.length; i++) {
      const cat = categories[i];
      const dbCategory = await prisma.category.upsert({
        where: { slug: cat.slug },
        update: {
          name: cat.name,
          imageLabel: cat.imageLabel,
          imageUrl: cat.imageUrl ?? null,
          isActive: true,
          sortOrder: i,
        },
        create: {
          slug: cat.slug,
          name: cat.name,
          imageLabel: cat.imageLabel,
          imageUrl: cat.imageUrl ?? null,
          isActive: true,
          sortOrder: i,
        },
      });
      categoryMap.set(cat.slug, dbCategory.id);
    }

    // 6. Menu Products + Option Groups + Option Choices
    for (let i = 0; i < products.length; i++) {
      const item = products[i];
      const dbCategoryId = categoryMap.get(item.categorySlug);
      if (!dbCategoryId) continue;

      const dbProduct = await prisma.product.upsert({
        where: { slug: item.id },
        update: {
          categoryId: dbCategoryId,
          name: item.name,
          description: item.description,
          basePricePkr: item.basePrice,
          discountPricePkr: item.discountPrice ?? null,
          imageUrl: item.imageUrl ?? null,
          isAvailable: item.available,
          badge: mapProductBadge(item.badge),
          sortOrder: i,
        },
        create: {
          slug: item.id,
          categoryId: dbCategoryId,
          name: item.name,
          description: item.description,
          basePricePkr: item.basePrice,
          discountPricePkr: item.discountPrice ?? null,
          imageUrl: item.imageUrl ?? null,
          isAvailable: item.available,
          badge: mapProductBadge(item.badge),
          sortOrder: i,
        },
      });

      const optionGroups = item.optionGroups ?? [];
      for (let gIdx = 0; gIdx < optionGroups.length; gIdx++) {
        const group = optionGroups[gIdx];
        const dbGroup = await prisma.productOptionGroup.upsert({
          where: {
            productId_code: {
              productId: dbProduct.id,
              code: group.id,
            },
          },
          update: {
            name: group.name,
            type: group.type === 'multiple' ? OptionGroupType.MULTIPLE : OptionGroupType.SINGLE,
            required: group.required,
            sortOrder: gIdx,
          },
          create: {
            productId: dbProduct.id,
            code: group.id,
            name: group.name,
            type: group.type === 'multiple' ? OptionGroupType.MULTIPLE : OptionGroupType.SINGLE,
            required: group.required,
            sortOrder: gIdx,
          },
        });

        for (let cIdx = 0; cIdx < group.options.length; cIdx++) {
          const choice = group.options[cIdx];
          await prisma.productOptionChoice.upsert({
            where: {
              optionGroupId_code: {
                optionGroupId: dbGroup.id,
                code: choice.id,
              },
            },
            update: {
              name: choice.name,
              priceDeltaPkr: choice.priceDelta,
              isAvailable: true,
              sortOrder: cIdx,
            },
            create: {
              optionGroupId: dbGroup.id,
              code: choice.id,
              name: choice.name,
              priceDeltaPkr: choice.priceDelta,
              isAvailable: true,
              sortOrder: cIdx,
            },
          });
        }
      }
    }

    console.info(
      `[seed] Complete: ${sampleCities.length} cities, ${sampleAreas.length} areas/branches/zones, ${categories.length} categories, ${products.length} products (dev/demo placeholders).`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

seed().catch((err) => {
  console.error('[seed] Failed:', err);
  process.exit(1);
});
