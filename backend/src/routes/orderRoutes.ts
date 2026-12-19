import crypto from 'crypto';
import { Router, type Request, type Response, type NextFunction } from 'express';
import {
  buildPublicOrderTracking,
  createCustomerOrder,
  findOrderByNumber,
} from '../db/store.ts';
import { emitNewOrder } from '../realtime/socket.ts';
import { ApiError } from '../utils/apiError.ts';
import { checkoutOrderSchema } from '../validators/apiSchemas.ts';

const orderRoutes = Router();

const RATE_WINDOW_MS = 60_000;
const TRACK_MAX_PER_WINDOW = 30;
const PHONE_TRACK_MAX_PER_WINDOW = 10;
const GENERIC_NOT_FOUND_MESSAGE = 'We could not find an order matching those details.';

interface RateBucket {
  count: number;
  resetAt: number;
}

const trackRateBuckets = new Map<string, RateBucket>();

function checkTrackRateLimit(key: string, maxRequests: number): boolean {
  const now = Date.now();
  if (trackRateBuckets.size > 500) {
    for (const [bucketKey, bucket] of trackRateBuckets.entries()) {
      if (bucket.resetAt <= now) {
        trackRateBuckets.delete(bucketKey);
      }
    }
  }

  const existing = trackRateBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    trackRateBuckets.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (existing.count >= maxRequests) {
    return false;
  }
  existing.count += 1;
  return true;
}

function trackRateLimitMiddleware(req: Request, res: Response, next: NextFunction): void {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  const hasPhoneParam = typeof req.query.phone === 'string' && req.query.phone.trim().length > 0;
  const bucketKey = `${hasPhoneParam ? 'phone' : 'num'}:${clientIp}`;
  const limit = hasPhoneParam ? PHONE_TRACK_MAX_PER_WINDOW : TRACK_MAX_PER_WINDOW;

  if (!checkTrackRateLimit(bucketKey, limit)) {
    res.setHeader('Retry-After', '60');
    next(ApiError.tooManyRequests('Too many order lookup attempts. Please wait a minute and try again.', 'RATE_LIMITED'));
    return;
  }
  next();
}

function phoneDigitsMatch(storedPhone: string, providedPhone: string): boolean {
  const storedDigits = storedPhone.replace(/\D/g, '');
  const providedDigits = providedPhone.replace(/\D/g, '');

  if (storedDigits.length < 7 || providedDigits.length < 7) {
    return false;
  }

  const compareLength = Math.min(10, providedDigits.length, storedDigits.length);
  const storedTail = storedDigits.slice(-compareLength);
  const providedTail = providedDigits.slice(-compareLength);

  if (storedTail.length !== providedTail.length) {
    return false;
  }

  return crypto.timingSafeEqual(Buffer.from(storedTail), Buffer.from(providedTail));
}

orderRoutes.post('/', (req, res, next) => {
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
    const order = createCustomerOrder(parsed.data);
    emitNewOrder(order);

    res.status(201).json({
      success: true,
      message: 'Order placed successfully.',
      data: {
        orderId: order.id,
        orderNumber: order.orderNumber,
        tracking: buildPublicOrderTracking(order),
      },
    });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message.startsWith('PRODUCT_NOT_FOUND:')) {
        next(ApiError.badRequest('One or more items in your cart are no longer available.', 'PRODUCT_NOT_FOUND'));
        return;
      }
      if (err.message.startsWith('PRODUCT_UNAVAILABLE:')) {
        const name = err.message.split(':').slice(1).join(':');
        next(ApiError.conflict(`"${name}" is currently out of stock.`, 'PRODUCT_UNAVAILABLE'));
        return;
      }
      if (err.message === 'BRANCH_NOT_FOUND_OR_INACTIVE') {
        next(
          ApiError.unprocessable(
            'The selected pickup branch is unavailable or inactive. Please choose another outlet.',
            'BRANCH_NOT_FOUND_OR_INACTIVE',
          ),
        );
        return;
      }
      if (err.message === 'ZONE_NOT_FOUND_OR_UNSERVICEABLE') {
        next(
          ApiError.unprocessable(
            'Delivery is not currently available for the selected area or location. Please choose a serviceable area.',
            'ZONE_NOT_FOUND_OR_UNSERVICEABLE',
          ),
        );
        return;
      }
      if (err.message === 'NO_ACTIVE_BRANCH') {
        next(ApiError.unprocessable('No active branch available to fulfill this order.', 'NO_ACTIVE_BRANCH'));
        return;
      }
    }
    next(err);
  }
});

orderRoutes.get('/track/:orderNumber', trackRateLimitMiddleware, (req, res, next) => {
  const raw = req.params.orderNumber;
  if (!raw || raw.trim().length < 2) {
    next(ApiError.notFound(GENERIC_NOT_FOUND_MESSAGE, 'ORDER_NOT_FOUND'));
    return;
  }

  const rawPhoneQuery = req.query.phone;
  const phoneProvided = rawPhoneQuery !== undefined;
  const phoneValue = typeof rawPhoneQuery === 'string' ? rawPhoneQuery.trim() : '';

  const order = findOrderByNumber(raw);

  if (phoneProvided) {
    if (!order || !phoneValue || !phoneDigitsMatch(order.customerPhone, phoneValue)) {
      next(ApiError.notFound(GENERIC_NOT_FOUND_MESSAGE, 'ORDER_NOT_FOUND'));
      return;
    }

    res.json({
      success: true,
      data: {
        ...buildPublicOrderTracking(order),
        verified: true,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        customerInstructions: order.customerInstructions,
      },
    });
    return;
  }

  if (!order) {
    next(ApiError.notFound(GENERIC_NOT_FOUND_MESSAGE, 'ORDER_NOT_FOUND'));
    return;
  }

  res.json({
    success: true,
    data: buildPublicOrderTracking(order),
  });
});

export { orderRoutes };
