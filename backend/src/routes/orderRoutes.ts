
import crypto from 'node:crypto';

import { Router, type Request, type Response, type NextFunction } from 'express';
import {
  OrderStatus,
  OrderType,
  PaymentMethodType,
  PaymentStatus,
} from '@prisma/client';

import { prisma } from '../config/prisma.ts';
import { emitPrismaNewOrder } from '../realtime/socket.ts';
import { ApiError } from '../utils/apiError.ts';
import { checkoutOrderSchema } from '../validators/apiSchemas.ts';

const orderRoutes = Router();

const RATE_WINDOW_MS = 60_000;
const TRACK_MAX_PER_WINDOW = 30;
const PHONE_TRACK_MAX_PER_WINDOW = 10;
const GENERIC_NOT_FOUND_MESSAGE =
  'We could not find an order matching those details.';

interface RateBucket {
  count: number;
  resetAt: number;
}

const trackRateBuckets = new Map<string, RateBucket>();

const statusLabels: Record<OrderStatus, string> = {
  ORDER_PLACED: 'New',
  CONFIRMED: 'Confirmed',
  PREPARING: 'Preparing',
  READY_FOR_DISPATCH: 'Ready for Dispatch',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  READY_FOR_PICKUP: 'Ready for Pickup',
  DELIVERED: 'Completed',
  CANCELLED: 'Cancelled',
};

const paymentMethodMap: Record<string, PaymentMethodType> = {
  'Cash on Delivery': PaymentMethodType.CASH_ON_DELIVERY,
  'Card on Delivery': PaymentMethodType.CARD_ON_DELIVERY,
  'Online Transfer': PaymentMethodType.ONLINE_TRANSFER,
};

