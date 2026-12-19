import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import {
  assignRiderToOrder,
  computeLiveReports,
  createOrUpdateStaffMember,
  createRiderRecord,
  deleteRiderRecord,
  findOrderById,
  getStore,
  persistStore,
  toStaffMemberView,
  unassignRiderFromOrder,
  updateOrderStatus,
  updateRiderRecord,
} from '../db/store.ts';
import { requireAuth, requireRole } from '../middleware/auth.ts';
import {
  emitCatalogUpdated,
  emitDeliveryCompleted,
  emitOrderUpdated,
  emitRiderUnassigned,
  emitRiderUpdated,
} from '../realtime/socket.ts';
import { ApiError } from '../utils/apiError.ts';
import {
  assignRiderSchema,
  branchSchema,
  categorySchema,
  createRiderSchema,
  productSchema,
  promotionSchema,
  staffSchema,
  unassignRiderSchema,
  updateOrderStatusSchema,
  updateRiderSchema,
  zoneSchema,
} from '../validators/apiSchemas.ts';

const adminRoutes = Router();

// Enforce authentication and Admin/Staff role on ALL /api/admin/* endpoints
adminRoutes.use(requireAuth, requireRole(['ADMIN', 'STAFF']));

// ==========================================
// ORDERS
// ==========================================

adminRoutes.get('/orders', (_req, res) => {
  res.json({ success: true, data: getStore().orders });
});

adminRoutes.get('/orders/:id', (req, res, next) => {
  const order = findOrderById(req.params.id);
  if (!order) {
    next(ApiError.notFound('Order not found.', 'ORDER_NOT_FOUND'));
    return;
  }
  res.json({ success: true, data: order });
});

adminRoutes.patch('/orders/:id/status', (req, res, next) => {
  const parsed = updateOrderStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    next(ApiError.badRequest(parsed.error.issues[0]?.message ?? 'Invalid status update.', 'VALIDATION_ERROR'));
    return;
  }

  const order = updateOrderStatus(
    req.params.id,
    parsed.data.status,
    parsed.data.note,
    req.auth!.name,
  );
  if (!order) {
    next(ApiError.notFound('Order not found.', 'ORDER_NOT_FOUND'));
    return;
  }

  if (parsed.data.status === 'Completed' && order.assignedRiderId) {
    const rider = getStore().riders.find((r) => r.id === order.assignedRiderId);
    if (rider) {
      emitDeliveryCompleted(order, rider);
      res.json({ success: true, data: order });
      return;
    }
  }

  emitOrderUpdated(order);
  res.json({ success: true, data: order });
});

adminRoutes.post('/orders/:id/assign-rider', (req, res, next) => {
  const parsed = assignRiderSchema.safeParse(req.body);
  if (!parsed.success) {
    next(ApiError.badRequest(parsed.error.issues[0]?.message ?? 'Invalid rider assignment.', 'VALIDATION_ERROR'));
    return;
  }

  const result = assignRiderToOrder(req.params.id, parsed.data.riderId);
  if (!result) {
    next(ApiError.notFound('Order or rider not found.', 'NOT_FOUND'));
    return;
  }

  emitOrderUpdated(result.order);
  emitRiderUpdated(result.rider);

  res.json({
    success: true,
    message: `Delivery assigned to ${result.rider.name}.`,
    data: result,
  });
});

