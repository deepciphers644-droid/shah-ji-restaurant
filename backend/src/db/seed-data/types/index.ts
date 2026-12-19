export interface Category {
  id: string;
  slug: string;
  name: string;
  imageLabel: string;
  imageUrl?: string;
}

export type ProductBadge = 'best-seller' | 'popular' | 'new';

export interface OptionChoice {
  id: string;
  name: string;
  priceDelta: number;
}

export interface OptionGroup {
  id: string;
  name: string;
  type: 'single' | 'multiple';
  required: boolean;
  options: OptionChoice[];
}

export interface Product {
  id: string;
  categorySlug: string;
  name: string;
  description: string;
  basePrice: number; // integer PKR
  image: string; // placeholder label or alt fallback
  imageUrl?: string;
  available: boolean;
  badge?: ProductBadge;
  discountPrice?: number; // integer PKR
  optionGroups?: OptionGroup[];
}

export interface CartItem {
  productId: string;
  qty: number;
  selectedOptions: Record<string, string[]>;
  specialInstructions: string;
  unitPrice: number; // integer PKR
}

export interface City {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

export interface Area {
  id: string;
  cityId: string;
  name: string;
  lat: number;
  lng: number;
  radiusKm: number;
  deliveryFee: number; // integer PKR
  estimatedTimeMinutes: number;
}

export interface Branch {
  id: string;
  cityId: string;
  areaId: string;
  name: string;
  address: string; // placeholder
  hours: string; // placeholder
  directionsDisabled?: boolean;
}

export type OrderType = 'delivery' | 'pickup';
export type LocationMethod = 'map' | 'area-select';

export interface SavedLocation {
  orderType: OrderType;
  method?: LocationMethod;
  cityId: string;
  cityName: string;
  areaId?: string;
  areaName?: string;
  deliveryFee: number;
  estimatedTimeMinutes: number;
  addressLabel?: string;
  lat?: number;
  lng?: number;
  branchId?: string;
  branchName?: string;
  branchAddress?: string;
  updatedAt: string;
}

export const ORDER_STATUSES = [
  'Order Placed',
  'Confirmed',
  'Preparing',
  'Ready for Dispatch',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface OrderCustomer {
  name: string;
  phone: string;
  alternateMobile?: string;
  email?: string;
}

export interface OrderAddress {
  zoneId?: string;
  fullAddress: string;
  areaName: string;
  city?: string;
  landmark?: string;
  label?: string;
  lat?: number;
  lng?: number;
}

export interface OrderItemSnapshot extends CartItem {
  productName: string;
}

export interface Order {
  id: string;
  items: OrderItemSnapshot[];
  orderType: OrderType;
  customer: OrderCustomer;
  address?: OrderAddress;
  branch?: Branch;
  notes: string;
  paymentMethod: string;
  subtotal: number;
  deliveryFee: number;
  taxAmount?: number;
  taxRate?: number;
  total: number;
  estimatedTimeMinutes?: number;
  status: OrderStatus;
  createdAt: string;
}

export interface PaymentMethodOption {
  id: string;
  label: string;
  note: string;
  isOnline?: boolean;
  instructions?: string;
}

export interface RestaurantConfig {
  brandName: string;
  city: string;
  country: string;
  phone: string;
  whatsapp: string;
  email: string;
  openingHours: string;
  socialLinks: {
    label: string;
    value: string;
  }[];
  taxRate: number;
  minimumOrder: number | null;
  paymentMethods: PaymentMethodOption[];
  paymentConfirmationNote: string;
}

export interface FAQItem {
  id: string;
  category: string;
  question: string;
  answer: string;
}
