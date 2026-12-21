import type { Server as HttpServer } from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import { env } from '../config/env.ts';
import type { StoredOrder, StoredRider, StoredRiderLocation } from '../db/store.ts';
import { buildPublicOrderTracking, normalizeOrderNumber } from '../db/store.ts';
import { type AuthTokenPayload, verifyAuthToken } from '../utils/auth.ts';
import { logger } from '../utils/logger.ts';

let io: SocketIOServer | null = null;

function isOriginAllowed(origin: string | undefined, hostHeader: string | undefined): boolean {
  if (!origin) return true; // same-origin / server-side clients without Origin header
  const normalized = origin.replace(/\/+$/, '');
  if (env.allowedOrigins.includes(normalized)) return true;

  try {
    const parsedOrigin = new URL(normalized);
    if (hostHeader) {
      const cleanHost = hostHeader.split(',')[0].trim().toLowerCase();
      if (parsedOrigin.host.toLowerCase() === cleanHost) return true;
    }
    if (
      env.isDevelopment &&
      (parsedOrigin.hostname === 'localhost' ||
        parsedOrigin.hostname === '127.0.0.1' ||
        parsedOrigin.hostname === '[::1]')
    ) {
      return true;
    }
  } catch {
    return false;
  }

  return false;
}

export function initSocketServer(httpServer: HttpServer): SocketIOServer {
  io = new SocketIOServer(httpServer, {
    path: '/socket.io',
    cors: {
      origin: (origin, callback) => {
        if (isOriginAllowed(origin, undefined)) {
          callback(null, true);
          return;
        }
        callback(null, true); // Checked strictly in allowRequest using host header
      },
      credentials: true,
      methods: ['GET', 'POST'],
    },
    allowRequest: (req, callback) => {
      const origin = req.headers.origin;
      const forwardedHost = req.headers['x-forwarded-host'];
      const hostHeader = Array.isArray(forwardedHost)
        ? forwardedHost[0]
        : forwardedHost ?? req.headers.host;
      callback(null, isOriginAllowed(origin, hostHeader));
    },
  });

  io.on('connection', (socket) => {
    const rawToken =
      typeof socket.handshake.auth?.token === 'string'
        ? socket.handshake.auth.token
        : undefined;
    const authUser: AuthTokenPayload | null = verifyAuthToken(rawToken);
    socket.data.authUser = authUser;

    // Public catalog updates room for live storefront synchronization
    socket.join('catalog');

    // Automatically attach verified Admin/Staff or Rider sockets to authorized rooms
    if (authUser) {
      if (authUser.role === 'ADMIN' || authUser.role === 'STAFF') {
        socket.join('admin');
      }
      if (authUser.role === 'RIDER' && authUser.riderId) {
        socket.join(`rider:${authUser.riderId}`);
      }
    }

    // Re-authenticate on same connection after login/logout
    socket.on('auth:refresh', (token: unknown) => {
      socket.leave('admin');
      for (const room of socket.rooms) {
        if (room.startsWith('rider:')) socket.leave(room);
      }

      const verified = typeof token === 'string' ? verifyAuthToken(token) : null;
      socket.data.authUser = verified;
      if (verified) {
        if (verified.role === 'ADMIN' || verified.role === 'STAFF') {
          socket.join('admin');
        }
        if (verified.role === 'RIDER' && verified.riderId) {
          socket.join(`rider:${verified.riderId}`);
        }
      }
      socket.emit('auth:status', {
        authenticated: Boolean(verified),
        role: verified?.role ?? null,
      });
    });

    // Public sanitized tracking subscription for a specific order number
    socket.on('order:subscribe', (orderNumber: unknown) => {
      if (typeof orderNumber !== 'string' || !orderNumber.trim()) return;
      const room = `order:${normalizeOrderNumber(orderNumber)}`;
      socket.join(room);
    });

    socket.on('order:unsubscribe', (orderNumber: unknown) => {
      if (typeof orderNumber !== 'string' || !orderNumber.trim()) return;
      const room = `order:${normalizeOrderNumber(orderNumber)}`;
      socket.leave(room);
    });

    socket.on('disconnect', () => {
      // No-op cleanup handled by Socket.IO
    });
  });

  logger.info('Socket.IO real-time server attached on /socket.io');
  return io;
}

