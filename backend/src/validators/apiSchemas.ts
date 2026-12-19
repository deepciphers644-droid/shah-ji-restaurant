import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.').max(200),
});

export const setupAdminSchema = z.object({
  email: z.string().trim().email('Please enter a valid admin email.'),
  name: z.string().trim().min(2).max(100).optional(),
  password: z
    .string()
    .min(8, 'Admin password must be at least 8 characters long.')
    .max(200),
});

export const checkoutOrderSchema = z
  .object({
    customerName: z.string().trim().min(2, 'Customer name is required.').max(120),
    customerPhone: z.string().trim().min(7, 'Valid phone number is required.').max(30),
    customerEmail: z.string().trim().email().optional().or(z.literal('')),
    orderType: z.enum(['Delivery', 'Pickup']),
    paymentMethod: z.enum(['Cash on Delivery', 'Card on Delivery', 'Online Transfer']),
    branchId: z.string().trim().optional(),
    branchName: z.string().trim().optional(),
    deliveryZoneId: z.string().trim().optional(),
    deliveryArea: z.string().trim().optional(),
    deliveryCity: z.string().trim().optional(),
    deliveryAddress: z.string().trim().max(400).optional(),
    deliveryLat: z.number().finite().min(-90).max(90).optional(),
    deliveryLng: z.number().finite().min(-180).max(180).optional(),
    customerInstructions: z.string().trim().max(500).optional(),
    items: z
      .array(
        z.object({
          productId: z.string().trim().min(1),
          quantity: z.number().int().min(1).max(50),
          selectedOptionIds: z.record(z.string(), z.array(z.string())).optional(),
          instructions: z.string().trim().max(240).optional(),
        }),
      )
      .min(1, 'At least one item is required.'),
  })
  .superRefine((data, ctx) => {
    if (data.orderType === 'Delivery' && (!data.deliveryAddress || data.deliveryAddress.trim().length < 5)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['deliveryAddress'],
        message: 'Delivery address is required for delivery orders.',
      });
    }
  });

export const updateOrderStatusSchema = z.object({
  status: z.enum([
    'New',
    'Confirmed',
    'Preparing',
    'Ready for Pickup',
    'Out for Delivery',
    'Completed',
    'Cancelled',
  ]),
  note: z.string().trim().max(300).optional(),
});

export const assignRiderSchema = z.object({
  riderId: z.string().trim().min(1, 'Rider selection is required.'),
});

export const unassignRiderSchema = z
  .object({
    note: z.string().trim().max(300).optional(),
  })
  .optional();

export const createRiderSchema = z.object({
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(7).max(30),
  vehicleLabel: z.string().trim().min(2).max(100),
  branchName: z.string().trim().min(2).max(120),
  availability: z.enum(['Available', 'On Delivery', 'Off Duty']).optional(),
  email: z.string().trim().email().optional().or(z.literal('')),
  password: z.string().min(6).max(200).optional().or(z.literal('')),
});

export const updateRiderSchema = createRiderSchema.partial().extend({
  deliveryStatus: z.enum(['Idle', 'Assigned', 'Picked Up', 'En Route', 'Delivered']).optional(),
});

export const riderLocationSchema = z.object({
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
  accuracyM: z.number().finite().min(0).max(50000).optional(),
  heading: z.number().finite().min(0).max(360).optional(),
  speedMps: z.number().finite().min(0).max(100).optional(),
});

export const productSchema = z.object({
  id: z.string().trim().optional(),
  categorySlug: z.string().trim().min(1),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).default(''),
  basePrice: z.number().int().min(1).max(1_000_000),
  discountPrice: z.number().int().min(1).max(1_000_000).optional().nullable(),
  imageUrl: z.string().trim().min(1),
  available: z.boolean().default(true),
  badge: z.enum(['best-seller', 'popular', 'new']).optional().nullable(),
  optionGroups: z
    .array(
      z.object({
        id: z.string().trim().min(1),
        name: z.string().trim().min(1),
        type: z.enum(['single', 'multiple']),
        required: z.boolean(),
        options: z.array(
          z.object({
            id: z.string().trim().min(1),
            name: z.string().trim().min(1),
            priceDelta: z.number().int().min(0),
          }),
        ),
      }),
    )
    .optional(),
});

export const categorySchema = z.object({
  id: z.string().trim().optional(),
  slug: z.string().trim().min(1).max(80),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(300).default(''),
  imageUrl: z.string().trim().min(1),
  isActive: z.boolean().default(true),
});

export const promotionSchema = z.object({
  id: z.string().trim().optional(),
  kind: z.enum(['deal', 'discount', 'combo', 'banner', 'homepage']),
  title: z.string().trim().min(2).max(120),
  subtitle: z.string().trim().max(300).default(''),
  badgeText: z.string().trim().max(40).default('Deal'),
  discountLabel: z.string().trim().max(60).default(''),
  pricePkr: z.number().int().min(0).optional().nullable(),
  originalPricePkr: z.number().int().min(0).optional().nullable(),
  imageUrl: z.string().trim().min(1),
  placementLabel: z.string().trim().max(120).default('Menu Hot Deals Strip'),
  ctaLabel: z.string().trim().max(60).default('Order Deal'),
  isActive: z.boolean().default(true),
});

export const branchSchema = z.object({
  id: z.string().trim().optional(),
  name: z.string().trim().min(2).max(120),
  cityName: z.string().trim().min(2).max(80),
  areaName: z.string().trim().min(2).max(80),
  address: z.string().trim().min(3).max(300),
  phone: z.string().trim().min(5).max(30),
  openingHours: z.string().trim().min(3).max(120),
  deliveryAvailable: z.boolean().default(true),
  pickupAvailable: z.boolean().default(true),
  isActive: z.boolean().default(true),
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
});

export const zoneSchema = z.object({
  id: z.string().trim().optional(),
  zoneName: z.string().trim().min(2).max(120),
  areaName: z.string().trim().min(2).max(80),
  cityName: z.string().trim().min(2).max(80),
  branchId: z.string().trim().min(1),
  branchName: z.string().trim().min(1),
  deliveryChargePkr: z.number().int().min(0).max(10000),
  estimatedMinutes: z.number().int().min(5).max(240),
  radiusKm: z.number().finite().min(0.5).max(100),
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
  isAvailable: z.boolean().default(true),
});

export const staffSchema = z.object({
  id: z.string().trim().optional(),
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  phone: z.string().trim().min(6).max(30),
  role: z.enum(['Admin', 'Staff', 'Rider']),
  status: z.enum(['Active', 'Inactive']).default('Active'),
  branchName: z.string().trim().min(2).max(120),
  password: z.string().min(6).max(200).optional().or(z.literal('')),
});
