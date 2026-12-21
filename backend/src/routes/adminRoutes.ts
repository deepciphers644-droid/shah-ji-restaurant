import { randomUUID } from 'node:crypto';
import {
  OrderStatus,
  OrderType,
  PaymentMethodType,
  PaymentStatus,
  Prisma,
  RiderAvailability,
  RiderDeliveryStatus,
} from '@prisma/client';
import { Router, type NextFunction } from 'express';
import { prisma } from '../config/prisma.ts';
import type {
  AdminOrderStatus,
  AdminPaymentMethod,
  AdminPaymentStatus,
  AdminRiderAvailability,
  AdminRiderDeliveryStatus,
} from '../db/seed-data/types/admin.ts';
import {
  type StoredOrder,
  type StoredRider,
  computeLiveReports,
  createOrUpdateStaffMember,
  createRiderRecord,
  deleteRiderRecord,
  getStore,
  persistStore,
  toStaffMemberView,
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
// ORDERS — PRISMA HELPERS & MAPPERS
// ==========================================

const ACTIVE_ASSIGNMENT_STATUSES: RiderDeliveryStatus[] = [
  RiderDeliveryStatus.ASSIGNED,
  RiderDeliveryStatus.PICKED_UP,
  RiderDeliveryStatus.EN_ROUTE,
];

const ACTIVE_ORDER_EXCLUSIONS: OrderStatus[] = [
  OrderStatus.DELIVERED,
  OrderStatus.CANCELLED,
];

const RIDER_WITH_ASSIGNMENTS_INCLUDE = {
  branch: {
    select: { id: true, name: true },
  },
  assignments: {
    where: {
      status: { in: ACTIVE_ASSIGNMENT_STATUSES },
      order: {
        status: { notIn: ACTIVE_ORDER_EXCLUSIONS },
      },
    },
    include: {
      order: {
        select: {
          id: true,
          orderNumber: true,
          status: true,
          deliveryArea: true,
          deliveryAddress: true,
          deliveryLat: true,
          deliveryLng: true,
        },
      },
    },
    orderBy: { assignedAt: 'asc' },
  },
} satisfies Prisma.RiderInclude;

const ORDER_INCLUDE = {
  customer: {
    select: { id: true, name: true, email: true, phone: true },
  },
  branch: {
    select: { id: true, name: true, latitude: true, longitude: true },
  },
  items: {
    orderBy: { createdAt: 'asc' },
  },
  payment: true,
  statusHistory: {
    orderBy: { changedAt: 'asc' },
    include: {
      changedByUser: {
        select: { id: true, name: true },
      },
    },
  },
  riderAssignment: {
    include: {
      rider: {
        include: RIDER_WITH_ASSIGNMENTS_INCLUDE,
      },
    },
  },
} satisfies Prisma.OrderInclude;

type OrderWithRelations = Prisma.OrderGetPayload<{ include: typeof ORDER_INCLUDE }>;
type RiderWithAssignments = Prisma.RiderGetPayload<{
  include: typeof RIDER_WITH_ASSIGNMENTS_INCLUDE;
}>;

const PRISMA_TO_ADMIN_ORDER_STATUS: Record<OrderStatus, AdminOrderStatus> = {
  [OrderStatus.ORDER_PLACED]: 'New',
  [OrderStatus.CONFIRMED]: 'Confirmed',
  [OrderStatus.PREPARING]: 'Preparing',
  [OrderStatus.READY_FOR_DISPATCH]: 'Ready for Pickup',
  [OrderStatus.READY_FOR_PICKUP]: 'Ready for Pickup',
  [OrderStatus.OUT_FOR_DELIVERY]: 'Out for Delivery',
  [OrderStatus.DELIVERED]: 'Completed',
  [OrderStatus.CANCELLED]: 'Cancelled',
};

const PRISMA_TO_ADMIN_PAYMENT_METHOD: Record<PaymentMethodType, AdminPaymentMethod> = {
  [PaymentMethodType.CASH_ON_DELIVERY]: 'Cash on Delivery',
  [PaymentMethodType.CARD_ON_DELIVERY]: 'Card on Delivery',
  [PaymentMethodType.ONLINE_TRANSFER]: 'Online Transfer',
};

const PRISMA_TO_ADMIN_PAYMENT_STATUS: Record<PaymentStatus, AdminPaymentStatus> = {
  [PaymentStatus.PENDING]: 'Pending',
  [PaymentStatus.PAID]: 'Paid',
  [PaymentStatus.REFUNDED]: 'Refunded',
  // AdminPaymentStatus only supports Pending | Paid | Refunded
  [PaymentStatus.FAILED]: 'Pending',
};

const PRISMA_TO_ADMIN_RIDER_AVAILABILITY: Record<RiderAvailability, AdminRiderAvailability> = {
  [RiderAvailability.AVAILABLE]: 'Available',
  [RiderAvailability.ON_DELIVERY]: 'On Delivery',
  [RiderAvailability.OFF_DUTY]: 'Off Duty',
};

const PRISMA_TO_ADMIN_RIDER_DELIVERY_STATUS: Record<
  RiderDeliveryStatus,
  AdminRiderDeliveryStatus
> = {
  [RiderDeliveryStatus.IDLE]: 'Idle',
  [RiderDeliveryStatus.ASSIGNED]: 'Assigned',
  [RiderDeliveryStatus.PICKED_UP]: 'Picked Up',
  [RiderDeliveryStatus.EN_ROUTE]: 'En Route',
  [RiderDeliveryStatus.DELIVERED]: 'Delivered',
};

function mapAdminStatusToPrisma(status: AdminOrderStatus, orderType: OrderType): OrderStatus {
  switch (status) {
    case 'New':
      return OrderStatus.ORDER_PLACED;
    case 'Confirmed':
      return OrderStatus.CONFIRMED;
    case 'Preparing':
      return OrderStatus.PREPARING;
    case 'Ready for Pickup':
      return orderType === OrderType.DELIVERY
        ? OrderStatus.READY_FOR_DISPATCH
        : OrderStatus.READY_FOR_PICKUP;
    case 'Out for Delivery':
      return OrderStatus.OUT_FOR_DELIVERY;
    case 'Completed':
      return OrderStatus.DELIVERED;
    case 'Cancelled':
      return OrderStatus.CANCELLED;
  }
}

function decimalToNumber(
  value: { toNumber(): number } | number | null | undefined,
): number | undefined {
  if (value === null || value === undefined) return undefined;
  return typeof value === 'number' ? value : value.toNumber();
}

function formatTimeLabel(date: Date): string {
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function formatDateTimeLabel(date: Date): string {
  const datePart = date.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  });
  return `${datePart} · ${formatTimeLabel(date)}`;
}

