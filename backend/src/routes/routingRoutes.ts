import { Router } from 'express';
import { ApiError } from '../utils/apiError.ts';
import { computeDrivingRoute, isValidLatLng, type LatLng } from '../utils/geo.ts';

const routingRoutes = Router();

function parseCoord(value: unknown): number | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

routingRoutes.get('/route', async (req, res, next) => {
  const waypoints: LatLng[] = [];

  const riderLat = parseCoord(req.query.riderLat);
  const riderLng = parseCoord(req.query.riderLng);
  if (riderLat !== null && riderLng !== null) {
    if (!isValidLatLng(riderLat, riderLng)) {
      next(ApiError.badRequest('Invalid rider coordinates.', 'INVALID_COORDS'));
      return;
    }
    waypoints.push({ lat: riderLat, lng: riderLng });
  }

  const pickupLat = parseCoord(req.query.pickupLat);
  const pickupLng = parseCoord(req.query.pickupLng);
  if (pickupLat !== null && pickupLng !== null) {
    if (!isValidLatLng(pickupLat, pickupLng)) {
      next(ApiError.badRequest('Invalid pickup coordinates.', 'INVALID_COORDS'));
      return;
    }
    waypoints.push({ lat: pickupLat, lng: pickupLng });
  }

  const destLat = parseCoord(req.query.destLat);
  const destLng = parseCoord(req.query.destLng);
  if (destLat !== null && destLng !== null) {
    if (!isValidLatLng(destLat, destLng)) {
      next(ApiError.badRequest('Invalid destination coordinates.', 'INVALID_COORDS'));
      return;
    }
    waypoints.push({ lat: destLat, lng: destLng });
  }

  if (waypoints.length < 2) {
    next(ApiError.badRequest('At least two valid coordinate pairs are required.', 'VALIDATION_ERROR'));
    return;
  }

  const route = await computeDrivingRoute(waypoints);
  res.json({
    success: true,
    data: route,
  });
});

export { routingRoutes };