adminRoutes.post('/orders/:id/unassign-rider', (req, res, next) => {
  const parsed = unassignRiderSchema.safeParse(req.body);
  if (!parsed.success) {
    next(
      ApiError.badRequest(
        parsed.error.issues[0]?.message ?? 'Invalid unassign request.',
        'VALIDATION_ERROR',
      ),
    );
    return;
  }

  const result = unassignRiderFromOrder(req.params.id, parsed.data?.note, req.auth!.name);
  if (result.status === 'not_found') {
    next(ApiError.notFound('Order not found.', 'ORDER_NOT_FOUND'));
    return;
  }
  if (result.status === 'conflict') {
    next(ApiError.conflict(result.message, 'ORDER_ALREADY_DISPATCHED'));
    return;
  }
  if (result.status === 'not_assigned') {
    res.json({
      success: true,
      message: 'No rider is currently assigned to this order.',
      data: { order: result.order, rider: null },
    });
    return;
  }

  if (result.rider) {
    emitRiderUnassigned(result.order, result.rider);
  } else {
    emitOrderUpdated(result.order);
  }

  res.json({
    success: true,
    message: 'Rider unassigned from order.',
    data: { order: result.order, rider: result.rider },
  });
});

// ==========================================
// RIDERS
// ==========================================

adminRoutes.get('/riders', (_req, res) => {
  res.json({ success: true, data: getStore().riders });
});

adminRoutes.post('/riders', (req, res, next) => {
  const parsed = createRiderSchema.safeParse(req.body);
  if (!parsed.success) {
    next(ApiError.badRequest(parsed.error.issues[0]?.message ?? 'Invalid rider data.', 'VALIDATION_ERROR'));
    return;
  }

  const result = createRiderRecord(parsed.data);
  emitRiderUpdated(result.rider);
  res.status(201).json({ success: true, data: result.rider });
});

adminRoutes.patch('/riders/:id', (req, res, next) => {
  const parsed = updateRiderSchema.safeParse(req.body);
  if (!parsed.success) {
    next(ApiError.badRequest(parsed.error.issues[0]?.message ?? 'Invalid rider update.', 'VALIDATION_ERROR'));
    return;
  }

  const rider = updateRiderRecord(req.params.id, parsed.data);
  if (!rider) {
    next(ApiError.notFound('Rider not found.', 'RIDER_NOT_FOUND'));
    return;
  }

  emitRiderUpdated(rider);
  res.json({ success: true, data: rider });
});

adminRoutes.delete('/riders/:id', (req, res, next) => {
  const ok = deleteRiderRecord(req.params.id);
  if (!ok) {
    next(ApiError.notFound('Rider not found.', 'RIDER_NOT_FOUND'));
    return;
  }
  res.json({ success: true, message: 'Rider removed.' });
});

// ==========================================
// PRODUCTS (LIVE SYNC -> CUSTOMER STOREFRONT)
// ==========================================

adminRoutes.get('/products', (_req, res) => {
  res.json({ success: true, data: getStore().products });
});

adminRoutes.post('/products', (req, res, next) => {
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) {
    next(ApiError.badRequest(parsed.error.issues[0]?.message ?? 'Invalid product.', 'VALIDATION_ERROR'));
    return;
  }

  const store = getStore();
  const product = {
    id: parsed.data.id || `prod-${randomUUID().slice(0, 8)}`,
    categorySlug: parsed.data.categorySlug,
    name: parsed.data.name,
    description: parsed.data.description,
    basePrice: parsed.data.basePrice,
    discountPrice: parsed.data.discountPrice ?? undefined,
    imageUrl: parsed.data.imageUrl,
    available: parsed.data.available,
    badge: parsed.data.badge ?? undefined,
    optionGroups: parsed.data.optionGroups ?? [],
  };

  store.products.unshift(product);
  persistStore();
  emitCatalogUpdated('products');
  res.status(201).json({ success: true, data: product });
});