function resolveDateBucket(date: Date): StoredOrder['dateBucket'] {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.floor((startOfToday - startOfDate) / (24 * 60 * 60 * 1000));

  if (diffDays <= 0) return 'today';
  if (diffDays === 1) return 'yesterday';
  if (diffDays < 7) return '7d';
  return '30d';
}

function extractOptionsSummary(snapshot: Prisma.JsonValue): string | undefined {
  if (snapshot === null || snapshot === undefined) return undefined;
  if (typeof snapshot === 'string') {
    const trimmed = snapshot.trim();
    return trimmed || undefined;
  }
  if (Array.isArray(snapshot)) {
    const parts: string[] = [];
    for (const entry of snapshot) {
      if (typeof entry === 'string' && entry.trim()) {
        parts.push(entry.trim());
      } else if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
        const record = entry as Record<string, unknown>;
        const label =
          typeof record.optionName === 'string'
            ? record.optionName
            : typeof record.choiceName === 'string'
              ? record.choiceName
              : typeof record.name === 'string'
                ? record.name
                : typeof record.label === 'string'
                  ? record.label
                  : undefined;
        if (label?.trim()) {
          parts.push(label.trim());
        }
      }
    }
    return parts.length > 0 ? parts.join(', ') : undefined;
  }
  if (typeof snapshot === 'object') {
    const record = snapshot as Record<string, unknown>;
    if (typeof record.summary === 'string' && record.summary.trim()) {
      return record.summary.trim();
    }
    const values: string[] = [];
    for (const val of Object.values(record)) {
      if (typeof val === 'string' && val.trim()) {
        values.push(val.trim());
      } else if (Array.isArray(val)) {
        const nested = val
          .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
          .map((item) => item.trim());
        values.push(...nested);
      }
    }
    return values.length > 0 ? values.join(', ') : undefined;
  }
  return undefined;
}

