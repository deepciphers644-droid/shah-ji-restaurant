import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  INITIAL_ADMIN_BRANCHES,
  INITIAL_ADMIN_CUSTOMERS,
  INITIAL_ADMIN_DELIVERY_ZONES,
  INITIAL_ADMIN_RIDERS,
  INITIAL_HERO_BANNERS,
  INITIAL_WEBSITE_CONTACT,
  INITIAL_WEBSITE_PROMO_BANNERS,
} from './seed-data/data/adminRestaurantOps.ts';
import {
  INITIAL_ADMIN_CATEGORIES,
  INITIAL_ADMIN_ORDERS,
  INITIAL_ADMIN_PRODUCTS,
  INITIAL_ADMIN_PROMOTIONS,
} from './seed-data/data/adminOperations.ts';
import {
  INITIAL_ADMIN_SETTINGS,
  INITIAL_ADMIN_STAFF,
} from './seed-data/data/adminModule4Data.ts';
import type {
  AdminBranch,
  AdminCategory,
  AdminCustomer,
  AdminDeliveryZone,
  AdminHeroBanner,
  AdminManagedOrder,
  AdminOrderLineItem,
  AdminOrderStatus,
  AdminPaymentMethod,
  AdminPaymentStatus,
  AdminProduct,
  AdminPromotion,
  AdminRider,
  AdminRiderAvailability,
  AdminRiderDeliveryStatus,
  AdminSettingsState,
  AdminStaffMember,
  AdminStaffRole,
  AdminStaffStatus,
  AdminWebsiteContactSettings,
  AdminWebsitePromoBanner,
} from './seed-data/types/admin.ts';
import { hashPassword, type ServerUserRole } from '../utils/auth.ts';
import { estimateEtaMinutes, haversineDistanceKm, isValidLatLng } from '../utils/geo.ts';
import { logger } from '../utils/logger.ts';

export interface StoredUserRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: ServerUserRole;
  status: 'Active' | 'Inactive';
  branchName: string;
  passwordHash: string | null;
  riderId?: string;
  lastActiveAt: string;
  createdAt: string;
}

export interface PublicUserRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: ServerUserRole;
  status: 'Active' | 'Inactive';
  branchName: string;
  riderId?: string;
  hasPassword: boolean;
  lastActiveAt: string;
  createdAt: string;
}

export interface StoredRider extends AdminRider {
  email?: string;
  branchId?: string;
  lastKnownLat?: number;
  lastKnownLng?: number;
  lastLocationAt?: string;
  accuracyM?: number;
}

export interface StoredRiderLocation {
  id: string;
  riderId: string;
  orderId?: string;
  lat: number;
  lng: number;
  accuracyM?: number;
  heading?: number;
  speedMps?: number;
  recordedAt: string;
}

export interface StoredOrder extends AdminManagedOrder {
  branchId?: string;
  deliveryZoneId?: string;
  pickupLat?: number;
  pickupLng?: number;
  deliveryLat?: number;
  deliveryLng?: number;
  deliveryArea?: string;
  deliveryCity?: string;
  riderDeliveryStatus?: AdminRiderDeliveryStatus;
  riderLastLat?: number;
  riderLastLng?: number;
  riderLastLocationAt?: string;
  etaMinutes?: number;
  distanceKm?: number;
  riderAcceptedAt?: string;
  pickedUpAt?: string;
  deliveredAt?: string;
  createdAt: string;
  updatedAt: string;
  source: 'seed' | 'customer_checkout';
}

export interface StoredWebsiteContent {
  heroBanners: AdminHeroBanner[];
  promoBanners: AdminWebsitePromoBanner[];
  contact: AdminWebsiteContactSettings;
  updatedAt: string;
}

export interface PersistedDatabase {
  version: number;
  adminSetupClaimed: boolean;
  nextOrderSeq: number;
  users: StoredUserRecord[];
  categories: AdminCategory[];
  products: AdminProduct[];
  promotions: AdminPromotion[];
  branches: AdminBranch[];
  zones: AdminDeliveryZone[];
  customers: AdminCustomer[];
  riders: StoredRider[];
  riderLocations: StoredRiderLocation[];
  orders: StoredOrder[];
  websiteContent: StoredWebsiteContent;
  settings: AdminSettingsState;
  updatedAt: string;
}

export const STORAGE_MODE = 'persistent-json-store' as const;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '../../data');
const LEGACY_STORE_PATH = path.join(DATA_DIR, 'shazi-store.json');
const STORE_PATH = path.join(DATA_DIR, 'sha-g-store.json');

let db: PersistedDatabase | null = null;

function nowIso(): string {
  return new Date().toISOString();
}

function formatTimeLabel(date = new Date()): string {
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function formatDateTimeLabel(date = new Date()): string {
  const datePart = date.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  });
  return `${datePart} · ${formatTimeLabel(date)}`;
}

function mapStaffRoleToServerRole(role: AdminStaffRole): ServerUserRole {
  if (role === 'Admin') return 'ADMIN';
  if (role === 'Rider') return 'RIDER';
  return 'STAFF';
}

export function mapServerRoleToStaffRole(role: ServerUserRole): AdminStaffRole {
  if (role === 'ADMIN') return 'Admin';
  if (role === 'RIDER') return 'Rider';
  return 'Staff';
}

export function toPublicUser(user: StoredUserRecord): PublicUserRecord {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    status: user.status,
    branchName: user.branchName,
    riderId: user.riderId,
    hasPassword: Boolean(user.passwordHash),
    lastActiveAt: user.lastActiveAt,
    createdAt: user.createdAt,
  };
}

export function toStaffMemberView(user: StoredUserRecord): AdminStaffMember {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: mapServerRoleToStaffRole(user.role),
    status: user.status,
    branchName: user.branchName,
    lastActiveLabel: user.lastActiveAt
      ? formatDateTimeLabel(new Date(user.lastActiveAt))
      : 'Never',
  };
}