adminRoutes.patch('/products/:id', (req, res, next) => {
  const parsed = productSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    next(ApiError.badRequest(parsed.error.issues[0]?.message ?? 'Invalid product update.', 'VALIDATION_ERROR'));
    return;
  }

  const store = getStore();
  const product = store.products.find((p) => p.id === req.params.id);
  if (!product) {
    next(ApiError.notFound('Product not found.', 'PRODUCT_NOT_FOUND'));
    return;
  }

  if (parsed.data.categorySlug !== undefined) product.categorySlug = parsed.data.categorySlug;
  if (parsed.data.name !== undefined) product.name = parsed.data.name;
  if (parsed.data.description !== undefined) product.description = parsed.data.description;
  if (parsed.data.basePrice !== undefined) product.basePrice = parsed.data.basePrice;
  if (parsed.data.discountPrice !== undefined) {
    product.discountPrice = parsed.data.discountPrice ?? undefined;
  }
  if (parsed.data.imageUrl !== undefined) product.imageUrl = parsed.data.imageUrl;
  if (parsed.data.available !== undefined) product.available = parsed.data.available;
  if (parsed.data.badge !== undefined) product.badge = parsed.data.badge ?? undefined;
  if (parsed.data.optionGroups !== undefined) product.optionGroups = parsed.data.optionGroups;

  persistStore();
  emitCatalogUpdated('products');
  res.json({ success: true, data: product });
});

adminRoutes.delete('/products/:id', (req, res, next) => {
  const store = getStore();
  const idx = store.products.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    next(ApiError.notFound('Product not found.', 'PRODUCT_NOT_FOUND'));
    return;
  }
  store.products.splice(idx, 1);
  persistStore();
  emitCatalogUpdated('products');
  res.json({ success: true, message: 'Product deleted.' });
});

// ==========================================
// CATEGORIES (LIVE SYNC -> CUSTOMER STOREFRONT)
// ==========================================

adminRoutes.get('/categories', (_req, res) => {
  res.json({ success: true, data: getStore().categories });
});

adminRoutes.post('/categories', (req, res, next) => {
  const parsed = categorySchema.safeParse(req.body);
  if (!parsed.success) {
    next(ApiError.badRequest(parsed.error.issues[0]?.message ?? 'Invalid category.', 'VALIDATION_ERROR'));
    return;
  }

  const store = getStore();
  const category = {
    id: parsed.data.id || `cat-${randomUUID().slice(0, 8)}`,
    slug: parsed.data.slug,
    name: parsed.data.name,
    description: parsed.data.description,
    imageUrl: parsed.data.imageUrl,
    isActive: parsed.data.isActive,
  };
  store.categories.push(category);
  persistStore();
  emitCatalogUpdated('categories');
  res.status(201).json({ success: true, data: category });
});

adminRoutes.patch('/categories/:id', (req, res, next) => {
  const parsed = categorySchema.partial().safeParse(req.body);
  if (!parsed.success) {
    next(ApiError.badRequest(parsed.error.issues[0]?.message ?? 'Invalid category update.', 'VALIDATION_ERROR'));
    return;
  }

  const store = getStore();
  const category = store.categories.find((c) => c.id === req.params.id);
  if (!category) {
    next(ApiError.notFound('Category not found.', 'CATEGORY_NOT_FOUND'));
    return;
  }

  Object.assign(category, parsed.data);
  persistStore();
  emitCatalogUpdated('categories');
  res.json({ success: true, data: category });
});

adminRoutes.delete('/categories/:id', (req, res, next) => {
  const store = getStore();
  const idx = store.categories.findIndex((c) => c.id === req.params.id);
  if (idx === -1) {
    next(ApiError.notFound('Category not found.', 'CATEGORY_NOT_FOUND'));
    return;
  }
  store.categories.splice(idx, 1);
  persistStore();
  emitCatalogUpdated('categories');
  res.json({ success: true, message: 'Category deleted.' });
});

// ==========================================
// PROMOTIONS (LIVE SYNC -> CUSTOMER STOREFRONT)
// ==========================================

adminRoutes.get('/promotions', (_req, res) => {
  res.json({ success: true, data: getStore().promotions });
});