function mapPrismaRiderToStoredRider(rider: RiderWithAssignments): StoredRider {
  const activeOrder = rider.assignments[0]?.order;
  const activeLat = decimalToNumber(activeOrder?.deliveryLat) ?? decimalToNumber(rider.lastKnownLat);
  const activeLng = decimalToNumber(activeOrder?.deliveryLng) ?? decimalToNumber(rider.lastKnownLng);

  return {
    id: rider.id,
    name: rider.name,
    phone: rider.phone,
    email: rider.email ?? undefined,
    vehicleLabel: rider.vehicleLabel,
    branchId: rider.branchId ?? undefined,
    branchName: rider.branch?.name ?? '',
    availability: PRISMA_TO_ADMIN_RIDER_AVAILABILITY[rider.availability],
    deliveryStatus: PRISMA_TO_ADMIN_RIDER_DELIVERY_STATUS[rider.deliveryStatus],
    assignedOrderNumbers: rider.assignments.map((a) => a.order.orderNumber),
    activeDeliveryArea: activeOrder?.deliveryArea ?? undefined,
    activeDestinationAddress: activeOrder?.deliveryAddress ?? undefined,
    activeLat,
    activeLng,
    lastKnownLat: decimalToNumber(rider.lastKnownLat),
    lastKnownLng: decimalToNumber(rider.lastKnownLng),
    lastLocationAt: rider.lastLocationAt?.toISOString(),
  };
}

function mapPrismaOrderToStoredOrder(order: OrderWithRelations): StoredOrder {
  const assignment = order.riderAssignment;
  const rider = assignment?.rider;
  const effectivePaymentStatus = order.payment?.status ?? order.paymentStatus;
  const effectivePaymentMethod = order.payment?.method ?? order.paymentMethod;
  const customerEmail = order.customerEmail ?? order.customer?.email ?? undefined;

  return {
    id: order.id,
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    customerEmail: customerEmail || undefined,
    items: order.items.map((item) => ({
      id: item.id,
      productName: item.productNameSnapshot,
      quantity: item.quantity,
      unitPricePkr: item.unitPricePkrSnapshot,
      optionsSummary: extractOptionsSummary(item.selectedOptionsSnapshot),
    })),
    orderType: order.orderType === OrderType.PICKUP ? 'Pickup' : 'Delivery',
    subtotalPkr: order.subtotalPkr,
    deliveryFeePkr: order.deliveryFeePkr,
    totalPkr: order.totalPkr,
    paymentMethod: PRISMA_TO_ADMIN_PAYMENT_METHOD[effectivePaymentMethod],
    paymentStatus: PRISMA_TO_ADMIN_PAYMENT_STATUS[effectivePaymentStatus],
    deliveryAddress: order.deliveryAddress ?? undefined,
    branchId: order.branchId,
    branchName: order.branch?.name ?? undefined,
    deliveryZoneId: order.deliveryZoneId ?? undefined,
    deliveryArea: order.deliveryArea ?? undefined,
    deliveryCity: order.deliveryCity ?? undefined,
    pickupLat: decimalToNumber(order.branch?.latitude),
    pickupLng: decimalToNumber(order.branch?.longitude),
    deliveryLat: decimalToNumber(order.deliveryLat),
    deliveryLng: decimalToNumber(order.deliveryLng),
    customerInstructions: order.customerNotes ?? undefined,
    assignedRiderId: rider?.id,
    assignedRiderName: rider?.name,
    assignedRiderPhone: rider?.phone,
    riderDeliveryStatus: assignment
      ? PRISMA_TO_ADMIN_RIDER_DELIVERY_STATUS[assignment.status]
      : undefined,
    riderLastLat: decimalToNumber(rider?.lastKnownLat),
    riderLastLng: decimalToNumber(rider?.lastKnownLng),
    riderLastLocationAt: rider?.lastLocationAt?.toISOString(),
    etaMinutes: assignment?.etaMinutes ?? order.estimatedMinutes ?? undefined,
    distanceKm: decimalToNumber(assignment?.distanceKm),
    riderAcceptedAt: (assignment?.acceptedAt ?? order.riderAcceptedAt)?.toISOString(),
    pickedUpAt: (assignment?.pickedUpAt ?? order.pickedUpAt)?.toISOString(),
    deliveredAt: (assignment?.deliveredAt ?? order.deliveredAt)?.toISOString(),
    status: PRISMA_TO_ADMIN_ORDER_STATUS[order.status],
    dateBucket: resolveDateBucket(order.createdAt),
    dateLabel: formatDateTimeLabel(order.createdAt),
    timeline: order.statusHistory.map((entry) => ({
      id: entry.id,
      status: PRISMA_TO_ADMIN_ORDER_STATUS[entry.newStatus],
      timestamp: formatTimeLabel(entry.changedAt),
      note:
        entry.note?.trim() ||
        `Status updated to ${PRISMA_TO_ADMIN_ORDER_STATUS[entry.newStatus]}${
          entry.changedByUser?.name ? ` by ${entry.changedByUser.name}` : ''
        }.`,
    })),
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
    source: 'customer_checkout',
  };
}