function createSeedDatabase(): PersistedDatabase {
  const ts = nowIso();

  const branches = INITIAL_ADMIN_BRANCHES.map((b) => ({ ...b }));
  const primaryBranch = branches[0];

  const riders: StoredRider[] = INITIAL_ADMIN_RIDERS.map((r) => {
    const matchedBranch = branches.find((b) => b.name === r.branchName) ?? primaryBranch;
    const matchedStaff = INITIAL_ADMIN_STAFF.find(
      (s) => s.role === 'Rider' && s.phone === r.phone,
    );
    return {
      ...r,
      email: matchedStaff?.email,
      branchId: matchedBranch?.id,
      lastKnownLat: r.activeLat ?? matchedBranch?.lat,
      lastKnownLng: r.activeLng ?? matchedBranch?.lng,
      lastLocationAt: ts,
    };
  });

  // Never seed hardcoded plaintext passwords or known default hashes.
  const users: StoredUserRecord[] = INITIAL_ADMIN_STAFF.map((member) => {
    const matchedRider = riders.find((r) => r.phone === member.phone || r.email === member.email);
    return {
      id: member.id,
      name: member.name,
      email: member.email.toLowerCase(),
      phone: member.phone,
      role: mapStaffRoleToServerRole(member.role),
      status: member.status,
      branchName: member.branchName,
      passwordHash: null,
      riderId: matchedRider?.id,
      lastActiveAt: ts,
      createdAt: ts,
    };
  });

  const orders: StoredOrder[] = INITIAL_ADMIN_ORDERS.map((ord) => {
    const branchKeyword = ord.branchName?.split('—')[1]?.trim().toLowerCase() ?? '';
    const branch =
      (ord.branchName
        ? branches.find((b) => b.name.toLowerCase() === ord.branchName!.toLowerCase())
        : undefined) ??
      (branchKeyword
        ? branches.find(
            (b) =>
              b.name.toLowerCase().includes(branchKeyword) ||
              branchKeyword.includes(b.areaName.toLowerCase()),
          )
        : undefined) ??
      primaryBranch;
    const zone = INITIAL_ADMIN_DELIVERY_ZONES.find(
      (z) => ord.deliveryAddress?.toLowerCase().includes(z.areaName.toLowerCase()),
    );
    const assignedRider = ord.assignedRiderId
      ? riders.find((r) => r.id === ord.assignedRiderId)
      : undefined;

    return {
      ...ord,
      items: ord.items.map((i) => ({ ...i })),
      timeline: ord.timeline.map((t) => ({ ...t })),
      branchId: branch?.id,
      branchName: ord.branchName ?? branch?.name,
      deliveryZoneId: zone?.id,
      pickupLat: branch?.lat ?? 31.47,
      pickupLng: branch?.lng ?? 74.273,
      deliveryLat: zone?.lat ?? (ord.orderType === 'Delivery' ? 31.462 : undefined),
      deliveryLng: zone?.lng ?? (ord.orderType === 'Delivery' ? 74.289 : undefined),
      deliveryArea: zone?.areaName,
      deliveryCity: zone?.cityName ?? 'Lahore',
      riderDeliveryStatus: assignedRider
        ? ord.status === 'Out for Delivery'
          ? 'En Route'
          : ord.status === 'Completed'
            ? 'Delivered'
            : 'Assigned'
        : undefined,
      riderLastLat: assignedRider?.lastKnownLat,
      riderLastLng: assignedRider?.lastKnownLng,
      riderLastLocationAt: assignedRider?.lastLocationAt,
      etaMinutes: zone?.estimatedMinutes ?? 35,
      createdAt: ts,
      updatedAt: ts,
      source: 'seed',
    };
  });

  return {
    version: 1,
    adminSetupClaimed: false,
    nextOrderSeq: 1029,
    users,
    categories: INITIAL_ADMIN_CATEGORIES.map((c) => ({ ...c })),
    products: INITIAL_ADMIN_PRODUCTS.map((p) => ({
      ...p,
      optionGroups: p.optionGroups.map((g) => ({
        ...g,
        options: g.options.map((o) => ({ ...o })),
      })),
    })),
    promotions: INITIAL_ADMIN_PROMOTIONS.map((p) => ({ ...p })),
    branches,
    zones: INITIAL_ADMIN_DELIVERY_ZONES.map((z) => ({ ...z })),
    customers: INITIAL_ADMIN_CUSTOMERS.map((c) => ({
      ...c,
      orderHistory: c.orderHistory.map((h) => ({ ...h })),
    })),
    riders,
    riderLocations: [],
    orders,
    websiteContent: {
      heroBanners: INITIAL_HERO_BANNERS.map((b) => ({ ...b })),
      promoBanners: INITIAL_WEBSITE_PROMO_BANNERS.map((b) => ({ ...b })),
      contact: { ...INITIAL_WEBSITE_CONTACT },
      updatedAt: ts,
    },
    settings: {
      adminProfile: { ...INITIAL_ADMIN_SETTINGS.adminProfile },
      restaurantInfo: { ...INITIAL_ADMIN_SETTINGS.restaurantInfo },
      notifications: { ...INITIAL_ADMIN_SETTINGS.notifications },
      general: { ...INITIAL_ADMIN_SETTINGS.general },
      account: { ...INITIAL_ADMIN_SETTINGS.account },
    },
    updatedAt: ts,
  };
}

function ensureLoaded(): PersistedDatabase {
  if (db) return db;
  try {
    if (!fs.existsSync(STORE_PATH) && fs.existsSync(LEGACY_STORE_PATH)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.copyFileSync(LEGACY_STORE_PATH, STORE_PATH);
      logger.info(
        'Copied legacy store shazi-store.json to sha-g-store.json (original left untouched).',
      );
    }
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as PersistedDatabase;
      if (parsed && typeof parsed.version === 'number' && Array.isArray(parsed.orders)) {
        db = parsed;
        return db;
      }
    }
  } catch (err) {
    logger.warn('Failed to parse persisted store, initializing clean seed.', err);
  }

  db = createSeedDatabase();
  persistStore();
  return db;
}

