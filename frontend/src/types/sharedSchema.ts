/**
 * Shared backend-ready data models for future integration between the
 * Sha G customer storefront and the Admin Panel.
 *
 * NOTE: These interfaces are structural preparation contracts only.
 * Database persistence, API synchronization, authentication, RBAC enforcement,
 * real-time sockets, live GPS tracking, and cloud media uploads are NOT active
 * in the current frontend-only phase.
 */

export type SharedSyncMode = 'frontend_demo' | 'api_synced';

export interface SharedSyncMetadata {
  syncMode: SharedSyncMode;
  createdAt: string;
  updatedAt: string;
  updatedByStaffId?: string | null;
}

export interface SharedEntityEnvelope<T> {
  data: T;
  meta: SharedSyncMetadata;
}

/* 1. Categories */
export interface SharedCategory {
  id: string;
  slug: string;
  name: string;
  description: string;
  imageUrl: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

/* 2. Product Options */
export type SharedOptionSelectionType = 'single' | 'multiple';

export interface SharedProductOption {
  id: string;
  groupId: string;
  label: string;
  priceDeltaPkr: number;
  isDefault: boolean;
  isAvailable: boolean;
  sortOrder: number;
}

export interface SharedProductOptionGroup {
  id: string;
  productId: string;
  title: string;
  selectionType: SharedOptionSelectionType;
  required: boolean;
  options: SharedProductOption[];
}

/* 3. Products */
export type SharedProductBadge = 'Deal' | 'Popular' | 'New' | 'Spicy';

export interface SharedProduct {
  id: string;
  categoryId: string;
  categorySlug: string;
  slug: string;
  name: string;
  description: string;
  basePricePkr: number;
  discountPricePkr?: number | null;
  imageUrl: string;
  badge?: SharedProductBadge | null;
  isAvailable: boolean;
  isFeatured: boolean;
  optionGroups: SharedProductOptionGroup[];
  createdAt: string;
  updatedAt: string;
}

/* 4. Promotions */
export type SharedPromotionKind = 'deal' | 'discount' | 'combo' | 'banner' | 'homepage';

export interface SharedPromotion {
  id: string;
  kind: SharedPromotionKind;
  title: string;
  subtitle: string;
  badgeText: string;
  discountLabel: string;
  promoPricePkr?: number | null;
  originalPricePkr?: number | null;
  linkedProductIds: string[];
  placementKey: string;
  ctaLabel: string;
  imageUrl: string;
  startsAt?: string | null;
  endsAt?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

/* 5. Customers */
export interface SharedCustomer {
  id: string;
  name: string;
  phone: string;
  email?: string | null;
  defaultCity: string;
  defaultArea: string;
  defaultAddress?: string | null;
  totalOrdersCount: number;
  totalSpentPkr: number;
  lastOrderAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

/* 6. Branches */
export interface SharedBranch {
  id: string;
  code: string;
  name: string;
  cityName: string;
  areaName: string;
  address: string;
  phone: string;
  openingHours: string;
  deliveryAvailable: boolean;
  pickupAvailable: boolean;
  isActive: boolean;
  latitude: number;
  longitude: number;
  createdAt: string;
  updatedAt: string;
}

/* 7. Delivery Zones */
export interface SharedDeliveryZone {
  id: string;
  branchId: string;
  zoneName: string;
  areaName: string;
  cityName: string;
  deliveryChargePkr: number;
  estimatedMinutes: number;
  radiusKm: number;
  centerLatitude: number;
  centerLongitude: number;
  isAvailable: boolean;
  createdAt: string;
  updatedAt: string;
}

/* 8. Riders */
export type SharedRiderAvailability = 'Available' | 'On Delivery' | 'Off Duty';

export type SharedRiderDeliveryStatus =
  | 'Idle'
  | 'Assigned'
  | 'Picked Up'
  | 'En Route'
  | 'Delivered';

export interface SharedRider {
  id: string;
  branchId: string;
  staffId?: string | null;
  name: string;
  phone: string;
  vehicleLabel: string;
  availability: SharedRiderAvailability;
  deliveryStatus: SharedRiderDeliveryStatus;
  activeOrderIds: string[];
  lastKnownArea?: string | null;
  createdAt: string;
  updatedAt: string;
}

/* 9. Order Items */
export interface SharedOrderItem {
  id: string;
  orderId: string;
  productId?: string | null;
  productNameSnapshot: string;
  selectedOptionsSnapshot: {
    groupTitle: string;
    optionLabel: string;
    priceDeltaPkr: number;
  }[];
  quantity: number;
  unitPricePkr: number;
  lineTotalPkr: number;
}

/* 10. Payments */
export type SharedPaymentMethod =
  | 'Cash on Delivery'
  | 'Card on Delivery'
  | 'Online Transfer';

export type SharedPaymentStatus = 'Pending' | 'Paid' | 'Refunded' | 'Failed';

export interface SharedPayment {
  id: string;
  orderId: string;
  method: SharedPaymentMethod;
  status: SharedPaymentStatus;
  amountPkr: number;
  transactionRef?: string | null;
  paidAt?: string | null;
  refundedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

/* 11. Orders */
export type SharedOrderStatus =
  | 'New'
  | 'Confirmed'
  | 'Preparing'
  | 'Ready for Pickup'
  | 'Out for Delivery'
  | 'Completed'
  | 'Cancelled';

export type SharedOrderType = 'Delivery' | 'Pickup';

export interface SharedOrderStatusEvent {
  id: string;
  status: SharedOrderStatus;
  note: string;
  actorStaffId?: string | null;
  createdAt: string;
}

export interface SharedOrder {
  id: string;
  orderNumber: string;
  customerId?: string | null;
  branchId: string;
  deliveryZoneId?: string | null;
  assignedRiderId?: string | null;
  orderType: SharedOrderType;
  status: SharedOrderStatus;
  customerNameSnapshot: string;
  customerPhoneSnapshot: string;
  customerEmailSnapshot?: string | null;
  deliveryAddressSnapshot?: string | null;
  customerInstructions?: string | null;
  subtotalPkr: number;
  deliveryFeePkr: number;
  discountPkr: number;
  taxPkr: number;
  totalPkr: number;
  items: SharedOrderItem[];
  payment: SharedPayment;
  timeline: SharedOrderStatusEvent[];
  createdAt: string;
  updatedAt: string;
}

/* 12. Staff */
export type SharedStaffRole = 'Admin' | 'Staff' | 'Rider';

export type SharedStaffStatus = 'Active' | 'Inactive';

export interface SharedStaffMember {
  id: string;
  branchId: string;
  name: string;
  email: string;
  phone: string;
  role: SharedStaffRole;
  status: SharedStaffStatus;
  lastActiveAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

/* 13. Website Content */
export interface SharedWebsiteHeroBanner {
  id: string;
  eyebrow: string;
  headlineLine1: string;
  headlineLine2: string;
  subtext: string;
  imageUrl: string;
  sortOrder: number;
  isActive: boolean;
}

export interface SharedWebsitePromoBanner {
  id: string;
  title: string;
  subtitle: string;
  badgeText: string;
  ctaLabel: string;
  ctaHref?: string | null;
  imageUrl: string;
  sortOrder: number;
  isActive: boolean;
}

export interface SharedWebsiteContent {
  id: string;
  heroBanners: SharedWebsiteHeroBanner[];
  promoBanners: SharedWebsitePromoBanner[];
  contact: {
    phone: string;
    whatsapp: string;
    email: string;
    openingHours: string;
  };
  socialLinks: {
    instagramUrl?: string | null;
    facebookUrl?: string | null;
    tiktokUrl?: string | null;
  };
  updatedAt: string;
}

/* Aggregate contract for future API/database hydration */
export interface SharedRestaurantBackendSchema {
  categories: SharedCategory[];
  products: SharedProduct[];
  productOptionGroups: SharedProductOptionGroup[];
  promotions: SharedPromotion[];
  customers: SharedCustomer[];
  branches: SharedBranch[];
  deliveryZones: SharedDeliveryZone[];
  riders: SharedRider[];
  orders: SharedOrder[];
  orderItems: SharedOrderItem[];
  payments: SharedPayment[];
  staff: SharedStaffMember[];
  websiteContent: SharedWebsiteContent;
}