export function getIO(): SocketIOServer | null {
  return io;
}

export function emitNewOrder(order: StoredOrder): void {
  if (!io) return;
  io.to('admin').emit('order:new', order);
  io.to(`order:${normalizeOrderNumber(order.orderNumber)}`).emit(
    'order:tracking',
    buildPublicOrderTracking(order),
  );
}

export function emitOrderUpdated(order: StoredOrder): void {
  if (!io) return;
  io.to('admin').emit('order:updated', order);
  if (order.assignedRiderId) {
    io.to(`rider:${order.assignedRiderId}`).emit('rider:order-updated', order);
  }
  io.to(`order:${normalizeOrderNumber(order.orderNumber)}`).emit(
    'order:tracking',
    buildPublicOrderTracking(order),
  );
}

export function emitRiderUpdated(rider: StoredRider): void {
  if (!io) return;
  io.to('admin').emit('rider:updated', rider);
  io.to(`rider:${rider.id}`).emit('rider:profile', rider);
}

export function emitRiderUnassigned(order: StoredOrder, unassignedRider: StoredRider): void {
  if (!io) return;
  io.to('admin').emit('order:updated', order);
  io.to('admin').emit('rider:updated', unassignedRider);
  io.to(`rider:${unassignedRider.id}`).emit('rider:updated', unassignedRider);
  io.to(`rider:${unassignedRider.id}`).emit('rider:profile', unassignedRider);
  io.to(`order:${normalizeOrderNumber(order.orderNumber)}`).emit(
    'order:tracking',
    buildPublicOrderTracking(order),
  );
}

export function emitRiderLocation(
  order: StoredOrder,
  rider: StoredRider,
  location: StoredRiderLocation,
): void {
  if (!io) return;
  const payload = {
    orderId: order.id,
    orderNumber: order.orderNumber,
    riderId: rider.id,
    riderName: rider.name,
    lat: location.lat,
    lng: location.lng,
    accuracyM: location.accuracyM,
    heading: location.heading,
    speedMps: location.speedMps,
    etaMinutes: order.etaMinutes ?? null,
    distanceKm: order.distanceKm ?? null,
    recordedAt: location.recordedAt,
  };
  io.to('admin').emit('rider:location', payload);
  io.to(`rider:${rider.id}`).emit('rider:location', payload);
  io.to(`order:${normalizeOrderNumber(order.orderNumber)}`).emit(
    'order:tracking',
    buildPublicOrderTracking(order),
  );
}

export function emitDeliveryCompleted(order: StoredOrder, rider: StoredRider): void {
  if (!io) return;
  io.to('admin').emit('delivery:completed', {
    orderId: order.id,
    orderNumber: order.orderNumber,
    riderId: rider.id,
    riderName: rider.name,
    deliveredAt: order.deliveredAt,
    paymentStatus: order.paymentStatus,
  });
  io.to('admin').emit('order:updated', order);
  io.to('admin').emit('rider:updated', rider);
  io.to(`rider:${rider.id}`).emit('rider:order-updated', order);
  io.to(`order:${normalizeOrderNumber(order.orderNumber)}`).emit(
    'order:tracking',
    buildPublicOrderTracking(order),
  );
}

export function emitCatalogUpdated(section: 'categories' | 'products' | 'promotions' | 'branches' | 'zones' | 'content'): void {
  if (!io) return;
  io.to('catalog').emit('catalog:updated', {
    section,
    updatedAt: new Date().toISOString(),
  });
}

export function emitPrismaNewOrder(
  order: unknown,
  tracking: unknown,
  orderNumber: string,
): void {
  if (!io) return;

  const normalized = orderNumber.trim().toUpperCase().replace(/^#/, '');

  io.to('admin').emit('order:new', order);

  io.to(`order:${normalized}`).emit('order:tracking', tracking);
}