export function persistStore(): void {
  if (!db) return;
  db.updatedAt = nowIso();
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

export function getStore(): PersistedDatabase {
  return ensureLoaded();
}

export function initStore(): PersistedDatabase {
  const store = ensureLoaded();
  logger.info(
    `Store ready (${STORAGE_MODE}) · ${store.products.length} products · ${store.orders.length} orders · ${store.riders.length} riders`,
  );
  return store;
}

// ==========================================
// AUTH & ADMIN FIRST-RUN SETUP
// ==========================================

export function isAdminSetupNeeded(): boolean {
  const store = ensureLoaded();
  const hasEnvPassword = Boolean(process.env.ADMIN_INITIAL_PASSWORD?.trim());
  if (hasEnvPassword) return false;
  const hasAdminWithPassword = store.users.some(
    (u) => u.role === 'ADMIN' && u.status === 'Active' && Boolean(u.passwordHash),
  );
  return !store.adminSetupClaimed && !hasAdminWithPassword;
}

export function getPrimaryAdminEmail(): string {
  const store = ensureLoaded();
  const admin = store.users.find((u) => u.role === 'ADMIN');
  return admin?.email ?? 'admin@shahji.pk';
}

export function claimInitialAdminSetup(params: {
  email: string;
  name?: string;
  password: string;
}): StoredUserRecord {
  const store = ensureLoaded();
  if (!isAdminSetupNeeded()) {
    throw new Error('ADMIN_ALREADY_CONFIGURED');
  }

  const normalizedEmail = params.email.trim().toLowerCase();
  const passwordHash = hashPassword(params.password);
  const ts = nowIso();

  let admin = store.users.find((u) => u.email === normalizedEmail || u.role === 'ADMIN');
  if (admin) {
    admin.email = normalizedEmail;
    if (params.name?.trim()) admin.name = params.name.trim();
    admin.role = 'ADMIN';
    admin.status = 'Active';
    admin.passwordHash = passwordHash;
    admin.lastActiveAt = ts;
  } else {
    admin = {
      id: `staff-${randomUUID().slice(0, 8)}`,
      name: params.name?.trim() || 'Sha G Admin',
      email: normalizedEmail,
      phone: '0300-0000000',
      role: 'ADMIN',
      status: 'Active',
      branchName: store.branches[0]?.name ?? 'Sha G — Johar Town',
      passwordHash,
      lastActiveAt: ts,
      createdAt: ts,
    };
    store.users.unshift(admin);
  }

  store.adminSetupClaimed = true;
  persistStore();
  return admin;
}

export function findUserByEmail(email: string): StoredUserRecord | undefined {
  const normalized = email.trim().toLowerCase();
  return ensureLoaded().users.find((u) => u.email.toLowerCase() === normalized);
}

export function findUserById(id: string): StoredUserRecord | undefined {
  return ensureLoaded().users.find((u) => u.id === id);
}

export function touchUserLastActive(userId: string): void {
  const user = findUserById(userId);
  if (!user) return;
  user.lastActiveAt = nowIso();
  persistStore();
}

// ==========================================
// SERVER-AUTHORITATIVE CATALOG
// ==========================================

export function getPublicCatalog() {
  const store = ensureLoaded();
  const activeCategories = store.categories.filter((c) => c.isActive);
  const activePromotions = store.promotions.filter((p) => p.isActive);
  const activeBranches = store.branches.filter((b) => b.isActive);
  const activeZones = store.zones.filter((z) => z.isAvailable);

  return {
    categories: activeCategories,
    products: store.products,
    promotions: activePromotions,
    branches: activeBranches,
    zones: activeZones,
    websiteContent: store.websiteContent,
    updatedAt: store.updatedAt,
  };
}

// ==========================================
// SERVER-AUTHORITATIVE ORDER CREATION
// ==========================================

export interface CheckoutItemInput {
  productId: string;
  quantity: number;
  selectedOptionIds?: Record<string, string[]>;
  instructions?: string;
}

export interface CreateOrderInput {
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  orderType: 'Delivery' | 'Pickup';
  paymentMethod: AdminPaymentMethod;
  branchId?: string;
  branchName?: string;
  deliveryZoneId?: string;
  deliveryArea?: string;
  deliveryCity?: string;
  deliveryAddress?: string;
  deliveryLat?: number;
  deliveryLng?: number;
  customerInstructions?: string;
  items: CheckoutItemInput[];
}

export function createCustomerOrder(input: CreateOrderInput): StoredOrder {
  const store = ensureLoaded();
  const ts = nowIso();

  const hasCustomerGps = isValidLatLng(input.deliveryLat, input.deliveryLng);

  let branch: AdminBranch | undefined;
  let zone: AdminDeliveryZone | undefined;

  if (input.orderType === 'Pickup') {
    // Pickup MUST reference an existing, active branch — never silently fall back
    const requestedBranch =
      (input.branchId ? store.branches.find((b) => b.id === input.branchId) : undefined) ??
      (input.branchName
        ? store.branches.find((b) => b.name.toLowerCase() === input.branchName!.toLowerCase())
        : undefined);

    if (!requestedBranch || !requestedBranch.isActive) {
      throw new Error('BRANCH_NOT_FOUND_OR_INACTIVE');
    }
    branch = requestedBranch;
  } else {
    // Delivery: resolve canonical zone (or legacy `area-*` alias -> `zone-area-*`)
    const findZoneById = (rawId: string | undefined): AdminDeliveryZone | undefined => {
      if (!rawId) return undefined;
      const trimmed = rawId.trim();
      const canonical = trimmed.startsWith('area-') ? `zone-${trimmed}` : trimmed;
      return store.zones.find((z) => z.id === canonical || z.id === trimmed);
    };

    zone = findZoneById(input.deliveryZoneId);

    if (!zone && input.deliveryArea?.trim()) {
      const areaLower = input.deliveryArea.trim().toLowerCase();
      const cityLower = input.deliveryCity?.trim().toLowerCase();
      zone =
        (cityLower
          ? store.zones.find(
              (z) =>
                z.areaName.toLowerCase() === areaLower &&
                z.cityName.toLowerCase() === cityLower,
            )
          : undefined) ??
        store.zones.find((z) => z.areaName.toLowerCase() === areaLower);
    }

    // If zone ID/area is unknown or missing, try resolving by customer GPS coordinates
    if (!zone && hasCustomerGps) {
      let bestDist = Number.POSITIVE_INFINITY;
      for (const candidate of store.zones) {
        if (!candidate.isAvailable) continue;
        const dist = haversineDistanceKm(
          { lat: input.deliveryLat!, lng: input.deliveryLng! },
          { lat: candidate.lat, lng: candidate.lng },
        );
        if (dist <= candidate.radiusKm && dist < bestDist) {
          bestDist = dist;
          zone = candidate;
        }
      }
    }

    if (!zone || !zone.isAvailable) {
      throw new Error('ZONE_NOT_FOUND_OR_UNSERVICEABLE');
    }

    branch =
      (zone.branchId ? store.branches.find((b) => b.id === zone!.branchId) : undefined) ??
      store.branches.find((b) => b.isActive && b.cityName.toLowerCase() === zone!.cityName.toLowerCase());

    if (!branch) {
      throw new Error('BRANCH_NOT_FOUND_OR_INACTIVE');
    }
  }

  // Recompute line items strictly from server catalog prices
  let subtotalPkr = 0;
  const lineItems: AdminOrderLineItem[] = [];

  for (let idx = 0; idx < input.items.length; idx += 1) {
    const reqItem = input.items[idx];
    const product = store.products.find((p) => p.id === reqItem.productId);
    if (!product) {
      throw new Error(`PRODUCT_NOT_FOUND:${reqItem.productId}`);
    }
    if (!product.available) {
      throw new Error(`PRODUCT_UNAVAILABLE:${product.name}`);
    }

    const baseUnitPrice =
      typeof product.discountPrice === 'number' && product.discountPrice > 0
        ? product.discountPrice
        : product.basePrice;

    let optionsDelta = 0;
    const chosenLabels: string[] = [];

    if (reqItem.selectedOptionIds && product.optionGroups?.length) {
      for (const group of product.optionGroups) {
        const selectedIds = reqItem.selectedOptionIds[group.id] ?? [];
        for (const optId of selectedIds) {
          const opt = group.options.find((o) => o.id === optId);
          if (opt) {
            optionsDelta += opt.priceDelta;
            chosenLabels.push(`${group.name}: ${opt.name}`);
          }
        }
      }
    }

    const unitPricePkr = Math.max(0, Math.round(baseUnitPrice + optionsDelta));
    const quantity = Math.max(1, Math.min(50, Math.floor(reqItem.quantity)));
    subtotalPkr += unitPricePkr * quantity;

    const optionsSummaryParts = [...chosenLabels];
    if (reqItem.instructions?.trim()) {
      optionsSummaryParts.push(`Note: ${reqItem.instructions.trim()}`);
    }

    lineItems.push({
      id: `li-${randomUUID().slice(0, 8)}`,
      productName: product.name,
      quantity,
      unitPricePkr,
      optionsSummary: optionsSummaryParts.length > 0 ? optionsSummaryParts.join(' · ') : undefined,
    });
  }

  const deliveryFeePkr =
    input.orderType === 'Delivery' ? zone!.deliveryChargePkr : 0;
  const totalPkr = subtotalPkr + deliveryFeePkr;

  const deliveryLat =
    input.orderType === 'Delivery'
      ? hasCustomerGps
        ? input.deliveryLat
        : zone!.lat
      : undefined;
  const deliveryLng =
    input.orderType === 'Delivery'
      ? hasCustomerGps
        ? input.deliveryLng
        : zone!.lng
      : undefined;

  const distanceKm =
    input.orderType === 'Delivery' &&
    isValidLatLng(branch.lat, branch.lng) &&
    isValidLatLng(deliveryLat, deliveryLng)
      ? Math.round(
          haversineDistanceKm(
            { lat: branch.lat, lng: branch.lng },
            { lat: deliveryLat!, lng: deliveryLng! },
          ) * 100,
        ) / 100
      : undefined;

  // Delivery fee and ETA always come from the authoritative server zone (never client)
  const estimatedMinutes =
    input.orderType === 'Delivery' ? zone!.estimatedMinutes : 25;

  const orderSeq = store.nextOrderSeq;
  store.nextOrderSeq += 1;
  const orderNumber = `SHAG-${orderSeq}`;

  const order: StoredOrder = {
    id: `ord-${orderSeq}-${randomUUID().slice(0, 4)}`,
    orderNumber,
    customerName: input.customerName.trim(),
    customerPhone: input.customerPhone.trim(),
    customerEmail: input.customerEmail?.trim() || undefined,
    items: lineItems,
    orderType: input.orderType,
    subtotalPkr,
    deliveryFeePkr,
    totalPkr,
    paymentMethod: input.paymentMethod,
    paymentStatus: 'Pending' as AdminPaymentStatus,
    deliveryAddress:
      input.orderType === 'Delivery' ? input.deliveryAddress?.trim() || undefined : undefined,
    deliveryArea: input.deliveryArea?.trim() || zone?.areaName,
    deliveryCity: input.deliveryCity?.trim() || zone?.cityName || branch.cityName,
    branchId: branch.id,
    branchName: branch.name,
    deliveryZoneId: zone?.id,
    pickupLat: branch.lat,
    pickupLng: branch.lng,
    deliveryLat,
    deliveryLng,
    etaMinutes: estimatedMinutes,
    distanceKm,
    customerInstructions: input.customerInstructions?.trim() || undefined,
    status: 'New',
    dateBucket: 'today',
    dateLabel: formatDateTimeLabel(new Date(ts)),
    timeline: [
      {
        id: `tl-${randomUUID().slice(0, 8)}`,
        status: 'New',
        timestamp: formatTimeLabel(new Date(ts)),
        note: 'Order placed via Sha G website checkout.',
      },
    ],
    createdAt: ts,
    updatedAt: ts,
    source: 'customer_checkout',
  };

  store.orders.unshift(order);

  // Upsert customer record for Admin Customer Management
  const normalizedPhone = order.customerPhone.replace(/\s+/g, '');
  const itemsSummary = order.items.map((i) => `${i.quantity}x ${i.productName}`).join(', ');
  let customer = store.customers.find(
    (c) => c.phone.replace(/\s+/g, '') === normalizedPhone,
  );
  if (customer) {
    customer.name = order.customerName;
    if (order.customerEmail) customer.email = order.customerEmail;
    customer.ordersCount += 1;
    customer.totalSpentPkr += order.totalPkr;
    customer.lastOrderLabel = formatDateTimeLabel(new Date(ts)).split(' · ')[0];
    customer.orderHistory.unshift({
      orderNumber: order.orderNumber,
      dateLabel: order.dateLabel,
      orderType: order.orderType,
      itemsSummary,
      totalPkr: order.totalPkr,
      status: order.status,
    });
  } else {
    customer = {
      id: `cust-${randomUUID().slice(0, 8)}`,
      name: order.customerName,
      email: order.customerEmail ?? '',
      phone: order.customerPhone,
      city: order.deliveryCity ?? 'Lahore',
      area: order.deliveryArea ?? 'Lahore',
      ordersCount: 1,
      totalSpentPkr: order.totalPkr,
      lastOrderLabel: formatDateTimeLabel(new Date(ts)).split(' · ')[0],
      orderHistory: [
        {
          orderNumber: order.orderNumber,
          dateLabel: order.dateLabel,
          orderType: order.orderType,
          itemsSummary,
          totalPkr: order.totalPkr,
          status: order.status,
        },
      ],
    };
    store.customers.unshift(customer);
  }

  persistStore();
  return order;
}

export function normalizeOrderNumber(raw: string): string {
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }
  return decoded.trim().toUpperCase().replace(/^#+/, '');
}

export function findOrderByNumber(rawOrderNumber: string): StoredOrder | undefined {
  const normalized = normalizeOrderNumber(rawOrderNumber);
  if (!normalized) return undefined;
  return ensureLoaded().orders.find(
    (o) => normalizeOrderNumber(o.orderNumber) === normalized,
  );
}

export function findOrderById(id: string): StoredOrder | undefined {
  return ensureLoaded().orders.find((o) => o.id === id);
}

export function buildPublicOrderTracking(order: StoredOrder) {
  const store = ensureLoaded();
  const rider = order.assignedRiderId
    ? store.riders.find((r) => r.id === order.assignedRiderId)
    : undefined;

  return {
    id: order.id,
    orderNumber: order.orderNumber,
    orderType: order.orderType,
    status: order.status,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    subtotalPkr: order.subtotalPkr,
    deliveryFeePkr: order.deliveryFeePkr,
    totalPkr: order.totalPkr,
    branchName: order.branchName,
    deliveryArea: order.deliveryArea,
    deliveryCity: order.deliveryCity,
    deliveryAddress: order.deliveryAddress,
    pickupLat: order.pickupLat,
    pickupLng: order.pickupLng,
    deliveryLat: order.deliveryLat,
    deliveryLng: order.deliveryLng,
    riderDeliveryStatus: order.riderDeliveryStatus,
    rider: rider
      ? {
          name: rider.name,
          phone: rider.phone,
          vehicleLabel: rider.vehicleLabel,
          lat: order.riderLastLat ?? rider.lastKnownLat,
          lng: order.riderLastLng ?? rider.lastKnownLng,
          lastLocationAt: order.riderLastLocationAt ?? rider.lastLocationAt,
        }
      : null,
    etaMinutes: order.etaMinutes ?? null,
    distanceKm: order.distanceKm ?? null,
    riderAcceptedAt: order.riderAcceptedAt ?? null,
    pickedUpAt: order.pickedUpAt ?? null,
    deliveredAt: order.deliveredAt ?? null,
    dateLabel: order.dateLabel,
    items: order.items.map((i) => ({
      productName: i.productName,
      quantity: i.quantity,
      unitPricePkr: i.unitPricePkr,
      optionsSummary: i.optionsSummary,
    })),
    timeline: order.timeline,
    updatedAt: order.updatedAt,
  };
}

export function updateOrderStatus(
  orderId: string,
  status: AdminOrderStatus,
  note?: string,
  actorLabel?: string,
): StoredOrder | null {
  const store = ensureLoaded();
  const order = store.orders.find((o) => o.id === orderId);
  if (!order) return null;

  const ts = nowIso();
  order.status = status;
  order.updatedAt = ts;

  if (status === 'Completed' && !order.deliveredAt) {
    order.deliveredAt = ts;
    if (order.paymentMethod === 'Cash on Delivery' || order.paymentMethod === 'Card on Delivery') {
      order.paymentStatus = 'Paid';
    }
  }

  order.timeline.push({
    id: `tl-${randomUUID().slice(0, 8)}`,
    status,
    timestamp: formatTimeLabel(new Date(ts)),
    note: note?.trim() || `Status updated to ${status}${actorLabel ? ` by ${actorLabel}` : ''}.`,
  });

  // Sync customer history summary status
  const normalizedPhone = order.customerPhone.replace(/\s+/g, '');
  const customer = store.customers.find(
    (c) => c.phone.replace(/\s+/g, '') === normalizedPhone,
  );
  const histEntry = customer?.orderHistory.find((h) => h.orderNumber === order.orderNumber);
  if (histEntry) histEntry.status = status;

  // Release rider if completed/cancelled
  if ((status === 'Completed' || status === 'Cancelled') && order.assignedRiderId) {
    const rider = store.riders.find((r) => r.id === order.assignedRiderId);
    if (rider) {
      rider.assignedOrderNumbers = rider.assignedOrderNumbers.filter(
        (num) => num !== order.orderNumber,
      );
      if (rider.assignedOrderNumbers.length === 0) {
        rider.availability = 'Available';
        rider.deliveryStatus = status === 'Completed' ? 'Delivered' : 'Idle';
        rider.activeDeliveryArea = undefined;
        rider.activeDestinationAddress = undefined;
        rider.activeLat = undefined;
        rider.activeLng = undefined;
      }
    }
    order.riderDeliveryStatus = status === 'Completed' ? 'Delivered' : 'Idle';
  }

  persistStore();
  return order;
}

export function assignRiderToOrder(
  orderId: string,
  riderId: string,
): { order: StoredOrder; rider: StoredRider } | null {
  const store = ensureLoaded();
  const order = store.orders.find((o) => o.id === orderId);
  const rider = store.riders.find((r) => r.id === riderId);
  if (!order || !rider) return null;

  const ts = nowIso();

  // Remove order from previous rider if reassigned
  if (order.assignedRiderId && order.assignedRiderId !== rider.id) {
    const prev = store.riders.find((r) => r.id === order.assignedRiderId);
    if (prev) {
      prev.assignedOrderNumbers = prev.assignedOrderNumbers.filter(
        (num) => num !== order.orderNumber,
      );
      if (prev.assignedOrderNumbers.length === 0) {
        prev.availability = 'Available';
        prev.deliveryStatus = 'Idle';
        prev.activeDeliveryArea = undefined;
        prev.activeDestinationAddress = undefined;
        prev.activeLat = undefined;
        prev.activeLng = undefined;
      }
    }
  }

  order.assignedRiderId = rider.id;
  order.assignedRiderName = rider.name;
  order.assignedRiderPhone = rider.phone;
  order.riderDeliveryStatus = 'Assigned';
  order.riderLastLat = rider.lastKnownLat ?? order.pickupLat;
  order.riderLastLng = rider.lastKnownLng ?? order.pickupLng;
  order.riderLastLocationAt = rider.lastLocationAt ?? ts;
  order.updatedAt = ts;

  if (order.status === 'New') {
    order.status = 'Confirmed';
  }

  order.timeline.push({
    id: `tl-${randomUUID().slice(0, 8)}`,
    status: order.status,
    timestamp: formatTimeLabel(new Date(ts)),
    note: `Delivery assigned to rider ${rider.name} (${rider.phone}).`,
  });

  if (!rider.assignedOrderNumbers.includes(order.orderNumber)) {
    rider.assignedOrderNumbers.push(order.orderNumber);
  }
  rider.availability = 'On Delivery';
  rider.deliveryStatus = 'Assigned';
  rider.activeDeliveryArea = order.deliveryArea ?? 'Lahore';
  rider.activeDestinationAddress = order.deliveryAddress ?? order.branchName;
  rider.activeLat = order.deliveryLat ?? order.pickupLat;
  rider.activeLng = order.deliveryLng ?? order.pickupLng;

  persistStore();
  return { order, rider };
}

export type UnassignRiderResult =
  | { status: 'not_found' }
  | { status: 'conflict'; message: string }
  | { status: 'not_assigned'; order: StoredOrder }
  | { status: 'ok'; order: StoredOrder; rider: StoredRider | null };

export function unassignRiderFromOrder(
  orderId: string,
  note?: string,
  actorLabel?: string,
): UnassignRiderResult {
  const store = ensureLoaded();
  const order = store.orders.find((o) => o.id === orderId);
  if (!order) {
    return { status: 'not_found' };
  }

  // Block unassigning once order has been picked up, is en route, or delivered/completed
  const isPickedUpOrDelivered =
    Boolean(order.pickedUpAt) ||
    Boolean(order.deliveredAt) ||
    order.status === 'Out for Delivery' ||
    order.status === 'Completed' ||
    order.riderDeliveryStatus === 'Picked Up' ||
    order.riderDeliveryStatus === 'En Route' ||
    order.riderDeliveryStatus === 'Delivered';

  if (isPickedUpOrDelivered) {
    return {
      status: 'conflict',
      message: 'Cannot unassign a rider after the order has been picked up or delivered.',
    };
  }

  if (!order.assignedRiderId) {
    return { status: 'not_assigned', order };
  }

  const ts = nowIso();
  const prevRiderId = order.assignedRiderId;
  const prevRiderName = order.assignedRiderName ?? 'assigned rider';
  const prevRider = store.riders.find((r) => r.id === prevRiderId) ?? null;

  if (prevRider) {
    prevRider.assignedOrderNumbers = prevRider.assignedOrderNumbers.filter(
      (num) => num !== order.orderNumber,
    );
    if (prevRider.assignedOrderNumbers.length === 0) {
      prevRider.availability = 'Available';
      prevRider.deliveryStatus = 'Idle';
      prevRider.activeDeliveryArea = undefined;
      prevRider.activeDestinationAddress = undefined;
      prevRider.activeLat = undefined;
      prevRider.activeLng = undefined;
    }
  }

  order.assignedRiderId = undefined;
  order.assignedRiderName = undefined;
  order.assignedRiderPhone = undefined;
  order.riderDeliveryStatus = 'Idle';
  order.riderAcceptedAt = undefined;
  order.riderLastLat = undefined;
  order.riderLastLng = undefined;
  order.riderLastLocationAt = undefined;
  order.updatedAt = ts;

  order.timeline.push({
    id: `tl-${randomUUID().slice(0, 8)}`,
    status: order.status,
    timestamp: formatTimeLabel(new Date(ts)),
    note:
      note?.trim() ||
      `Rider ${prevRiderName} unassigned${actorLabel ? ` by ${actorLabel}` : ''}.`,
  });

  persistStore();
  return { status: 'ok', order, rider: prevRider };
}

export function createRiderRecord(input: {
  name: string;
  phone: string;
  vehicleLabel: string;
  branchName: string;
  availability?: AdminRiderAvailability;
  email?: string;
  password?: string;
}): { rider: StoredRider; user?: PublicUserRecord } {
  const store = ensureLoaded();
  const ts = nowIso();
  const branch = store.branches.find((b) => b.name === input.branchName) ?? store.branches[0];
  const riderId = `rider-${randomUUID().slice(0, 8)}`;

  const rider: StoredRider = {
    id: riderId,
    name: input.name.trim(),
    phone: input.phone.trim(),
    email: input.email?.trim().toLowerCase() || undefined,
    vehicleLabel: input.vehicleLabel.trim(),
    branchId: branch?.id,
    branchName: branch?.name ?? input.branchName,
    availability: input.availability ?? 'Available',
    deliveryStatus: 'Idle',
    assignedOrderNumbers: [],
    lastKnownLat: branch?.lat ?? 31.47,
    lastKnownLng: branch?.lng ?? 74.273,
    lastLocationAt: ts,
  };
  store.riders.unshift(rider);

  let createdUser: StoredUserRecord | undefined;
  if (rider.email && input.password && input.password.length >= 6) {
    const existing = store.users.find((u) => u.email === rider.email);
    if (existing) {
      existing.name = rider.name;
      existing.phone = rider.phone;
      existing.role = 'RIDER';
      existing.status = 'Active';
      existing.riderId = rider.id;
      existing.passwordHash = hashPassword(input.password);
      createdUser = existing;
    } else {
      createdUser = {
        id: `staff-${randomUUID().slice(0, 8)}`,
        name: rider.name,
        email: rider.email,
        phone: rider.phone,
        role: 'RIDER',
        status: 'Active',
        branchName: rider.branchName,
        passwordHash: hashPassword(input.password),
        riderId: rider.id,
        lastActiveAt: ts,
        createdAt: ts,
      };
      store.users.push(createdUser);
    }
  }

  persistStore();
  return { rider, user: createdUser ? toPublicUser(createdUser) : undefined };
}

export function updateRiderRecord(
  riderId: string,
  patch: Partial<{
    name: string;
    phone: string;
    vehicleLabel: string;
    branchName: string;
    availability: AdminRiderAvailability;
    deliveryStatus: AdminRiderDeliveryStatus;
    email: string;
    password: string;
  }>,
): StoredRider | null {
  const store = ensureLoaded();
  const rider = store.riders.find((r) => r.id === riderId);
  if (!rider) return null;
  const ts = nowIso();

  if (patch.name !== undefined) rider.name = patch.name.trim();
  if (patch.phone !== undefined) rider.phone = patch.phone.trim();
  if (patch.vehicleLabel !== undefined) rider.vehicleLabel = patch.vehicleLabel.trim();
  if (patch.branchName !== undefined) {
    rider.branchName = patch.branchName;
    const branch = store.branches.find((b) => b.name === patch.branchName);
    if (branch) rider.branchId = branch.id;
  }
  if (patch.availability !== undefined) rider.availability = patch.availability;
  if (patch.deliveryStatus !== undefined) rider.deliveryStatus = patch.deliveryStatus;
  if (patch.email !== undefined) rider.email = patch.email.trim().toLowerCase() || undefined;

  if (patch.email || patch.password) {
    let linkedUser =
      store.users.find((u) => u.riderId === rider.id) ??
      (rider.email ? store.users.find((u) => u.email === rider.email) : undefined);
    if (linkedUser) {
      if (rider.email) linkedUser.email = rider.email;
      linkedUser.name = rider.name;
      linkedUser.phone = rider.phone;
      linkedUser.riderId = rider.id;
      if (patch.password && patch.password.length >= 6) {
        linkedUser.passwordHash = hashPassword(patch.password);
      }
      linkedUser.lastActiveAt = ts;
    } else if (rider.email && patch.password && patch.password.length >= 6) {
      store.users.push({
        id: `staff-${randomUUID().slice(0, 8)}`,
        name: rider.name,
        email: rider.email,
        phone: rider.phone,
        role: 'RIDER',
        status: 'Active',
        branchName: rider.branchName,
        passwordHash: hashPassword(patch.password),
        riderId: rider.id,
        lastActiveAt: ts,
        createdAt: ts,
      });
    }
  }

  persistStore();
  return rider;
}

export function deleteRiderRecord(riderId: string): boolean {
  const store = ensureLoaded();
  const index = store.riders.findIndex((r) => r.id === riderId);
  if (index === -1) return false;
  store.riders.splice(index, 1);

  for (const ord of store.orders) {
    if (ord.assignedRiderId === riderId && ord.status !== 'Completed' && ord.status !== 'Cancelled') {
      ord.assignedRiderId = undefined;
      ord.assignedRiderName = undefined;
      ord.assignedRiderPhone = undefined;
      ord.riderDeliveryStatus = undefined;
    }
  }
  persistStore();
  return true;
}

// ==========================================
// RIDER WORKFLOW OPERATIONS
// ==========================================

export function getRiderAssignedOrders(riderId: string): StoredOrder[] {
  return ensureLoaded().orders.filter((o) => o.assignedRiderId === riderId);
}

export function riderAcceptOrder(
  riderId: string,
  orderId: string,
): { order: StoredOrder; rider: StoredRider } | null {
  const store = ensureLoaded();
  const order = store.orders.find((o) => o.id === orderId && o.assignedRiderId === riderId);
  const rider = store.riders.find((r) => r.id === riderId);
  if (!order || !rider) return null;

  const ts = nowIso();
  order.riderAcceptedAt = ts;
  order.riderDeliveryStatus = 'Assigned';
  order.updatedAt = ts;
  if (order.status === 'New') order.status = 'Confirmed';
  order.timeline.push({
    id: `tl-${randomUUID().slice(0, 8)}`,
    status: order.status,
    timestamp: formatTimeLabel(new Date(ts)),
    note: `Rider ${rider.name} accepted delivery assignment.`,
  });

  rider.availability = 'On Delivery';
  rider.deliveryStatus = 'Assigned';
  persistStore();
  return { order, rider };
}

export function riderPickupOrder(
  riderId: string,
  orderId: string,
): { order: StoredOrder; rider: StoredRider } | null {
  const store = ensureLoaded();
  const order = store.orders.find((o) => o.id === orderId && o.assignedRiderId === riderId);
  const rider = store.riders.find((r) => r.id === riderId);
  if (!order || !rider) return null;

  const ts = nowIso();
  order.pickedUpAt = ts;
  order.status = 'Out for Delivery';
  order.riderDeliveryStatus = 'En Route';
  order.updatedAt = ts;
  order.timeline.push({
    id: `tl-${randomUUID().slice(0, 8)}`,
    status: 'Out for Delivery',
    timestamp: formatTimeLabel(new Date(ts)),
    note: `Order picked up from branch by ${rider.name} and is now en route.`,
  });

  rider.availability = 'On Delivery';
  rider.deliveryStatus = 'En Route';
  persistStore();
  return { order, rider };
}

export function riderUpdateLocation(
  riderId: string,
  orderId: string,
  coords: {
    lat: number;
    lng: number;
    accuracyM?: number;
    heading?: number;
    speedMps?: number;
  },
): { order: StoredOrder; rider: StoredRider; location: StoredRiderLocation } | null {
  const store = ensureLoaded();
  const order = store.orders.find((o) => o.id === orderId && o.assignedRiderId === riderId);
  const rider = store.riders.find((r) => r.id === riderId);
  if (!order || !rider) return null;

  const ts = nowIso();
  const location: StoredRiderLocation = {
    id: `loc-${randomUUID().slice(0, 8)}`,
    riderId,
    orderId,
    lat: coords.lat,
    lng: coords.lng,
    accuracyM: coords.accuracyM,
    heading: coords.heading,
    speedMps: coords.speedMps,
    recordedAt: ts,
  };

  store.riderLocations.push(location);
  if (store.riderLocations.length > 1000) {
    store.riderLocations.splice(0, store.riderLocations.length - 1000);
  }

  rider.lastKnownLat = coords.lat;
  rider.lastKnownLng = coords.lng;
  rider.accuracyM = coords.accuracyM;
  rider.lastLocationAt = ts;
  rider.activeLat = coords.lat;
  rider.activeLng = coords.lng;

  order.riderLastLat = coords.lat;
  order.riderLastLng = coords.lng;
  order.riderLastLocationAt = ts;
  order.updatedAt = ts;

  const targetLat = order.pickedUpAt ? order.deliveryLat : order.pickupLat;
  const targetLng = order.pickedUpAt ? order.deliveryLng : order.pickupLng;
  if (isValidLatLng(targetLat, targetLng)) {
    const dist = haversineDistanceKm(
      { lat: coords.lat, lng: coords.lng },
      { lat: targetLat!, lng: targetLng! },
    );
    order.distanceKm = Math.round(dist * 100) / 100;
    order.etaMinutes = estimateEtaMinutes(order.distanceKm, order.pickedUpAt ? 2 : 5);
  }

  persistStore();
  return { order, rider, location };
}

export function riderDeliverOrder(
  riderId: string,
  orderId: string,
): { order: StoredOrder; rider: StoredRider } | null {
  const store = ensureLoaded();
  const order = store.orders.find((o) => o.id === orderId && o.assignedRiderId === riderId);
  const rider = store.riders.find((r) => r.id === riderId);
  if (!order || !rider) return null;

  const ts = nowIso();
  order.status = 'Completed';
  order.riderDeliveryStatus = 'Delivered';
  order.deliveredAt = ts;
  order.etaMinutes = 0;
  order.distanceKm = 0;
  order.updatedAt = ts;

  if (order.paymentMethod === 'Cash on Delivery' || order.paymentMethod === 'Card on Delivery') {
    order.paymentStatus = 'Paid';
  }

  order.timeline.push({
    id: `tl-${randomUUID().slice(0, 8)}`,
    status: 'Completed',
    timestamp: formatTimeLabel(new Date(ts)),
    note: `Delivered to customer by ${rider.name}.${order.paymentStatus === 'Paid' ? ' Payment marked Paid.' : ''}`,
  });

  // Update customer order history status
  const normalizedPhone = order.customerPhone.replace(/\s+/g, '');
  const customer = store.customers.find(
    (c) => c.phone.replace(/\s+/g, '') === normalizedPhone,
  );
  const histEntry = customer?.orderHistory.find((h) => h.orderNumber === order.orderNumber);
  if (histEntry) histEntry.status = 'Completed';

  rider.assignedOrderNumbers = rider.assignedOrderNumbers.filter(
    (num) => num !== order.orderNumber,
  );
  if (rider.assignedOrderNumbers.length === 0) {
    rider.availability = 'Available';
    rider.deliveryStatus = 'Delivered';
    rider.activeDeliveryArea = undefined;
    rider.activeDestinationAddress = undefined;
  }

  persistStore();
  return { order, rider };
}

// ==========================================
// REPORTS COMPUTED FROM PERSISTED ORDERS
// ==========================================

export function computeLiveReports(range: 'today' | '7d' | '30d' | 'all' = 'today') {
  const store = ensureLoaded();
  const filtered =
    range === 'all'
      ? store.orders
      : range === '30d'
        ? store.orders
        : range === '7d'
          ? store.orders.filter((o) => o.dateBucket !== '30d')
          : store.orders.filter((o) => o.dateBucket === 'today');

  const totalOrders = filtered.length;
  const completedOrders = filtered.filter((o) => o.status === 'Completed').length;
  const cancelledOrders = filtered.filter((o) => o.status === 'Cancelled').length;
  const salesSummaryPkr = filtered
    .filter((o) => o.status !== 'Cancelled')
    .reduce((sum, o) => sum + o.totalPkr, 0);
  const deliveryCount = filtered.filter((o) => o.orderType === 'Delivery').length;
  const pickupCount = filtered.filter((o) => o.orderType === 'Pickup').length;
  const deliveryPercent = totalOrders ? Math.round((deliveryCount / totalOrders) * 100) : 0;
  const pickupPercent = totalOrders ? 100 - deliveryPercent : 0;
  const avgOrderValuePkr =
    totalOrders - cancelledOrders > 0
      ? Math.round(salesSummaryPkr / (totalOrders - cancelledOrders))
      : 0;

  const productAgg = new Map<string, { name: string; unitsSold: number; revenuePkr: number }>();
  for (const ord of filtered) {
    if (ord.status === 'Cancelled') continue;
    for (const item of ord.items) {
      const existing = productAgg.get(item.productName) ?? {
        name: item.productName,
        unitsSold: 0,
        revenuePkr: 0,
      };
      existing.unitsSold += item.quantity;
      existing.revenuePkr += item.unitPricePkr * item.quantity;
      productAgg.set(item.productName, existing);
    }
  }

  const popularProducts = Array.from(productAgg.values())
    .sort((a, b) => b.revenuePkr - a.revenuePkr)
    .slice(0, 6)
    .map((p, idx) => ({
      id: `pop-${idx + 1}`,
      name: p.name,
      categoryName: 'Menu Item',
      unitsSold: p.unitsSold,
      revenuePkr: p.revenuePkr,
      sharePercent: salesSummaryPkr ? Math.round((p.revenuePkr / salesSummaryPkr) * 100) : 0,
    }));

  return {
    totalOrders,
    salesSummaryPkr,
    completedOrders,
    cancelledOrders,
    avgOrderValuePkr,
    deliveryCount,
    pickupCount,
    deliveryPercent,
    pickupPercent,
    popularProducts,
  };
}

// Re-export useful staff helper for routes
export function createOrUpdateStaffMember(input: {
  id?: string;
  name: string;
  email: string;
  phone: string;
  role: AdminStaffRole;
  status: AdminStaffStatus;
  branchName: string;
  password?: string;
}): PublicUserRecord {
  const store = ensureLoaded();
  const ts = nowIso();
  const normalizedEmail = input.email.trim().toLowerCase();

  let user = input.id ? store.users.find((u) => u.id === input.id) : undefined;
  if (!user) {
    user = store.users.find((u) => u.email.toLowerCase() === normalizedEmail);
  }

  if (user) {
    user.name = input.name.trim();
    user.email = normalizedEmail;
    user.phone = input.phone.trim();
    user.role = mapStaffRoleToServerRole(input.role);
    user.status = input.status;
    user.branchName = input.branchName.trim();
    if (input.password && input.password.length >= 6) {
      user.passwordHash = hashPassword(input.password);
    }
    user.lastActiveAt = ts;
  } else {
    user = {
      id: `staff-${randomUUID().slice(0, 8)}`,
      name: input.name.trim(),
      email: normalizedEmail,
      phone: input.phone.trim(),
      role: mapStaffRoleToServerRole(input.role),
      status: input.status,
      branchName: input.branchName.trim(),
      passwordHash: input.password && input.password.length >= 6 ? hashPassword(input.password) : null,
      lastActiveAt: ts,
      createdAt: ts,
    };
    store.users.unshift(user);
  }

  // If role is Rider and no Rider profile exists yet, ensure one exists for assignment
  if (user.role === 'RIDER' && !user.riderId) {
    const existingRider = store.riders.find(
      (r) => r.email === normalizedEmail || r.phone === user!.phone,
    );
    if (existingRider) {
      user.riderId = existingRider.id;
    } else {
      const { rider } = createRiderRecord({
        name: user.name,
        phone: user.phone,
        vehicleLabel: 'Bike · Assigned on duty',
        branchName: user.branchName,
        availability: user.status === 'Active' ? 'Available' : 'Off Duty',
        email: user.email,
      });
      user.riderId = rider.id;
    }
  }

  persistStore();
  return toPublicUser(user);
}
