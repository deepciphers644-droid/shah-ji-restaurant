import { Router } from 'express';
import {
  findOrderById,
  getRiderAssignedOrders,
  getStore,
  riderAcceptOrder,
  riderDeliverOrder,
  riderPickupOrder,
  riderUpdateLocation,
} from '../db/store.ts';
import { requireAuth, requireRole } from '../middleware/auth.ts';
import {
  emitDeliveryCompleted,
  emitOrderUpdated,
  emitRiderLocation,
  emitRiderUpdated,
} from '../realtime/socket.ts';
import { ApiError } from '../utils/apiError.ts';
import { riderLocationSchema } from '../validators/apiSchemas.ts';

const riderRoutes = Router();

// Strictly require authenticated RIDER role for all /api/rider/* routes
riderRoutes.use(requireAuth, requireRole(['RIDER']));

function resolveRiderId(req: Express.Request): string | null {
  if (req.auth?.riderId) return req.auth.riderId;
  const matched = getStore().riders.find(
    (r) => r.email && req.auth?.email && r.email.toLowerCase() === req.auth.email.toLowerCase(),
  );
  return matched?.id ?? null;
}

riderRoutes.get('/me', (req, res, next) => {
  const riderId = resolveRiderId(req);
  if (!riderId) {
    next(ApiError.notFound('Rider profile not linked to this account.', 'RIDER_NOT_LINKED'));
    return;
  }
  const rider = getStore().riders.find((r) => r.id === riderId);
  if (!rider) {
    next(ApiError.notFound('Rider profile not found.', 'RIDER_NOT_FOUND'));
    return;
  }
  res.json({ success: true, data: rider });
});

riderRoutes.get('/assignments', (req, res, next) => {
  const riderId = resolveRiderId(req);
  if (!riderId) {
    next(ApiError.notFound('Rider profile not linked to this account.', 'RIDER_NOT_LINKED'));
    return;
  }
  const assignments = getRiderAssignedOrders(riderId);
  res.json({ success: true, data: assignments });
});

riderRoutes.get('/assignments/:orderId', (req, res, next) => {
  const riderId = resolveRiderId(req);
  const order = findOrderById(req.params.orderId);
  if (!order) {
    next(ApiError.notFound('Order not found.', 'ORDER_NOT_FOUND'));
    return;
  }
  if (!riderId || order.assignedRiderId !== riderId) {
    next(ApiError.forbidden('You can only view deliveries assigned to you.', 'FORBIDDEN'));
    return;
  }
  res.json({ success: true, data: order });
});

riderRoutes.post('/assignments/:orderId/accept', (req, res, next) => {
  const riderId = resolveRiderId(req);
  const existing = findOrderById(req.params.orderId);
  if (!existing) {
    next(ApiError.notFound('Order not found.', 'ORDER_NOT_FOUND'));
    return;
  }
  if (!riderId || existing.assignedRiderId !== riderId) {
    next(ApiError.forbidden('You can only accept deliveries assigned to you.', 'FORBIDDEN'));
    return;
  }

  const result = riderAcceptOrder(riderId, req.params.orderId);
  if (!result) {
    next(ApiError.notFound('Assignment not found.', 'ORDER_NOT_FOUND'));
    return;
  }

  emitOrderUpdated(result.order);
  emitRiderUpdated(result.rider);
  res.json({ success: true, message: 'Delivery accepted.', data: result.order });
});

riderRoutes.post('/assignments/:orderId/pickup', (req, res, next) => {
  const riderId = resolveRiderId(req);
  const existing = findOrderById(req.params.orderId);
  if (!existing) {
    next(ApiError.notFound('Order not found.', 'ORDER_NOT_FOUND'));
    return;
  }
  if (!riderId || existing.assignedRiderId !== riderId) {
    next(ApiError.forbidden('You can only update deliveries assigned to you.', 'FORBIDDEN'));
    return;
  }

  const result = riderPickupOrder(riderId, req.params.orderId);
  if (!result) {
    next(ApiError.notFound('Assignment not found.', 'ORDER_NOT_FOUND'));
    return;
  }

  emitOrderUpdated(result.order);
  emitRiderUpdated(result.rider);
  res.json({ success: true, message: 'Order marked as Picked Up.', data: result.order });
});

riderRoutes.post('/assignments/:orderId/location', (req, res, next) => {
  const riderId = resolveRiderId(req);
  const existing = findOrderById(req.params.orderId);
  if (!existing) {
    next(ApiError.notFound('Order not found.', 'ORDER_NOT_FOUND'));
    return;
  }
  if (!riderId || existing.assignedRiderId !== riderId) {
    next(ApiError.forbidden('You can only broadcast location for assigned deliveries.', 'FORBIDDEN'));
    return;
  }

  const parsed = riderLocationSchema.safeParse(req.body);
  if (!parsed.success) {
    next(ApiError.badRequest(parsed.error.issues[0]?.message ?? 'Invalid GPS coordinates.', 'VALIDATION_ERROR'));
    return;
  }

  const result = riderUpdateLocation(riderId, req.params.orderId, parsed.data);
  if (!result) {
    next(ApiError.notFound('Assignment not found.', 'ORDER_NOT_FOUND'));
    return;
  }

  emitRiderLocation(result.order, result.rider, result.location);
  res.json({
    success: true,
    data: {
      lat: result.location.lat,
      lng: result.location.lng,
      etaMinutes: result.order.etaMinutes ?? null,
      distanceKm: result.order.distanceKm ?? null,
      recordedAt: result.location.recordedAt,
    },
  });
});

riderRoutes.post('/assignments/:orderId/deliver', (req, res, next) => {
  const riderId = resolveRiderId(req);
  const existing = findOrderById(req.params.orderId);
  if (!existing) {
    next(ApiError.notFound('Order not found.', 'ORDER_NOT_FOUND'));
    return;
  }
  if (!riderId || existing.assignedRiderId !== riderId) {
    next(ApiError.forbidden('You can only complete deliveries assigned to you.', 'FORBIDDEN'));
    return;
  }

  const result = riderDeliverOrder(riderId, req.params.orderId);
  if (!result) {
    next(ApiError.notFound('Assignment not found.', 'ORDER_NOT_FOUND'));
    return;
  }

  emitDeliveryCompleted(result.order, result.rider);
  res.json({
    success: true,
    message: 'Order marked as Delivered.',
    data: result.order,
  });
});

export { riderRoutes };