function normalizeOrderNumber(value: string): string {
  try {
    return decodeURIComponent(value).trim().toUpperCase().replace(/^#/, '');
  } catch {
    return value.trim().toUpperCase().replace(/^#/, '');
  }
}

function phoneDigitsMatch(storedPhone: string, providedPhone: string): boolean {
  const stored = storedPhone.replace(/\D/g, '');
  const provided = providedPhone.replace(/\D/g, '');

  if (stored.length < 7 || provided.length < 7) return false;

  const length = Math.min(10, stored.length, provided.length);
  const a = Buffer.from(stored.slice(-length));
  const b = Buffer.from(provided.slice(-length));

  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function checkTrackRateLimit(key: string, max: number): boolean {
  const now = Date.now();

  if (trackRateBuckets.size > 500) {
    for (const [bucketKey, bucket] of trackRateBuckets) {
      if (bucket.resetAt <= now) trackRateBuckets.delete(bucketKey);
    }
  }

  const existing = trackRateBuckets.get(key);

  if (!existing || existing.resetAt <= now) {
    trackRateBuckets.set(key, {
      count: 1,
      resetAt: now + RATE_WINDOW_MS,
    });
    return true;
  }

  if (existing.count >= max) return false;

  existing.count += 1;
  return true;
}

function trackRateLimitMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const hasPhone =
    typeof req.query.phone === 'string' &&
    req.query.phone.trim().length > 0;

  const key = `${hasPhone ? 'phone' : 'num'}:${ip}`;
  const limit = hasPhone
    ? PHONE_TRACK_MAX_PER_WINDOW
    : TRACK_MAX_PER_WINDOW;

  if (!checkTrackRateLimit(key, limit)) {
    res.setHeader('Retry-After', '60');
    next(
      ApiError.tooManyRequests(
        'Too many order lookup attempts. Please wait a minute and try again.',
        'RATE_LIMITED',
      ),
    );
    return;
  }

  next();
}

function distanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const rad = (value: number) => (value * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(lat1)) *
      Math.cos(rad(lat2)) *
      Math.sin(dLng / 2) ** 2;

  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function publicTracking(order: any) {
  const assignment = order.riderAssignment;
  const rider = assignment?.rider;

  return {
    id: order.id,
    orderNumber: order.orderNumber,
    orderType: order.orderType === OrderType.DELIVERY ? 'Delivery' : 'Pickup',
    status: statusLabels[order.status as OrderStatus],
    paymentMethod: order.paymentMethod,
    paymentStatus:
      order.paymentStatus === PaymentStatus.PENDING
        ? 'Pending'
        : order.paymentStatus,
    subtotalPkr: order.subtotalPkr,
    deliveryFeePkr: order.deliveryFeePkr,
    totalPkr: order.totalPkr,
    branchName: order.branch?.name ?? '',
    deliveryArea: order.deliveryArea ?? '',
    deliveryCity: order.deliveryCity ?? '',
    pickupLat: Number(order.branch?.latitude ?? 0),
    pickupLng: Number(order.branch?.longitude ?? 0),
    deliveryLat: order.deliveryLat == null ? null : Number(order.deliveryLat),
    deliveryLng: order.deliveryLng == null ? null : Number(order.deliveryLng),
    riderDeliveryStatus: assignment?.status ?? 'IDLE',
    rider: rider
      ? {
          id: rider.id,
          name: rider.name,
          phone: rider.phone,
          vehicleLabel: rider.vehicleLabel,
          lat: rider.lastKnownLat == null ? null : Number(rider.lastKnownLat),
          lng: rider.lastKnownLng == null ? null : Number(rider.lastKnownLng),
          lastLocationAt: rider.lastLocationAt,
        }
      : null,
    etaMinutes: order.estimatedMinutes,
    distanceKm: assignment?.distanceKm == null
      ? null
      : Number(assignment.distanceKm),
    riderAcceptedAt: assignment?.acceptedAt ?? order.riderAcceptedAt,
    pickedUpAt: order.pickedUpAt,
    deliveredAt: order.deliveredAt,
    dateLabel: order.createdAt.toLocaleString(),
    items: order.items.map((item: any) => ({
      productName: item.productNameSnapshot,
      quantity: item.quantity,
      unitPricePkr: item.unitPricePkrSnapshot,
      optionsSummary: Array.isArray(item.selectedOptionsSnapshot)
        ? item.selectedOptionsSnapshot
            .map((option: any) => option.label)
            .filter(Boolean)
            .join(', ')
        : '',
    })),
    timeline: order.statusHistory.map((entry: any) => ({
      status: statusLabels[order.status as OrderStatus],
      timestamp: entry.changedAt,
      note: entry.note ?? '',
    })),
    updatedAt: order.updatedAt,
  };
}

async function loadOrder(orderId: string) {
  return prisma.order.findUnique({
    where: { id: orderId },
    include: {
      branch: true,
      items: true,
      statusHistory: { orderBy: { changedAt: 'asc' } },
      riderAssignment: { include: { rider: true } },
    },
  });
}

function throwCheckoutError(code: string): never {
  throw new Error(code);
}

orderRoutes.post('/', async (req, res, next) => {
  const parsed = checkoutOrderSchema.safeParse(req.body);

  if (!parsed.success) {
    next(
      ApiError.badRequest(
        parsed.error.issues[0]?.message ?? 'Invalid checkout details.',
        'VALIDATION_ERROR',
      ),
    );
    return;
  }

  try {
    const input = parsed.data;

    const result = await prisma.$transaction(
     async (tx) => {
      const orderType =
        input.orderType === 'Delivery'
          ? OrderType.DELIVERY
          : OrderType.PICKUP;

      const paymentMethod = paymentMethodMap[input.paymentMethod];

      if (!paymentMethod) {
        throwCheckoutError('INVALID_PAYMENT_METHOD');
      }

      // Resolve branch and delivery zone.
      let branch: any = null;
      let zone: any = null;
      let charge: any = null;

      if (orderType === OrderType.PICKUP) {
        if (input.branchId) {
          branch = await tx.restaurantBranch.findFirst({
            where: {
              OR: [{ id: input.branchId }, { code: input.branchId }],
              isActive: true,
              pickupAvailable: true,
            },
            include: { city: true, area: true },
          });
        }

        if (!branch && input.branchName) {
          branch = await tx.restaurantBranch.findFirst({
            where: {
              name: { equals: input.branchName, mode: 'insensitive' },
              isActive: true,
              pickupAvailable: true,
            },
            include: { city: true, area: true },
          });
        }

        if (!branch) throwCheckoutError('BRANCH_NOT_FOUND_OR_INACTIVE');
      } else {
        if (input.deliveryZoneId) {
          const zoneId = input.deliveryZoneId.replace(/^area-/, 'zone-area-');

          zone = await tx.deliveryZone.findFirst({
            where: {
              OR: [
                { id: input.deliveryZoneId },
                { id: zoneId },
                { code: input.deliveryZoneId },
              ],
              isAvailable: true,
            },
            include: {
              branch: { include: { city: true, area: true } },
              area: { include: { city: true } },
              charges: {
                where: { isActive: true },
                orderBy: { createdAt: 'desc' },
                take: 1,
              },
            },
          });
        }

        if (!zone && input.deliveryArea) {
          zone = await tx.deliveryZone.findFirst({
            where: {
              isAvailable: true,
              area: {
                name: { equals: input.deliveryArea, mode: 'insensitive' },
                ...(input.deliveryCity
                  ? {
                      city: {
                        name: {
                          equals: input.deliveryCity,
                          mode: 'insensitive',
                        },
                      },
                    }
                  : {}),
              },
            },
            include: {
              branch: { include: { city: true, area: true } },
              area: { include: { city: true } },
              charges: {
                where: { isActive: true },
                orderBy: { createdAt: 'desc' },
                take: 1,
              },
            },
          });
        }

        if (!zone && input.deliveryLat != null && input.deliveryLng != null) {
          const candidates = await tx.deliveryZone.findMany({
            where: {
              isAvailable: true,
              branch: { isActive: true, deliveryAvailable: true },
            },
            include: {
              branch: { include: { city: true, area: true } },
              area: { include: { city: true } },
              charges: {
                where: { isActive: true },
                orderBy: { createdAt: 'desc' },
                take: 1,
              },
            },
          });

          zone =
            candidates.find((candidate) => {
              const distance = distanceKm(
                Number(candidate.centerLat),
                Number(candidate.centerLng),
                input.deliveryLat!,
                input.deliveryLng!,
              );
              return distance <= Number(candidate.radiusKm);
            }) ?? null;
        }

        if (
          !zone ||
          !zone.branch?.isActive ||
          !zone.branch?.deliveryAvailable
        ) {
          throwCheckoutError('ZONE_NOT_FOUND_OR_UNSERVICEABLE');
        }

        branch = zone.branch;
        charge = zone.charges[0] ?? null;

        if (!charge) {
          throwCheckoutError('ZONE_NOT_FOUND_OR_UNSERVICEABLE');
        }
      }

      // Recalculate every product and option price from PostgreSQL.
      const lineItems: any[] = [];
      let subtotal = 0;

      for (const cartItem of input.items) {
        const product = await tx.product.findUnique({
          where: { id: cartItem.productId },
          include: {
            optionGroups: {
              orderBy: { sortOrder: 'asc' },
              include: {
                choices: { orderBy: { sortOrder: 'asc' } },
              },
            },
          },
        });

        if (!product) {
          throwCheckoutError(`PRODUCT_NOT_FOUND:${cartItem.productId}`);
        }

        if (!product.isAvailable) {
          throwCheckoutError(`PRODUCT_UNAVAILABLE:${product.name}`);
        }

        const basePrice =
          product.discountPricePkr != null &&
          product.discountPricePkr > 0
            ? product.discountPricePkr
            : product.basePricePkr;

        let unitPrice = basePrice;
        const selectedOptions: any[] = [];
        const selections = cartItem.selectedOptionIds ?? {};

        for (const group of product.optionGroups) {
          const selectedIds =
            selections[group.code] ??
            selections[group.id] ??
            [];

          if (group.required && selectedIds.length === 0) {
            throwCheckoutError(`OPTION_REQUIRED:${group.name}`);
          }

          if (group.type === 'SINGLE' && selectedIds.length > 1) {
            throwCheckoutError(`INVALID_OPTION:${group.name}`);
          }

          for (const selectedId of selectedIds) {
            const choice = group.choices.find(
              (item) =>
                item.code === selectedId || item.id === selectedId,
            );

            if (!choice || !choice.isAvailable) {
              throwCheckoutError(`INVALID_OPTION:${group.name}`);
            }

            unitPrice += choice.priceDeltaPkr;
            selectedOptions.push({
              group: group.name,
              option: choice.name,
              priceDeltaPkr: choice.priceDeltaPkr,
              label: `${group.name}: ${choice.name}`,
            });
          }
        }

        const itemTotal = unitPrice * cartItem.quantity;
        subtotal += itemTotal;

        lineItems.push({
          productId: product.id,
          productNameSnapshot: product.name,
          quantity: cartItem.quantity,
          unitPricePkrSnapshot: unitPrice,
          selectedOptionsSnapshot: selectedOptions,
          specialInstructions: cartItem.instructions || null,
          itemTotalPkr: itemTotal,
        });
      }

      const deliveryFee = orderType === OrderType.DELIVERY
        ? charge.feePkr
        : 0;

      if (
        orderType === OrderType.DELIVERY &&
        charge.minOrderPkr != null &&
        subtotal < charge.minOrderPkr
      ) {
        throwCheckoutError('MINIMUM_ORDER_NOT_MET');
      }

      const total = subtotal + deliveryFee;

      let deliveryLat: number | null = null;
      let deliveryLng: number | null = null;

      if (orderType === OrderType.DELIVERY && zone) {
        deliveryLat = input.deliveryLat ?? Number(zone.centerLat);
        deliveryLng = input.deliveryLng ?? Number(zone.centerLng);
      }

      const distance =
        deliveryLat != null && deliveryLng != null
          ? distanceKm(
              Number(branch.latitude),
              Number(branch.longitude),
              deliveryLat,
              deliveryLng,
            )
          : null;

      // Find or create customer by phone.
      let customer = await tx.user.findUnique({
        where: { phone: input.customerPhone },
      });

      if (!customer) {
        customer = await tx.user.create({
          data: {
            name: input.customerName,
            phone: input.customerPhone,
            email: input.customerEmail || null,
            role: 'CUSTOMER',
            status: 'ACTIVE',
          },
        });
      } else if (customer.role === 'CUSTOMER') {
        customer = await tx.user.update({
          where: { id: customer.id },
          data: {
            name: input.customerName,
            email: input.customerEmail || customer.email,
          },
        });
      }

      // Atomic sequence allocation prevents duplicate order numbers.
      const metadata = await tx.storeMetadata.upsert({
        where: { id: 'default' },
        update: { nextOrderSeq: { increment: 1 } },
        create: {
          id: 'default',
          version: 1,
          adminSetupClaimed: false,
          nextOrderSeq: 2,
        },
      });

      const sequence = metadata.nextOrderSeq - 1;
      const orderNumber = `SHAG-${sequence}`;

      const order = await tx.order.create({
        data: {
          orderNumber,
          customerId: customer.id,
          branchId: branch.id,
          deliveryZoneId: zone?.id ?? null,
          orderType,
          status: OrderStatus.ORDER_PLACED,
          paymentMethod,
          paymentStatus: PaymentStatus.PENDING,
          customerName: input.customerName,
          customerPhone: input.customerPhone,
          customerEmail: input.customerEmail || null,
          deliveryAddress: input.deliveryAddress || null,
          deliveryArea:
            input.deliveryArea || zone?.area?.name || branch.area?.name || null,
          deliveryCity:
            input.deliveryCity || zone?.area?.city?.name || branch.city.name,
          deliveryLat,
          deliveryLng,
          subtotalPkr: subtotal,
          deliveryFeePkr: deliveryFee,
          taxAmountPkr: 0,
          totalPkr: total,
          customerNotes: input.customerInstructions || null,
          estimatedMinutes:
            orderType === OrderType.DELIVERY
              ? charge.estimatedMinutes
              : 25,
          items: { create: lineItems },
          payment: {
            create: {
              method: paymentMethod,
              status: PaymentStatus.PENDING,
              amountPkr: total,
            },
          },
          statusHistory: {
            create: {
              newStatus: OrderStatus.ORDER_PLACED,
              note: 'Order placed via Sha G website checkout.',
            },
          },
        },
      });

      return {
        orderId: order.id,
        orderNumber: order.orderNumber,
      };
      },
  { maxWait: 10000, timeout: 30000 }
);

    const order = await loadOrder(result.orderId);

    if (!order) {
      throw new Error('ORDER_LOAD_FAILED');
    }

    const tracking = publicTracking(order);

    emitPrismaNewOrder(
      {
        ...tracking,
        ...order,
        status: statusLabels[order.status],
        orderType: order.orderType === OrderType.DELIVERY ? 'Delivery' : 'Pickup',
        paymentMethod: inputPaymentLabel(order.paymentMethod),
      },
      tracking,
      order.orderNumber,
    );

    res.status(201).json({
      success: true,
      message: 'Order placed successfully.',
      data: {
        orderId: order.id,
        orderNumber: order.orderNumber,
        tracking,
      },
    });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message.startsWith('PRODUCT_NOT_FOUND:')) {
        next(ApiError.badRequest(
          'One or more items in your cart are no longer available.',
          'PRODUCT_NOT_FOUND',
        ));
        return;
      }

      if (err.message.startsWith('PRODUCT_UNAVAILABLE:')) {
        next(ApiError.conflict(
          `"${err.message.split(':').slice(1).join(':')}" is currently out of stock.`,
          'PRODUCT_UNAVAILABLE',
        ));
        return;
      }

      if (err.message === 'BRANCH_NOT_FOUND_OR_INACTIVE') {
        next(ApiError.unprocessable(
          'The selected pickup branch is unavailable or inactive. Please choose another outlet.',
          'BRANCH_NOT_FOUND_OR_INACTIVE',
        ));
        return;
      }

      if (err.message === 'ZONE_NOT_FOUND_OR_UNSERVICEABLE') {
        next(ApiError.unprocessable(
          'Delivery is not currently available for the selected area or location.',
          'ZONE_NOT_FOUND_OR_UNSERVICEABLE',
        ));
        return;
      }

      if (err.message === 'MINIMUM_ORDER_NOT_MET') {
        next(ApiError.unprocessable(
          'Your cart does not meet the minimum order amount for this delivery area.',
          'MINIMUM_ORDER_NOT_MET',
        ));
        return;
      }

      if (
        err.message.startsWith('OPTION_REQUIRED:') ||
        err.message.startsWith('INVALID_OPTION:')
      ) {
        next(ApiError.badRequest(
          'Please review the selected product options and try again.',
          'INVALID_PRODUCT_OPTIONS',
        ));
        return;
      }
    }

    next(err);
  }
});

