import type { OptionGroup, ProductBadge } from './index.ts';

export type AdminOrderStatus =
  | 'New'
  | 'Confirmed'
  | 'Preparing'
  | 'Ready for Pickup'
  | 'Out for Delivery'
  | 'Completed'
  | 'Cancelled';

export type AdminOrderDeliveryType = 'Delivery' | 'Pickup';

export type AdminPaymentMethod =
  | 'Cash on Delivery'
  | 'Card on Delivery'
  | 'Online Transfer';

export type AdminPaymentStatus = 'Pending' | 'Paid' | 'Refunded';

export type DashboardDateRange = 'today' | 'yesterday' | '7d' | '30d';

export type SalesChartPeriod = '7d' | '14d' | '30d';

export interface AdminKpiMetric {
  id: 'new' | 'active' | 'completed' | 'cancelled' | 'sales';
  label: string;
  value: string;
  trend: string;
  trendDirection: 'up' | 'down';
  accent: 'red' | 'yellow' | 'green';
  sparkline: number[];
}

export interface SalesPoint {
  label: string;
  amount: number;
  ordersCount: number;
}

export interface OrderActivityBreakdown {
  deliveryPercent: number;
  pickupPercent: number;
  deliveryCount: number;
  pickupCount: number;
}

export interface AdminRecentOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  area: string;
  itemsSummary: string;
  itemCount: number;
  type: AdminOrderDeliveryType;
  totalPkr: number;
  status: AdminOrderStatus;
  timeLabel: string;
}

export interface AdminOrderLineItem {
  id: string;
  productName: string;
  quantity: number;
  unitPricePkr: number;
  optionsSummary?: string;
}

export interface AdminOrderTimelineEntry {
  id: string;
  status: AdminOrderStatus;
  timestamp: string;
  note: string;
}

export interface AdminManagedOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  items: AdminOrderLineItem[];
  orderType: AdminOrderDeliveryType;
  subtotalPkr: number;
  deliveryFeePkr: number;
  totalPkr: number;
  paymentMethod: AdminPaymentMethod;
  paymentStatus: AdminPaymentStatus;
  deliveryAddress?: string;
  branchName?: string;
  customerInstructions?: string;
  assignedRiderId?: string;
  assignedRiderName?: string;
  assignedRiderPhone?: string;
  status: AdminOrderStatus;
  dateBucket: 'today' | 'yesterday' | '7d' | '30d';
  dateLabel: string;
  timeline: AdminOrderTimelineEntry[];
}

export interface AdminCategory {
  id: string;
  slug: string;
  name: string;
  description: string;
  imageUrl: string;
  isActive: boolean;
}

export interface AdminProduct {
  id: string;
  categorySlug: string;
  name: string;
  description: string;
  basePrice: number;
  discountPrice?: number;
  imageUrl: string;
  available: boolean;
  badge?: ProductBadge;
  optionGroups: OptionGroup[];
}

export type AdminPromotionKind = 'deal' | 'discount' | 'combo' | 'banner' | 'homepage';

export interface AdminPromotion {
  id: string;
  kind: AdminPromotionKind;
  title: string;
  subtitle: string;
  badgeText: string;
  discountLabel: string;
  pricePkr?: number;
  originalPricePkr?: number;
  imageUrl: string;
  placementLabel: string;
  ctaLabel: string;
  isActive: boolean;
}

export interface AdminDeliveryZone {
  id: string;
  zoneName: string;
  areaName: string;
  cityName: string;
  branchId: string;
  branchName: string;
  deliveryChargePkr: number;
  estimatedMinutes: number;
  radiusKm: number;
  lat: number;
  lng: number;
  isAvailable: boolean;
}

export interface AdminBranch {
  id: string;
  name: string;
  cityName: string;
  areaName: string;
  address: string;
  phone: string;
  openingHours: string;
  deliveryAvailable: boolean;
  pickupAvailable: boolean;
  isActive: boolean;
  lat: number;
  lng: number;
}

