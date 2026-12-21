/// <reference types="node" />
import { PrismaClient, Prisma } from "@prisma/client";
import fs from "node:fs";
import path from "node:path";

const prisma = new PrismaClient();

const filePath = path.resolve(process.cwd(), "data/sha-g-store.json");
const dryRun = process.argv.includes("--dry-run");

type AnyRecord = Record<string, any>;

const data = JSON.parse(fs.readFileSync(filePath, "utf8")) as AnyRecord;

const now = new Date();

const date = (value: any, fallback = now) => {
  const parsed = value ? new Date(value) : fallback;
  return Number.isNaN(parsed.getTime()) ? fallback : parsed;
};

const slug = (value: string) =>
  String(value || "unknown")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const code = (value: string) =>
  slug(value).toUpperCase().replace(/-/g, "_");

const integer = (value: any, fallback = 0) => {
  const result = Number(value);
  return Number.isFinite(result) ? Math.round(result) : fallback;
};

const decimal = (value: any, fallback = 0) => {
  const result = Number(value);
  return Number.isFinite(result) ? result : fallback;
};

const json = (value: any) =>
  JSON.parse(JSON.stringify(value ?? {}));

const statusMap: Record<string, string> = {
  New: "ORDER_PLACED",
  Confirmed: "CONFIRMED",
  Preparing: "PREPARING",
  "Out for Delivery": "OUT_FOR_DELIVERY",
  "Ready for Pickup": "READY_FOR_PICKUP",
  Completed: "DELIVERED",
  Cancelled: "CANCELLED",
};

const paymentMethodMap: Record<string, string> = {
  "Online Transfer": "ONLINE_TRANSFER",
  "Cash on Delivery": "CASH_ON_DELIVERY",
  "Card on Delivery": "CARD_ON_DELIVERY",
};

const paymentStatusMap: Record<string, string> = {
  Paid: "PAID",
  Pending: "PENDING",
  Failed: "FAILED",
  Refunded: "REFUNDED",
};

const roleMap: Record<string, string> = {
  ADMIN: "ADMIN",
  STAFF: "STAFF",
  RIDER: "RIDER",
  CUSTOMER: "CUSTOMER",
};

const accountStatus = (value: any) =>
  String(value).toUpperCase() === "ACTIVE" ? "ACTIVE" : "INACTIVE";

async function upsert(
  model: any,
  id: string,
  create: AnyRecord,
  update?: AnyRecord
) {
  if (dryRun) return;

  await model.upsert({
    where: { id },
    create,
    update: update ?? create,
  });
}