function handlePrismaOrderError(err: unknown, next: NextFunction): void {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2025') {
      next(ApiError.notFound('Order or rider not found.', 'NOT_FOUND'));
      return;
    }
    if (err.code === 'P2002') {
      next(ApiError.conflict('Duplicate assignment or conflicting database record.', 'CONFLICT'));
      return;
    }
    if (err.code === 'P2003') {
      next(ApiError.badRequest('Invalid related record reference.', 'INVALID_REFERENCE'));
      return;
    }
    if (err.code === 'P1001' || err.code === 'P1002') {
      next(
        new ApiError(
          503,
          'Database is currently unavailable. Please try again later.',
          'DATABASE_UNAVAILABLE',
        ),
      );
      return;
    }
  }
  if (err instanceof Prisma.PrismaClientInitializationError) {
    next(
      new ApiError(
        503,
        'Database is currently unavailable. Please try again later.',
        'DATABASE_UNAVAILABLE',
      ),
    );
    return;
  }
  next(err);
}

async function resolveActorUserId(
  tx: Prisma.TransactionClient,
  authUserId: string | undefined,
): Promise<string | null> {
  if (!authUserId) return null;
  // Auth is still backed by the JSON store, so only link changedByUserId when the user exists in PostgreSQL.
  const existingUser = await tx.user.findUnique({
    where: { id: authUserId },
    select: { id: true },
  });
  return existingUser?.id ?? null;
}

async function countRemainingActiveAssignments(
  tx: Prisma.TransactionClient,
  riderId: string,
  excludeOrderId: string,
): Promise<number> {
  return tx.riderAssignment.count({
    where: {
      riderId,
      orderId: { not: excludeOrderId },
      status: { in: ACTIVE_ASSIGNMENT_STATUSES },
      order: {
        status: { notIn: ACTIVE_ORDER_EXCLUSIONS },
      },
    },
  });
}

// ==========================================
// ORDERS (PRISMA / POSTGRESQL)
// ==========================================