export interface AdminCustomerOrderSummary {
  orderNumber: string;
  dateLabel: string;
  orderType: AdminOrderDeliveryType;
  itemsSummary: string;
  totalPkr: number;
  status: AdminOrderStatus;
}

export interface AdminCustomer {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  area: string;
  ordersCount: number;
  totalSpentPkr: number;
  lastOrderLabel: string;
  orderHistory: AdminCustomerOrderSummary[];
}

export type AdminRiderAvailability = 'Available' | 'On Delivery' | 'Off Duty';

export type AdminRiderDeliveryStatus =
  | 'Idle'
  | 'Assigned'
  | 'Picked Up'
  | 'En Route'
  | 'Delivered';

export interface AdminRider {
  id: string;
  name: string;
  phone: string;
  vehicleLabel: string;
  branchName: string;
  availability: AdminRiderAvailability;
  deliveryStatus: AdminRiderDeliveryStatus;
  assignedOrderNumbers: string[];
  activeDeliveryArea?: string;
  activeDestinationAddress?: string;
  activeLat?: number;
  activeLng?: number;
}

export interface AdminHeroBanner {
  id: string;
  eyebrow: string;
  headlineLine1: string;
  headlineLine2: string;
  subtext: string;
  imageUrl: string;
  isActive: boolean;
}

export interface AdminWebsitePromoBanner {
  id: string;
  title: string;
  subtitle: string;
  badgeText: string;
  ctaLabel: string;
  imageUrl: string;
  isActive: boolean;
}

export interface AdminWebsiteContactSettings {
  phone: string;
  whatsapp: string;
  email: string;
  openingHours: string;
  instagramUrl: string;
  facebookUrl: string;
  tiktokUrl: string;
}

export interface AdminNotification {
  id: string;
  title: string;
  description: string;
  timeAgo: string;
  unread: boolean;
}

export type AdminNavGroupKey =
  | 'OVERVIEW'
  | 'ORDER OPERATIONS'
  | 'CATALOG'
  | 'BUSINESS'
  | 'WEBSITE'
  | 'INSIGHTS'
  | 'SYSTEM';

export interface AdminNavItem {
  id: string;
  label: string;
  path: string;
  group: AdminNavGroupKey;
  badgeCount?: number;
  modulePhaseLabel?: string;
}

export type AdminReportDateRange = 'today' | '7d' | '30d' | 'all' | 'custom';

export interface AdminReportPopularProduct {
  id: string;
  name: string;
  categoryName: string;
  unitsSold: number;
  revenuePkr: number;
  sharePercent: number;
}

export interface AdminReportSnapshot {
  totalOrders: number;
  salesSummaryPkr: number;
  completedOrders: number;
  cancelledOrders: number;
  avgOrderValuePkr: number;
  deliveryCount: number;
  pickupCount: number;
  deliveryPercent: number;
  pickupPercent: number;
  salesSeries: SalesPoint[];
  popularProducts: AdminReportPopularProduct[];
}

export type AdminStaffRole = 'Admin' | 'Staff' | 'Rider';

export type AdminStaffStatus = 'Active' | 'Inactive';

export interface AdminStaffMember {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: AdminStaffRole;
  status: AdminStaffStatus;
  branchName: string;
  lastActiveLabel: string;
}

export interface AdminSettingsState {
  adminProfile: {
    fullName: string;
    roleTitle: string;
    email: string;
    phone: string;
  };
  restaurantInfo: {
    brandName: string;
    tagline: string;
    primaryPhone: string;
    supportEmail: string;
    defaultCity: string;
  };
  notifications: {
    newOrderAlertSound: boolean;
    orderEmailAlerts: boolean;
    riderAssignmentAlerts: boolean;
    dailySummaryDigest: boolean;
  };
  general: {
    currencyLabel: string;
    timezone: string;
    defaultPrepMinutes: string;
    taxRatePercent: string;
  };
  account: {
    sessionTimeoutMinutes: string;
    requireConfirmBeforeCancel: boolean;
  };
}