async function main() {
  console.log("Sha G legacy JSON importer");
  console.log("Mode:", dryRun ? "DRY RUN" : "LIVE IMPORT");

  const requiredArrays = [
    "users", "categories", "products", "promotions",
    "branches", "zones", "customers", "riders", "orders",
  ];

  for (const key of requiredArrays) {
    if (!Array.isArray(data[key])) {
      throw new Error(`Invalid or missing JSON array: ${key}`);
    }
  }

  console.log("Source records:", {
    users: data.users.length,
    categories: data.categories.length,
    products: data.products.length,
    promotions: data.promotions.length,
    branches: data.branches.length,
    zones: data.zones.length,
    customers: data.customers.length,
    riders: data.riders.length,
    orders: data.orders.length,
  });

  // 1. Restaurant
  const restaurantId = "restaurant-sha-g";

  await upsert(
    prisma.restaurant,
    restaurantId,
    {
      id: restaurantId,
      name: data.settings?.restaurantInfo?.brandName ?? "Sha G Fast Food",
      slug: "sha-g-fast-food",
      primaryCity: data.settings?.restaurantInfo?.defaultCity ?? "Lahore",
      country: "Pakistan",
      phone: data.settings?.restaurantInfo?.primaryPhone ?? null,
      email: data.settings?.restaurantInfo?.supportEmail ?? null,
      isActive: true,
    }
  );

  // 2. Cities and areas
  const cityMap = new Map<string, AnyRecord>();
  const areaMap = new Map<string, AnyRecord>();

  for (const branch of data.branches) {
    const cityName = branch.cityName || "Lahore";
    const areaName = branch.areaName || cityName;
    const citySlug = slug(cityName);
    const areaSlug = slug(areaName);
    const cityId = `city-${citySlug}`;
    const areaId = `area-${citySlug}-${areaSlug}`;

    const existingCity = cityMap.get(cityId) ?? {
      id: cityId,
      slug: citySlug,
      name: cityName,
      latitude: decimal(branch.lat),
      longitude: decimal(branch.lng),
      isActive: true,
    };

    cityMap.set(cityId, existingCity);

    const existingArea = areaMap.get(areaId) ?? {
      id: areaId,
      cityId,
      slug: areaSlug,
      name: areaName,
      latitude: decimal(branch.lat),
      longitude: decimal(branch.lng),
      isActive: true,
    };

    areaMap.set(areaId, existingArea);
  }

  for (const zone of data.zones) {
    const cityName = zone.cityName || "Lahore";
    const areaName = zone.areaName || cityName;
    const cityId = `city-${slug(cityName)}`;
    const areaId = `area-${slug(cityName)}-${slug(areaName)}`;

    if (!cityMap.has(cityId)) {
      cityMap.set(cityId, {
        id: cityId,
        slug: slug(cityName),
        name: cityName,
        latitude: decimal(zone.lat),
        longitude: decimal(zone.lng),
        isActive: true,
      });
    }

    if (!areaMap.has(areaId)) {
      areaMap.set(areaId, {
        id: areaId,
        cityId,
        slug: slug(areaName),
        name: areaName,
        latitude: decimal(zone.lat),
        longitude: decimal(zone.lng),
        isActive: true,
      });
    }
  }

  for (const city of cityMap.values()) {
    await upsert(prisma.city, city.id, city);
  }

  for (const area of areaMap.values()) {
    await upsert(prisma.area, area.id, area);
  }

  // 3. Users and customers
  const userIds = new Set<string>();

  for (const user of data.users) {
    const id = String(user.id);
    userIds.add(id);

    await upsert(prisma.user, id, {
      id,
      name: user.name || "Sha G User",
      email: user.email || null,
      phone: user.phone,
      passwordHash: user.passwordHash || null,
      role: roleMap[String(user.role).toUpperCase()] || "CUSTOMER",
      status: accountStatus(user.status),
      legacyData: json({
        ...user,
        passwordHash: undefined,
      }),
      createdAt: date(user.createdAt),
      updatedAt: now,
    });
  }

  for (const customer of data.customers) {
    const id = String(customer.id);

    if (!userIds.has(id)) {
      await upsert(prisma.user, id, {
        id,
        name: customer.name || "Customer",
        email: customer.email || null,
        phone: customer.phone,
        role: "CUSTOMER",
        status: "ACTIVE",
        legacyData: json(customer),
      });
    }
  }

  // 4. Branches
  const branchIds = new Set<string>();

  for (const branch of data.branches) {
    const id = String(branch.id);
    branchIds.add(id);

    const cityId = `city-${slug(branch.cityName || "Lahore")}`;
    const areaId =
      `area-${slug(branch.cityName || "Lahore")}-${slug(branch.areaName || branch.cityName || "Lahore")}`;

    await upsert(prisma.restaurantBranch, id, {
      id,
      restaurantId,
      cityId,
      areaId,
      code: code(id),
      name: branch.name,
      address: branch.address,
      latitude: decimal(branch.lat),
      longitude: decimal(branch.lng),
      phone: branch.phone || null,
      openingHours: branch.openingHours || null,
      deliveryAvailable: Boolean(branch.deliveryAvailable),
      pickupAvailable: Boolean(branch.pickupAvailable),
      isActive: Boolean(branch.isActive),
      legacyData: json(branch),
    });
  }

  // 5. Categories
  const categoryIds = new Map<string, string>();

  for (let i = 0; i < data.categories.length; i++) {
    const category = data.categories[i];
    const id = String(category.id);
    categoryIds.set(String(category.slug), id);

    await upsert(prisma.category, id, {
      id,
      slug: category.slug,
      name: category.name,
      description: category.description || null,
      imageUrl: category.imageUrl || null,
      isActive: category.isActive !== false,
      sortOrder: i,
      legacyData: json(category),
    });
  }

 // 6. Products and their options
await prisma.productOptionChoice.deleteMany({});
await prisma.productOptionGroup.deleteMany({});

for (let i = 0; i < data.products.length; i++) {
  const product = data.products[i];
    const id = String(product.id);
    const categoryId = categoryIds.get(String(product.categorySlug));

    if (!categoryId) {
      throw new Error(`Category missing for product ${id}`);
    }

    await upsert(prisma.product, id, {
      id,
      categoryId,
      slug: slug(product.name) + "-" + slug(id),
      name: product.name,
      description: product.description || null,
      basePricePkr: integer(product.basePrice),
      imageUrl: product.imageUrl || null,
      isAvailable: product.available !== false,
      sortOrder: i,
      legacyData: json(product),
    });

    for (let j = 0; j < (product.optionGroups || []).length; j++) {
      const group = product.optionGroups[j];
      const groupId = `${id}-${String(group.id)}`;

      await upsert(prisma.productOptionGroup, groupId, {
        id: groupId,
        productId: id,
        code: code(group.id),
        name: group.name,
        type: String(group.type).toUpperCase() === "MULTIPLE" ? "MULTIPLE" : "SINGLE",
        required: Boolean(group.required),
        sortOrder: j,
      });

      for (let k = 0; k < (group.options || []).length; k++) {
        const option = group.options[k];
        const optionId = `${groupId}-${String(option.id)}`;

        await upsert(prisma.productOptionChoice, optionId, {
          id: optionId,
          optionGroupId: groupId,
          code: code(option.id),
          name: option.name,
          priceDeltaPkr: integer(option.priceDelta),
          isAvailable: option.isAvailable !== false,
          sortOrder: k,
        });
      }
    }
  }

  // 7. Delivery zones and charges
  for (const zone of data.zones) {
    if (!branchIds.has(String(zone.branchId))) {
      throw new Error(`Branch missing for delivery zone ${zone.id}`);
    }

    const id = String(zone.id);
    const areaId =
      `area-${slug(zone.cityName || "Lahore")}-${slug(zone.areaName || zone.cityName || "Lahore")}`;

    await upsert(prisma.deliveryZone, id, {
      id,
      branchId: zone.branchId,
      areaId,
      code: code(id),
      name: zone.zoneName,
      centerLat: decimal(zone.lat),
      centerLng: decimal(zone.lng),
      radiusKm: decimal(zone.radiusKm),
      isAvailable: zone.isAvailable !== false,
      legacyData: json(zone),
    });

    await upsert(
      prisma.deliveryCharge,
      `charge-${id}`,
      {
        id: `charge-${id}`,
        deliveryZoneId: id,
        feePkr: integer(zone.deliveryChargePkr),
        estimatedMinutes: integer(zone.estimatedMinutes),
        isActive: zone.isAvailable !== false,
      }
    );
  }

  // 8. Riders
  for (const rider of data.riders) {
    const id = String(rider.id);
    const linkedUser = data.users.find(
      (u: AnyRecord) =>
        (rider.phone && u.phone === rider.phone) ||
        (rider.email && u.email === rider.email)
    );

    const availabilityMap: Record<string, string> = {
      Available: "AVAILABLE",
      "On Delivery": "ON_DELIVERY",
      "Off Duty": "OFF_DUTY",
    };

    const deliveryMap: Record<string, string> = {
      Idle: "IDLE",
      Assigned: "ASSIGNED",
      "Picked Up": "PICKED_UP",
      "En Route": "EN_ROUTE",
      Delivered: "DELIVERED",
    };

    await upsert(prisma.rider, id, {
      id,
      userId: linkedUser?.id ?? null,
      branchId: branchIds.has(String(rider.branchId)) ? rider.branchId : null,
      name: rider.name,
      phone: rider.phone,
      email: rider.email || null,
      vehicleLabel: rider.vehicleLabel || "Not specified",
      availability: availabilityMap[rider.availability] || "OFF_DUTY",
      deliveryStatus: deliveryMap[rider.deliveryStatus] || "IDLE",
      lastKnownLat: rider.lastKnownLat == null ? null : decimal(rider.lastKnownLat),
      lastKnownLng: rider.lastKnownLng == null ? null : decimal(rider.lastKnownLng),
      lastLocationAt: rider.lastLocationAt ? date(rider.lastLocationAt) : null,
      isActive: true,
      legacyData: json(rider),
    });
  }

  // 9. Promotions
  for (let i = 0; i < data.promotions.length; i++) {
    const promotion = data.promotions[i];
    const id = String(promotion.id);

    await upsert(prisma.promotion, id, {
      id,
      kind: String(promotion.kind || "GENERAL"),
      title: promotion.title,
      subtitle: promotion.subtitle || "",
      badgeText: promotion.badgeText || "",
      discountLabel: promotion.discountLabel || "",
      pricePkr: promotion.pricePkr == null ? null : integer(promotion.pricePkr),
      originalPricePkr: promotion.originalPricePkr == null ? null : integer(promotion.originalPricePkr),
      imageUrl: promotion.imageUrl || "",
      placementLabel: promotion.placementLabel || "",
      ctaLabel: promotion.ctaLabel || "",
      isActive: promotion.isActive !== false,
      sortOrder: i,
      legacyData: json(promotion),
    });
  }

  // 10. Orders, items, payments and timeline
  for (const order of data.orders) {
    const id = String(order.id);

    if (!branchIds.has(String(order.branchId))) {
      throw new Error(`Branch missing for order ${id}`);
    }

    const orderStatus = statusMap[order.status] || "ORDER_PLACED";
    const orderType =
      String(order.orderType).toUpperCase() === "PICKUP" ? "PICKUP" : "DELIVERY";

    const paymentMethod =
      paymentMethodMap[order.paymentMethod] || "CASH_ON_DELIVERY";

    const paymentStatus =
      paymentStatusMap[order.paymentStatus] || "PENDING";

    await upsert(prisma.order, id, {
      id,
      orderNumber: String(order.orderNumber),
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      customerEmail: order.customerEmail || null,
      branchId: order.branchId,
      deliveryZoneId: order.deliveryZoneId || null,
      orderType,
      status: orderStatus,
      paymentMethod,
      paymentStatus,
      deliveryAddress: order.deliveryAddress || null,
      deliveryArea: order.deliveryArea || null,
      deliveryCity: order.deliveryCity || null,
      deliveryLat: order.deliveryLat == null ? null : decimal(order.deliveryLat),
      deliveryLng: order.deliveryLng == null ? null : decimal(order.deliveryLng),
      subtotalPkr: integer(order.subtotalPkr),
      deliveryFeePkr: integer(order.deliveryFeePkr),
      taxAmountPkr: 0,
      taxRate: 0,
      totalPkr: integer(order.totalPkr),
      customerNotes: order.customerInstructions || null,
      estimatedMinutes: order.etaMinutes == null ? null : integer(order.etaMinutes),
      createdAt: date(order.createdAt),
      updatedAt: date(order.updatedAt),
      legacyData: json(order),
    });

    for (let i = 0; i < (order.items || []).length; i++) {
      const item = order.items[i];
      const itemId = String(item.id);

      await upsert(prisma.orderItem, itemId, {
        id: itemId,
        orderId: id,
        productId: null,
        productNameSnapshot: item.productName,
        quantity: integer(item.quantity, 1),
        unitPricePkrSnapshot: integer(item.unitPricePkr),
        selectedOptionsSnapshot: json({
          optionsSummary: item.optionsSummary || "",
        }),
        itemTotalPkr: integer(item.unitPricePkr) * integer(item.quantity, 1),
      });
    }

    for (let i = 0; i < (order.timeline || []).length; i++) {
      const event = order.timeline[i];
      const eventId = String(event.id);

      await upsert(prisma.orderStatusHistory, eventId, {
        id: eventId,
        orderId: id,
        previousStatus: null,
        newStatus: statusMap[event.status] || orderStatus,
        note: event.note || null,
        changedAt: date(order.createdAt),
      });
    }

    await upsert(prisma.payment, `payment-${id}`, {
      id: `payment-${id}`,
      orderId: id,
      method: paymentMethod,
      status: paymentStatus,
      amountPkr: integer(order.totalPkr),
    });
  }

  // 11. Website content and settings
  if (data.websiteContent) {
    await upsert(prisma.websiteContent, "default", {
      id: "default",
      heroBanners: json(data.websiteContent.heroBanners),
      promoBanners: json(data.websiteContent.promoBanners),
      contact: json(data.websiteContent.contact),
      updatedAt: date(data.websiteContent.updatedAt),
    });
  }

  if (data.settings) {
    await upsert(prisma.appSettings, "default", {
      id: "default",
      adminProfile: json(data.settings.adminProfile),
      restaurantInfo: json(data.settings.restaurantInfo),
      notifications: json(data.settings.notifications),
      general: json(data.settings.general),
      account: json(data.settings.account),
    });
  }

  await upsert(prisma.storeMetadata, "default", {
    id: "default",
    version: integer(data.version ?? data.metadata?.version, 1),
    adminSetupClaimed: Boolean(data.adminSetupClaimed ?? data.metadata?.adminSetupClaimed),
    nextOrderSeq: integer(data.nextOrderSeq ?? data.metadata?.nextOrderSeq),
    updatedAt: date(data.updatedAt ?? data.metadata?.updatedAt),
  });

  console.log(dryRun ? "DRY RUN completed." : "Import completed.");
}

main()
  .catch((error) => {
    console.error("IMPORT ERROR:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