adminRoutes.get('/orders', async (_req, res, next) => {
  try {
    const orders = await prisma.order.findMany({
      include: ORDER_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
    res.json({
      success: true,
      data: orders.map(mapPrismaOrderToStoredOrder),
    });
  } catch (err) {
    handlePrismaOrderError(err, next);
  }
});

adminRoutes.get('/orders/:id', async (req, res, next) => {
  try {
    const order = await prisma.order.findUnique({
      where: { id: req.params.id },
      include: ORDER_INCLUDE,
    });
    if (!order) {
      next(ApiError.notFound('Order not found.', 'ORDER_NOT_FOUND'));
      return;
    }
    res.json({
      success: true,
      data: mapPrismaOrderToStoredOrder(order),
    });
  } catch (err) {
    handlePrismaOrderError(err, next);
  }
});

adminRoutes.patch('/orders/:id/status', async (req, res, next) => {
  const parsed = updateOrderStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    next(
      ApiError.badRequest(
        parsed.error.issues[0]?.message ?? 'Invalid status update.',
        'VALIDATION_ERROR',
      ),
    );
    return;
  }

  try {
    const actorName = req.auth?.name;
    const actorId = req.auth?.sub;
    const requestedStatus = parsed.data.status;

    const txResult = await prisma.$transaction(async (tx) => {
      const existing = await tx.order.findUnique({
        where: { id: req.params.id },
        include: {
          payment: true,
          riderAssignment: true,
        },
      });
      if (!existing) return null;

      const nextPrismaStatus = mapAdminStatusToPrisma(requestedStatus, existing.orderType);
      const now = new Date();
      const shouldMarkPaid =
        requestedStatus === 'Completed' &&
        (existing.paymentMethod === PaymentMethodType.CASH_ON_DELIVERY ||
          existing.paymentMethod === PaymentMethodType.CARD_ON_DELIVERY);

      const orderUpdateData: Prisma.OrderUpdateInput = {
        status: nextPrismaStatus,
      };
      if (requestedStatus === 'Completed' && !existing.deliveredAt) {
        orderUpdateData.deliveredAt = now;
      }
      if (shouldMarkPaid) {
        orderUpdateData.paymentStatus = PaymentStatus.PAID;
      }

      await tx.order.update({
        where: { id: existing.id },
        data: orderUpdateData,
      });

      if (shouldMarkPaid && existing.payment) {
        await tx.payment.update({
          where: { orderId: existing.id },
          data: { status: PaymentStatus.PAID },
        });
      }

      const changedByUserId = await resolveActorUserId(tx, actorId);
      await tx.orderStatusHistory.create({
        data: {
          orderId: existing.id,
          previousStatus: existing.status,
          newStatus: nextPrismaStatus,
          changedByUserId,
          note:
            parsed.data.note?.trim() ||
            `Status updated to ${requestedStatus}${actorName ? ` by ${actorName}` : ''}.`,
        },
      });

      let updatedRider: RiderWithAssignments | null = null;
      if (
        (requestedStatus === 'Completed' || requestedStatus === 'Cancelled') &&
        existing.riderAssignment
      ) {
        const assignmentStatus =
          requestedStatus === 'Completed'
            ? RiderDeliveryStatus.DELIVERED
            : RiderDeliveryStatus.IDLE;

        await tx.riderAssignment.update({
          where: { orderId: existing.id },
          data: {
            status: assignmentStatus,
            ...(requestedStatus === 'Completed' && !existing.riderAssignment.deliveredAt
              ? { deliveredAt: now }
              : {}),
          },
        });

        const remainingCount = await countRemainingActiveAssignments(
          tx,
          existing.riderAssignment.riderId,
          existing.id,
        );
        if (remainingCount === 0) {
          updatedRider = await tx.rider.update({
            where: { id: existing.riderAssignment.riderId },
            data: {
              availability: RiderAvailability.AVAILABLE,
              deliveryStatus: assignmentStatus,
            },
            include: RIDER_WITH_ASSIGNMENTS_INCLUDE,
          });
        } else {
          updatedRider = await tx.rider.findUnique({
            where: { id: existing.riderAssignment.riderId },
            include: RIDER_WITH_ASSIGNMENTS_INCLUDE,
          });
        }
      }

      const updatedOrder = await tx.order.findUniqueOrThrow({
        where: { id: existing.id },
        include: ORDER_INCLUDE,
      });

      return {
        order: mapPrismaOrderToStoredOrder(updatedOrder),
        rider: updatedRider ? mapPrismaRiderToStoredRider(updatedRider) : null,
      };
    });

    if (!txResult) {
      next(ApiError.notFound('Order not found.', 'ORDER_NOT_FOUND'));
      return;
    }

    if (requestedStatus === 'Completed' && txResult.order.assignedRiderId && txResult.rider) {
      emitDeliveryCompleted(txResult.order, txResult.rider);
    } else {
      emitOrderUpdated(txResult.order);
      if (txResult.rider) {
        emitRiderUpdated(txResult.rider);
      }
    }

    res.json({ success: true, data: txResult.order });
  } catch (err) {
    handlePrismaOrderError(err, next);
  }
});

adminRoutes.post('/orders/:id/assign-rider', async (req, res, next) => {
  const parsed = assignRiderSchema.safeParse(req.body);
  if (!parsed.success) {
    next(
      ApiError.badRequest(
        parsed.error.issues[0]?.message ?? 'Invalid rider assignment.',
        'VALIDATION_ERROR',
      ),
    );
    return;
  }

  try {
    const actorId = req.auth?.sub;

    type AssignResult =
      | { status: 'not_found' }
      | { status: 'conflict'; code: string; message: string }
      | {
          status: 'ok';
          order: StoredOrder;
          rider: StoredRider;
          previousRider: StoredRider | null;
        };

    const result = await prisma.$transaction(async (tx): Promise<AssignResult> => {
      const order = await tx.order.findUnique({
        where: { id: req.params.id },
        include: {
          riderAssignment: true,
        },
      });
      const rider = await tx.rider.findUnique({
        where: { id: parsed.data.riderId },
      });

      if (!order || !rider) {
        return { status: 'not_found' };
      }

      if (order.status === OrderStatus.DELIVERED || order.status === OrderStatus.CANCELLED) {
        return {
          status: 'conflict',
          code: 'ORDER_NOT_ASSIGNABLE',
          message: 'Cannot assign a rider to a completed or cancelled order.',
        };
      }

      if (order.orderType === OrderType.PICKUP) {
        return {
          status: 'conflict',
          code: 'ORDER_TYPE_PICKUP',
          message: 'Cannot assign a rider to a pickup order.',
        };
      }

      if (!rider.isActive || rider.availability === RiderAvailability.OFF_DUTY) {
        return {
          status: 'conflict',
          code: 'RIDER_UNAVAILABLE',
          message: 'Selected rider is inactive or off duty.',
        };
      }

      if (order.riderAssignment?.riderId === rider.id) {
        return {
          status: 'conflict',
          code: 'RIDER_ALREADY_ASSIGNED',
          message: 'This rider is already assigned to the order.',
        };
      }

      const previousRiderId = order.riderAssignment?.riderId ?? null;
      const now = new Date();
      let previousRider: RiderWithAssignments | null = null;

      if (previousRiderId && previousRiderId !== rider.id) {
        const remainingCount = await countRemainingActiveAssignments(
          tx,
          previousRiderId,
          order.id,
        );
        if (remainingCount === 0) {
          previousRider = await tx.rider.update({
            where: { id: previousRiderId },
            data: {
              availability: RiderAvailability.AVAILABLE,
              deliveryStatus: RiderDeliveryStatus.IDLE,
            },
            include: RIDER_WITH_ASSIGNMENTS_INCLUDE,
          });
        } else {
          previousRider = await tx.rider.findUnique({
            where: { id: previousRiderId },
            include: RIDER_WITH_ASSIGNMENTS_INCLUDE,
          });
        }
      }

      if (order.riderAssignment) {
        await tx.riderAssignment.update({
          where: { orderId: order.id },
          data: {
            riderId: rider.id,
            status: RiderDeliveryStatus.ASSIGNED,
            assignedAt: now,
            acceptedAt: null,
            pickedUpAt: null,
            deliveredAt: null,
          },
        });
      } else {
        await tx.riderAssignment.create({
          data: {
            orderId: order.id,
            riderId: rider.id,
            status: RiderDeliveryStatus.ASSIGNED,
            assignedAt: now,
          },
        });
      }

      const nextStatus =
        order.status === OrderStatus.ORDER_PLACED ? OrderStatus.CONFIRMED : order.status;

      if (nextStatus !== order.status || order.riderAcceptedAt) {
        await tx.order.update({
          where: { id: order.id },
          data: {
            status: nextStatus,
            riderAcceptedAt: null,
          },
        });
      }

      const changedByUserId = await resolveActorUserId(tx, actorId);
      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          previousStatus: order.status,
          newStatus: nextStatus,
          changedByUserId,
          note: `Delivery assigned to rider ${rider.name} (${rider.phone}).`,
        },
      });

      await tx.rider.update({
        where: { id: rider.id },
        data: {
          availability: RiderAvailability.ON_DELIVERY,
          deliveryStatus: RiderDeliveryStatus.ASSIGNED,
        },
      });

      const updatedOrder = await tx.order.findUniqueOrThrow({
        where: { id: order.id },
        include: ORDER_INCLUDE,
      });
      const updatedRider = await tx.rider.findUniqueOrThrow({
        where: { id: rider.id },
        include: RIDER_WITH_ASSIGNMENTS_INCLUDE,
      });

      return {
        status: 'ok',
        order: mapPrismaOrderToStoredOrder(updatedOrder),
        rider: mapPrismaRiderToStoredRider(updatedRider),
        previousRider: previousRider ? mapPrismaRiderToStoredRider(previousRider) : null,
      };
    });

    if (result.status === 'not_found') {
      next(ApiError.notFound('Order or rider not found.', 'NOT_FOUND'));
      return;
    }
    if (result.status === 'conflict') {
      next(ApiError.conflict(result.message, result.code));
      return;
    }

    if (result.previousRider) {
      emitRiderUpdated(result.previousRider);
    }
    emitOrderUpdated(result.order);
    emitRiderUpdated(result.rider);

    res.json({
      success: true,
      message: `Delivery assigned to ${result.rider.name}.`,
      data: {
        order: result.order,
        rider: result.rider,
      },
    });
  } catch (err) {
    handlePrismaOrderError(err, next);
  }
});