adminRoutes.post('/promotions', (req, res, next) => {
  const parsed = promotionSchema.safeParse(req.body);
  if (!parsed.success) {
    next(ApiError.badRequest(parsed.error.issues[0]?.message ?? 'Invalid promotion.', 'VALIDATION_ERROR'));
    return;
  }

  const store = getStore();
  const promotion = {
    id: parsed.data.id || `promo-${randomUUID().slice(0, 8)}`,
    kind: parsed.data.kind,
    title: parsed.data.title,
    subtitle: parsed.data.subtitle,
    badgeText: parsed.data.badgeText,
    discountLabel: parsed.data.discountLabel,
    pricePkr: parsed.data.pricePkr ?? undefined,
    originalPricePkr: parsed.data.originalPricePkr ?? undefined,
    imageUrl: parsed.data.imageUrl,
    placementLabel: parsed.data.placementLabel,
    ctaLabel: parsed.data.ctaLabel,
    isActive: parsed.data.isActive,
  };
  store.promotions.unshift(promotion);
  persistStore();
  emitCatalogUpdated('promotions');
  res.status(201).json({ success: true, data: promotion });
});

adminRoutes.patch('/promotions/:id', (req, res, next) => {
  const parsed = promotionSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    next(ApiError.badRequest(parsed.error.issues[0]?.message ?? 'Invalid promotion update.', 'VALIDATION_ERROR'));
    return;
  }

  const store = getStore();
  const promo = store.promotions.find((p) => p.id === req.params.id);
  if (!promo) {
    next(ApiError.notFound('Promotion not found.', 'PROMOTION_NOT_FOUND'));
    return;
  }

  Object.assign(promo, {
    ...parsed.data,
    pricePkr: parsed.data.pricePkr === null ? undefined : (parsed.data.pricePkr ?? promo.pricePkr),
    originalPricePkr:
      parsed.data.originalPricePkr === null
        ? undefined
        : (parsed.data.originalPricePkr ?? promo.originalPricePkr),
  });
  persistStore();
  emitCatalogUpdated('promotions');
  res.json({ success: true, data: promo });
});

adminRoutes.delete('/promotions/:id', (req, res, next) => {
  const store = getStore();
  const idx = store.promotions.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    next(ApiError.notFound('Promotion not found.', 'PROMOTION_NOT_FOUND'));
    return;
  }
  store.promotions.splice(idx, 1);
  persistStore();
  emitCatalogUpdated('promotions');
  res.json({ success: true, message: 'Promotion deleted.' });
});

// ==========================================
// BRANCHES, ZONES, CUSTOMERS, CONTENT, REPORTS, STAFF
// ==========================================

adminRoutes.get('/branches', (_req, res) => {
  res.json({ success: true, data: getStore().branches });
});

adminRoutes.post('/branches', (req, res, next) => {
  const parsed = branchSchema.safeParse(req.body);
  if (!parsed.success) {
    next(ApiError.badRequest(parsed.error.issues[0]?.message ?? 'Invalid branch data.', 'VALIDATION_ERROR'));
    return;
  }
  const store = getStore();
  const branch = { ...parsed.data, id: parsed.data.id || `branch-${randomUUID().slice(0, 8)}` };
  store.branches.push(branch);
  persistStore();
  emitCatalogUpdated('branches');
  res.status(201).json({ success: true, data: branch });
});

adminRoutes.patch('/branches/:id', (req, res, next) => {
  const parsed = branchSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    next(ApiError.badRequest(parsed.error.issues[0]?.message ?? 'Invalid branch update.', 'VALIDATION_ERROR'));
    return;
  }
  const store = getStore();
  const branch = store.branches.find((b) => b.id === req.params.id);
  if (!branch) {
    next(ApiError.notFound('Branch not found.', 'BRANCH_NOT_FOUND'));
    return;
  }
  Object.assign(branch, parsed.data);
  persistStore();
  emitCatalogUpdated('branches');
  res.json({ success: true, data: branch });
});

adminRoutes.get('/zones', (_req, res) => {
  res.json({ success: true, data: getStore().zones });
});