function inputPaymentLabel(method: PaymentMethodType): string {
  const labels: Record<PaymentMethodType, string> = {
    CASH_ON_DELIVERY: 'Cash on Delivery',
    CARD_ON_DELIVERY: 'Card on Delivery',
    ONLINE_TRANSFER: 'Online Transfer',
  };
  return labels[method];
}

orderRoutes.get(
  '/track/:orderNumber',
  trackRateLimitMiddleware,
  async (req, res, next) => {
    try {
      const raw = req.params.orderNumber;

      if (!raw || raw.trim().length < 2) {
        next(ApiError.notFound(GENERIC_NOT_FOUND_MESSAGE, 'ORDER_NOT_FOUND'));
        return;
      }

      const phoneProvided = req.query.phone !== undefined;
      const phone =
        typeof req.query.phone === 'string'
          ? req.query.phone.trim()
          : '';

      const order = await prisma.order.findUnique({
        where: {
          orderNumber: normalizeOrderNumber(raw),
        },
        include: {
          branch: true,
          items: true,
          statusHistory: { orderBy: { changedAt: 'asc' } },
          riderAssignment: { include: { rider: true } },
        },
      });

      if (
        !order ||
        (phoneProvided &&
          (!phone || !phoneDigitsMatch(order.customerPhone, phone)))
      ) {
        next(ApiError.notFound(GENERIC_NOT_FOUND_MESSAGE, 'ORDER_NOT_FOUND'));
        return;
      }

      const tracking = publicTracking(order);

      res.json({
        success: true,
        data: phoneProvided
          ? {
              ...tracking,
              verified: true,
              customerName: order.customerName,
              customerPhone: order.customerPhone,
              customerInstructions: order.customerNotes,
            }
          : tracking,
      });
    } catch (err) {
      next(err);
    }
  },
);

export { orderRoutes };