adminRoutes.post('/orders/:id/unassign-rider', async (req, res, next) => {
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

  try {
    const actorName = req.auth?.name;
    const actorId = req.auth?.sub;

    type UnassignResult =
      | { status: 'not_found' }
      | { status: 'conflict'; message: string }
      | { status: 'not_assigned'; order: StoredOrder }
      | { status: 'ok'; order: StoredOrder; rider: StoredRider | null };

    const result = await prisma.$transaction(async (tx): Promise<UnassignResult> => {
      const existing = await tx.order.findUnique({
        where: { id: req.params.id },
        include: ORDER_INCLUDE,
      });

      if (!existing) {
        return { status: 'not_found' };
      }

      const assignment = existing.riderAssignment;
      const isPickedUpOrDelivered =
        Boolean(existing.pickedUpAt) ||
        Boolean(existing.deliveredAt) ||
        Boolean(assignment?.pickedUpAt) ||
        Boolean(assignment?.deliveredAt) ||
        existing.status === OrderStatus.OUT_FOR_DELIVERY ||
        existing.status === OrderStatus.DELIVERED ||
        assignment?.status === RiderDeliveryStatus.PICKED_UP ||
        assignment?.status === RiderDeliveryStatus.EN_ROUTE ||
        assignment?.status === RiderDeliveryStatus.DELIVERED;

      if (isPickedUpOrDelivered) {
        return {
          status: 'conflict',
          message: 'Cannot unassign a rider after the order has been picked up or delivered.',
        };
      }

      if (!assignment) {
        return { status: 'not_assigned', order: mapPrismaOrderToStoredOrder(existing) };
      }

      const prevRiderId = assignment.riderId;
      const prevRiderName = assignment.rider?.name ?? 'assigned rider';

      await tx.riderAssignment.delete({
        where: { orderId: existing.id },
      });

      await tx.order.update({
        where: { id: existing.id },
        data: {
          riderAcceptedAt: null,
        },
      });

      const remainingCount = await countRemainingActiveAssignments(tx, prevRiderId, existing.id);
      let updatedPrevRider: RiderWithAssignments | null = null;
      if (remainingCount === 0) {
        updatedPrevRider = await tx.rider.update({
          where: { id: prevRiderId },
          data: {
            availability: RiderAvailability.AVAILABLE,
            deliveryStatus: RiderDeliveryStatus.IDLE,
          },
          include: RIDER_WITH_ASSIGNMENTS_INCLUDE,
        });
      } else {
        updatedPrevRider = await tx.rider.findUnique({
          where: { id: prevRiderId },
          include: RIDER_WITH_ASSIGNMENTS_INCLUDE,
        });
      }

      const changedByUserId = await resolveActorUserId(tx, actorId);
      await tx.orderStatusHistory.create({
        data: {
          orderId: existing.id,
          previousStatus: existing.status,
          newStatus: existing.status,
          changedByUserId,
          note:
            parsed.data?.note?.trim() ||
            `Rider ${prevRiderName} unassigned${actorName ? ` by ${actorName}` : ''}.`,
        },
      });

      const updatedOrder = await tx.order.findUniqueOrThrow({
        where: { id: existing.id },
        include: ORDER_INCLUDE,
      });

      return {
        status: 'ok',
        order: mapPrismaOrderToStoredOrder(updatedOrder),
        rider: updatedPrevRider ? mapPrismaRiderToStoredRider(updatedPrevRider) : null,
      };
    });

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
  } catch (err) {
    handlePrismaOrderError(err, next);
  }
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