adminRoutes.post('/zones', (req, res, next) => {
  const parsed = zoneSchema.safeParse(req.body);
  if (!parsed.success) {
    next(ApiError.badRequest(parsed.error.issues[0]?.message ?? 'Invalid delivery zone.', 'VALIDATION_ERROR'));
    return;
  }
  const store = getStore();
  const zone = { ...parsed.data, id: parsed.data.id || `zone-${randomUUID().slice(0, 8)}` };
  store.zones.push(zone);
  persistStore();
  emitCatalogUpdated('zones');
  res.status(201).json({ success: true, data: zone });
});

adminRoutes.patch('/zones/:id', (req, res, next) => {
  const parsed = zoneSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    next(ApiError.badRequest(parsed.error.issues[0]?.message ?? 'Invalid zone update.', 'VALIDATION_ERROR'));
    return;
  }
  const store = getStore();
  const zone = store.zones.find((z) => z.id === req.params.id);
  if (!zone) {
    next(ApiError.notFound('Delivery zone not found.', 'ZONE_NOT_FOUND'));
    return;
  }
  Object.assign(zone, parsed.data);
  persistStore();
  emitCatalogUpdated('zones');
  res.json({ success: true, data: zone });
});

adminRoutes.get('/customers', (_req, res) => {
  res.json({ success: true, data: getStore().customers });
});

adminRoutes.get('/content', (_req, res) => {
  res.json({ success: true, data: getStore().websiteContent });
});

adminRoutes.put('/content', (req, res) => {
  const store = getStore();
  store.websiteContent = {
    heroBanners: Array.isArray(req.body?.heroBanners)
      ? req.body.heroBanners
      : store.websiteContent.heroBanners,
    promoBanners: Array.isArray(req.body?.promoBanners)
      ? req.body.promoBanners
      : store.websiteContent.promoBanners,
    contact: req.body?.contact ?? store.websiteContent.contact,
    updatedAt: new Date().toISOString(),
  };
  persistStore();
  emitCatalogUpdated('content');
  res.json({ success: true, data: store.websiteContent });
});

adminRoutes.get('/reports', (req, res) => {
  const rangeParam = typeof req.query.range === 'string' ? req.query.range : 'today';
  const range =
    rangeParam === '7d' || rangeParam === '30d' || rangeParam === 'all' ? rangeParam : 'today';
  res.json({ success: true, data: computeLiveReports(range) });
});

adminRoutes.get('/staff', requireRole(['ADMIN']), (_req, res) => {
  const staff = getStore().users.map(toStaffMemberView);
  res.json({ success: true, data: staff });
});

adminRoutes.post('/staff', requireRole(['ADMIN']), (req, res, next) => {
  const parsed = staffSchema.safeParse(req.body);
  if (!parsed.success) {
    next(ApiError.badRequest(parsed.error.issues[0]?.message ?? 'Invalid staff data.', 'VALIDATION_ERROR'));
    return;
  }
  const user = createOrUpdateStaffMember(parsed.data);
  res.status(201).json({ success: true, data: user });
});

adminRoutes.patch('/staff/:id', requireRole(['ADMIN']), (req, res, next) => {
  const store = getStore();
  const existing = store.users.find((u) => u.id === req.params.id);
  if (!existing) {
    next(ApiError.notFound('Staff member not found.', 'STAFF_NOT_FOUND'));
    return;
  }
  const parsed = staffSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    next(ApiError.badRequest(parsed.error.issues[0]?.message ?? 'Invalid staff update.', 'VALIDATION_ERROR'));
    return;
  }
  const updated = createOrUpdateStaffMember({
    id: existing.id,
    name: parsed.data.name ?? existing.name,
    email: parsed.data.email ?? existing.email,
    phone: parsed.data.phone ?? existing.phone,
    role:
      parsed.data.role ??
      (existing.role === 'ADMIN' ? 'Admin' : existing.role === 'RIDER' ? 'Rider' : 'Staff'),
    status: parsed.data.status ?? existing.status,
    branchName: parsed.data.branchName ?? existing.branchName,
    password: parsed.data.password,
  });
  res.json({ success: true, data: updated });
});

export { adminRoutes };
